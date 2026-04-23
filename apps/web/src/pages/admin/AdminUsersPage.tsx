import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Table, type TableColumn } from "@/components/ui/Table";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";
import { useDebounce } from "@/hooks/useDebounce";
import {
  ShieldCheck,
  ShieldOff,
  UserX,
  UserCheck,
  Search,
  Users,
  Building2,
  CreditCard,
} from "lucide-react";

export default function AdminUsersPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { page, limit, setPage } = usePagination();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);

  const usersQuery = useQuery({
    queryKey: ["super-admin", "users", { page, limit, search: debouncedSearch }],
    queryFn: () =>
      superAdminApi.listUsers({ page, limit, search: debouncedSearch }),
  });

  const promoteMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.promoteUser(id),
    onSuccess: () => {
      toast("User promoted to super admin", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin", "users"] });
    },
    onError: () => toast("Failed to promote user", "error"),
  });

  const demoteMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.demoteUser(id),
    onSuccess: () => {
      toast("User demoted from super admin", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin", "users"] });
    },
    onError: () => toast("Failed to demote user", "error"),
  });

  const deactivateUserMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.deactivateUser(id),
    onSuccess: () => {
      toast("User deactivated", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin", "users"] });
    },
    onError: () => toast("Failed to deactivate user", "error"),
  });

  const activateUserMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.activateUser(id),
    onSuccess: () => {
      toast("User activated", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin", "users"] });
    },
    onError: () => toast("Failed to activate user", "error"),
  });

  const planColors: Record<string, "default" | "info" | "success" | "warning"> = {
    free: "default",
    starter: "info",
    professional: "success",
    enterprise: "warning",
  };

  const userColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div>
          <p className="font-medium text-white">
            {row.firstName as string} {row.lastName as string}
          </p>
          <p className="text-xs text-purple-300/40">{row.email as string}</p>
        </div>
      ),
    },
    {
      key: "organization",
      header: "Organization",
      render: (row) => {
        const memberships = row.memberships as
          | Array<{
              tenant: {
                name: string;
                slug: string;
                createdAt: string;
                branding?: { companyName?: string; brandName?: string };
              };
              role: { name: string };
              createdAt: string;
            }>
          | undefined;
        if (!memberships?.length) return <span className="text-purple-300/40">—</span>;
        return (
          <div className="space-y-1">
            {memberships.map((m, i) => {
              const companyLabel =
                m.tenant.branding?.companyName ||
                m.tenant.branding?.brandName ||
                null;
              return (
                <div key={i}>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-purple-300/40" />
                    <span className="text-sm font-medium">{m.tenant.name}</span>
                    <Badge variant="default">{m.role.name}</Badge>
                  </div>
                  {companyLabel && (
                    <p className="ml-5 text-xs text-purple-300/40">{companyLabel}</p>
                  )}
                </div>
              );
            })}
          </div>
        );
      },
    },
    {
      key: "onboarding",
      header: "Onboarded",
      render: (row) => {
        const memberships = row.memberships as
          | Array<{ tenant: { createdAt: string }; createdAt: string }>
          | undefined;
        if (!memberships?.length) return "—";
        const tenantCreated = memberships[0].tenant.createdAt;
        return (
          <div>
            <p className="text-sm">
              {new Date(tenantCreated).toLocaleDateString()}
            </p>
            <p className="text-xs text-purple-300/40">Tenant created</p>
          </div>
        );
      },
    },
    {
      key: "billingPlan",
      header: "Billing Plan",
      render: (row) => {
        const memberships = row.memberships as
          | Array<{
              tenant: {
                billingPlan?: {
                  plan: string;
                  status: string;
                  envelopeQuota: number;
                  apiKeyQuota: number;
                  userQuota: number;
                };
              };
            }>
          | undefined;
        if (!memberships?.length) return "—";
        const bp = memberships[0].tenant.billingPlan;
        if (!bp) return <Badge variant="default">No plan</Badge>;
        return (
          <div className="flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 text-purple-300/40" />
            <Badge variant={planColors[bp.plan] ?? "default"}>
              {bp.plan.toUpperCase()}
            </Badge>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="flex flex-col gap-1">
          <Badge variant={row.status === "ACTIVE" ? "success" : "danger"}>
            {String(row.status)}
          </Badge>
          {row.isSuperAdmin ? (
            <Badge variant="warning">Super Admin</Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "Joined",
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (row) => (
        <div className="flex justify-end gap-1">
          {row.isSuperAdmin ? (
            <Button
              size="sm"
              variant="danger"
              onClick={() => demoteMutation.mutate(row.id as string)}
              loading={demoteMutation.isPending}
              title="Demote from super admin"
            >
              <ShieldOff className="h-3 w-3" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => promoteMutation.mutate(row.id as string)}
              loading={promoteMutation.isPending}
              title="Promote to super admin"
            >
              <ShieldCheck className="h-3 w-3" />
            </Button>
          )}
          {row.status === "ACTIVE" ? (
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                deactivateUserMutation.mutate(row.id as string)
              }
              loading={deactivateUserMutation.isPending}
              title="Deactivate user"
            >
              <UserX className="h-3 w-3" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() =>
                activateUserMutation.mutate(row.id as string)
              }
              loading={activateUserMutation.isPending}
              title="Activate user"
            >
              <UserCheck className="h-3 w-3" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  // Summary stats
  const allUsers = usersQuery.data?.data ?? [];
  const totalCount = usersQuery.data?.meta?.total ?? 0;
  const superAdminCount = allUsers.filter(
    (u: Record<string, unknown>) => u.isSuperAdmin,
  ).length;
  const activeCount = allUsers.filter(
    (u: Record<string, unknown>) => u.status === "ACTIVE",
  ).length;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            All Platform Users
          </h1>
          <p className="mt-1 text-sm text-purple-300/40">
            Cross-tenant user management with organization & billing details
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-blue-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Users</p>
              <p className="text-2xl font-semibold">{totalCount}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-orange-500" />
            <div>
              <p className="text-sm text-purple-300/40">Super Admins</p>
              <p className="text-2xl font-semibold">{superAdminCount}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <UserCheck className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-sm text-purple-300/40">Active (this page)</p>
              <p className="text-2xl font-semibold">{activeCount}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/40" />
          <Input
            placeholder="Search by name, email, or org…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        {usersQuery.isLoading ? (
          <PageSpinner />
        ) : (
          <Table
            columns={userColumns}
            data={usersQuery.data?.data ?? []}
            page={page}
            totalPages={usersQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
}
