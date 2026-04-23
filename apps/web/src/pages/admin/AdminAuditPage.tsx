import { useQuery } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { PageSpinner } from "@/components/ui/Spinner";
import { usePagination } from "@/hooks/usePagination";

export default function AdminAuditPage() {
  const { page, limit, setPage } = usePagination();

  const auditQuery = useQuery({
    queryKey: ["super-admin", "audit", { page, limit }],
    queryFn: () => superAdminApi.getAuditLogs({ page, limit }),
  });

  const auditColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "action",
      header: "Action",
      render: (row) => <Badge variant="info">{row.action as string}</Badge>,
    },
    { key: "resourceType", header: "Resource" },
    {
      key: "userId",
      header: "User ID",
      render: (row) => {
        const uid = row.userId as string | null;
        return uid ? uid.substring(0, 8) + "..." : "System";
      },
    },
    {
      key: "tenant",
      header: "Tenant",
      render: (row) => {
        const t = row.tenant as { name: string } | null;
        return t?.name ?? "—";
      },
    },
    {
      key: "createdAt",
      header: "When",
      render: (row) => new Date(row.createdAt as string).toLocaleString(),
    },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">
        Platform Audit Log
      </h1>
      <Card>
        {auditQuery.isLoading ? (
          <PageSpinner />
        ) : (
          <Table
            columns={auditColumns}
            data={auditQuery.data?.data ?? []}
            page={page}
            totalPages={auditQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
}
