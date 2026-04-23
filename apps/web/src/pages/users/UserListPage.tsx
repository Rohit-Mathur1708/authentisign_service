import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { rolesApi, usersApi } from "@/lib/api";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { useDebounce } from "@/hooks/useDebounce";
import { usePagination } from "@/hooks/usePagination";
import { Plus, Users, Search, Trash2 } from "lucide-react";

const inviteSchema = z.object({
  email: z.string().email("Invalid email"),
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  roleId: z.string().uuid("Select a role"),
});

type InviteData = z.infer<typeof inviteSchema>;

export default function UserListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const debouncedSearch = useDebounce(search);
  const { page, limit, sortBy, sortOrder, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: [
      "users",
      { page, limit, search: debouncedSearch, sortBy, sortOrder },
    ],
    queryFn: () =>
      usersApi.list({
        page,
        limit,
        search: debouncedSearch,
        sortBy,
        sortOrder,
      }),
  });

  const rolesQuery = useQuery({
    queryKey: ["roles", "invite-options"],
    queryFn: () =>
      rolesApi.list({ page: 1, limit: 100, sortBy: "name", sortOrder: "asc" }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteData>({
    resolver: zodResolver(inviteSchema),
  });

  const createMutation = useMutation({
    mutationFn: (d: InviteData) => usersApi.invite(d),
    onSuccess: () => {
      toast("User invited", "success");
      setModalOpen(false);
      reset();
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error: any) =>
      toast(error?.response?.data?.message || "Failed to invite user", "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => {
      toast("User removed", "success");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error: any) =>
      toast(error?.response?.data?.message || "Failed to remove user", "error"),
  });

  const changeRoleMutation = useMutation({
    mutationFn: ({ id, roleId }: { id: string; roleId: string }) =>
      usersApi.changeRole(id, roleId),
    onSuccess: () => {
      toast("Role updated", "success");
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error: any) =>
      toast(error?.response?.data?.message || "Failed to change role", "error"),
  });

  const roleOptions = (rolesQuery.data?.data ?? []).map(
    (role: Record<string, unknown>) => ({
      value: role.id as string,
      label: role.name as string,
    }),
  );

  const columns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => `${row.firstName} ${row.lastName}`,
    },
    { key: "email", header: "Email" },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status as string}>{row.status as string}</Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Joined",
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => {
        const membership =
          (row as any).memberships?.[0] ?? (row as any).membership;
        const currentRoleId = membership?.roleId ?? "";
        return (
          <select
            className="rounded-lg border border-purple-500/20 bg-[#0f0e22] px-2.5 py-1.5 text-xs text-purple-100 shadow-sm focus:border-purple-500/40 focus:outline-none focus:ring-1 focus:ring-purple-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            value={currentRoleId}
            onChange={(e) =>
              changeRoleMutation.mutate({
                id: row.id as string,
                roleId: e.target.value,
              })
            }
            disabled={changeRoleMutation.isPending}
          >
            {!currentRoleId && <option value="">—</option>}
            {roleOptions.map((r: { value: string; label: string }) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (row) => (
        <button
          type="button"
          className="rounded p-1 text-red-500 hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={
            deleteMutation.isPending ||
            (row.email as string) === "admin@demo.com"
          }
          onClick={(event) => {
            event.stopPropagation();
            const confirmed = window.confirm(
              `Remove ${(row.firstName as string) || ""} ${(row.lastName as string) || ""} from this tenant?`,
            );
            if (confirmed) {
              deleteMutation.mutate(row.id as string);
            }
          }}
          aria-label="Remove user"
          title="Remove user"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  if (isLoading) return <PageSpinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Users</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Invite User
        </Button>
      </div>

      <div className="mb-4">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/40" />
          <Input
            placeholder="Search users…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState
          icon={<Users className="h-12 w-12" />}
          title="No users found"
        />
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invite User"
      >
        <form
          onSubmit={handleSubmit((d) => createMutation.mutate(d))}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              error={errors.firstName?.message}
              {...register("firstName")}
            />
            <Input
              label="Last Name"
              error={errors.lastName?.message}
              {...register("lastName")}
            />
          </div>
          <Input
            label="Email"
            type="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <Select
            label="Role"
            error={errors.roleId?.message}
            options={roleOptions}
            placeholder={
              rolesQuery.isLoading ? "Loading roles..." : "Select a role"
            }
            disabled={rolesQuery.isLoading || roleOptions.length === 0}
            defaultValue=""
            {...register("roleId")}
          />
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Send Invite
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
