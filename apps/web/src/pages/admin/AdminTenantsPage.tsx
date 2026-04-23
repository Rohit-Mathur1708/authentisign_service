import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";

export default function AdminTenantsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { page, limit, setPage } = usePagination();

  const tenantsQuery = useQuery({
    queryKey: ["super-admin", "tenants", { page, limit }],
    queryFn: () => superAdminApi.listTenants({ page, limit }),
  });

  const suspendMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.suspendTenant(id),
    onSuccess: () => {
      toast("Tenant suspended", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin"] });
    },
    onError: () => toast("Failed to suspend tenant", "error"),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.activateTenant(id),
    onSuccess: () => {
      toast("Tenant activated", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin"] });
    },
    onError: () => toast("Failed to activate tenant", "error"),
  });

  const tenantColumns: TableColumn<Record<string, unknown>>[] = [
    { key: "name", header: "Name" },
    { key: "slug", header: "Slug" },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const suspended = !!row.deletedAt;
        return (
          <Badge variant={suspended ? "danger" : "success"}>
            {suspended ? "Suspended" : "Active"}
          </Badge>
        );
      },
    },
    {
      key: "_count",
      header: "Users / Envelopes",
      render: (row) => {
        const counts = row._count as Record<string, number> | undefined;
        return `${counts?.memberships ?? 0} / ${counts?.envelopes ?? 0}`;
      },
    },
    {
      key: "createdAt",
      header: "Created",
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (row) => {
        const suspended = !!row.deletedAt;
        return (
          <div className="flex justify-end gap-2">
            {suspended ? (
              <Button
                size="sm"
                onClick={() => activateMutation.mutate(row.id as string)}
                loading={activateMutation.isPending}
              >
                Activate
              </Button>
            ) : (
              <Button
                size="sm"
                variant="danger"
                onClick={() => suspendMutation.mutate(row.id as string)}
                loading={suspendMutation.isPending}
              >
                Suspend
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">All Tenants</h1>
      <Card>
        {tenantsQuery.isLoading ? (
          <PageSpinner />
        ) : (
          <Table
            columns={tenantColumns}
            data={tenantsQuery.data?.data ?? []}
            page={page}
            totalPages={tenantsQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setPage}
            onRowClick={(row) => navigate(`/admin/tenants/${row.id}`)}
          />
        )}
      </Card>
    </div>
  );
}
