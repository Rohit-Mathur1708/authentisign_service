import { useQuery } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { PageSpinner } from "@/components/ui/Spinner";
import { Building2, Users, FileText, Mail, Key } from "lucide-react";

export default function AdminOverviewPage() {
  const statsQuery = useQuery({
    queryKey: ["super-admin", "stats"],
    queryFn: superAdminApi.getSystemStats,
  });

  const tenantsQuery = useQuery({
    queryKey: ["super-admin", "tenants", { page: 1, limit: 5 }],
    queryFn: () => superAdminApi.listTenants({ page: 1, limit: 5 }),
  });

  if (statsQuery.isLoading) return <PageSpinner />;

  const stats = statsQuery.data || {};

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
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">
        Platform Overview
      </h1>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <div className="flex items-center gap-3">
            <Building2 className="h-8 w-8 text-blue-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Tenants</p>
              <p className="text-2xl font-semibold">
                {stats.totalTenants ?? 0}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Users</p>
              <p className="text-2xl font-semibold">
                {stats.totalUsers ?? 0}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <FileText className="h-8 w-8 text-purple-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Templates</p>
              <p className="text-2xl font-semibold">
                {stats.totalTemplates ?? 0}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <Mail className="h-8 w-8 text-orange-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Envelopes</p>
              <p className="text-2xl font-semibold">
                {stats.totalEnvelopes ?? 0}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <Key className="h-8 w-8 text-red-500" />
            <div>
              <p className="text-sm text-purple-300/40">Active API Keys</p>
              <p className="text-2xl font-semibold">
                {stats.totalApiKeys ?? 0}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 text-lg font-semibold text-white">
          Recent Tenants
        </h2>
        {tenantsQuery.isLoading ? (
          <PageSpinner />
        ) : (
          <Table
            columns={tenantColumns}
            data={(tenantsQuery.data?.data ?? []).slice(0, 5)}
          />
        )}
      </Card>
    </div>
  );
}
