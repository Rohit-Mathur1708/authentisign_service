import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";
import {
  Building2,
  Users,
  FileText,
  Mail,
  Key,
  ShieldCheck,
  ShieldOff,
  UserX,
  UserCheck,
  RefreshCw,
} from "lucide-react";

type Tab = "overview" | "tenants" | "users" | "api-keys" | "audit";

export default function SuperAdminPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const { page, limit } = usePagination();
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  // ── Queries ──
  const statsQuery = useQuery({
    queryKey: ["super-admin", "stats"],
    queryFn: superAdminApi.getSystemStats,
  });

  const tenantsQuery = useQuery({
    queryKey: ["super-admin", "tenants", { page, limit }],
    queryFn: () => superAdminApi.listTenants({ page, limit }),
    enabled:
      activeTab === "tenants" ||
      activeTab === "overview" ||
      activeTab === "api-keys",
  });

  const usersQuery = useQuery({
    queryKey: ["super-admin", "users", { page, limit }],
    queryFn: () => superAdminApi.listUsers({ page, limit }),
    enabled: activeTab === "users",
  });

  const tenantApiKeysQuery = useQuery({
    queryKey: ["super-admin", "tenant-api-keys", selectedTenantId],
    queryFn: () => superAdminApi.listTenantApiKeys(selectedTenantId!),
    enabled: !!selectedTenantId && activeTab === "api-keys",
  });

  const allApiKeysQuery = useQuery({
    queryKey: ["super-admin", "all-api-keys", { page, limit }],
    queryFn: () => superAdminApi.listAllApiKeys({ page, limit }),
    enabled: activeTab === "api-keys",
  });

  const auditQuery = useQuery({
    queryKey: ["super-admin", "audit", { page, limit }],
    queryFn: () => superAdminApi.getAuditLogs({ page, limit }),
    enabled: activeTab === "audit",
  });

  // ── Mutations ──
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

  const createApiKeyMutation = useMutation({
    mutationFn: ({ tenantId, name }: { tenantId: string; name: string }) =>
      superAdminApi.createTenantApiKey(tenantId, { name }),
    onSuccess: (data) => {
      setCreatedKey(data.key);
      setNewKeyName("");
      toast(
        "API key created — copy it now, it won't be shown again",
        "success",
      );
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "tenant-api-keys"],
      });
    },
    onError: () => toast("Failed to create API key", "error"),
  });

  const revokeApiKeyMutation = useMutation({
    mutationFn: ({ tenantId, keyId }: { tenantId: string; keyId: string }) =>
      superAdminApi.revokeTenantApiKey(tenantId, keyId),
    onSuccess: () => {
      toast("API key revoked", "success");
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "tenant-api-keys"],
      });
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "all-api-keys"],
      });
    },
    onError: () => toast("Failed to revoke API key", "error"),
  });

  const regenerateApiKeyMutation = useMutation({
    mutationFn: ({ tenantId, keyId }: { tenantId: string; keyId: string }) =>
      superAdminApi.regenerateTenantApiKey(tenantId, keyId),
    onSuccess: () => {
      toast("API key regenerated and sent to tenant admin's email", "success");
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "tenant-api-keys"],
      });
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "all-api-keys"],
      });
    },
    onError: () => toast("Failed to regenerate API key", "error"),
  });

  if (statsQuery.isLoading) return <PageSpinner />;

  const stats = statsQuery.data || {};

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "tenants", label: "Tenants" },
    { key: "users", label: "Users" },
    { key: "api-keys", label: "API Keys" },
    { key: "audit", label: "Audit Log" },
  ];

  // ── Table columns ──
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

  const userColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => `${row.firstName} ${row.lastName}`,
    },
    { key: "email", header: "Email" },
    {
      key: "isSuperAdmin",
      header: "Super Admin",
      render: (row) =>
        row.isSuperAdmin ? (
          <Badge variant="success">Yes</Badge>
        ) : (
          <Badge variant="default">No</Badge>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "ACTIVE" ? "success" : "danger"}>
          {row.status as string}
        </Badge>
      ),
    },
    {
      key: "memberships",
      header: "Tenant",
      render: (row) => {
        const memberships = row.memberships as
          | Array<{ tenant: { name: string }; role: { name: string } }>
          | undefined;
        if (!memberships?.length) return "—";
        return memberships
          .map((m) => `${m.tenant.name} (${m.role.name})`)
          .join(", ");
      },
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
        <div className="flex justify-end gap-2">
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
              onClick={() => deactivateUserMutation.mutate(row.id as string)}
              loading={deactivateUserMutation.isPending}
              title="Deactivate user"
            >
              <UserX className="h-3 w-3" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => activateUserMutation.mutate(row.id as string)}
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

  const apiKeyColumns: TableColumn<Record<string, unknown>>[] = [
    { key: "name", header: "Name" },
    { key: "keyPrefix", header: "Prefix" },
    {
      key: "mode",
      header: "Mode",
      render: (row) => (
        <Badge variant={row.mode === "SANDBOX" ? "warning" : "info"}>
          {(row.mode as string) ?? "LIVE"}
        </Badge>
      ),
    },
    {
      key: "revoked",
      header: "Status",
      render: (row) =>
        row.revoked ? (
          <Badge variant="danger">Revoked</Badge>
        ) : (
          <Badge variant="success">Active</Badge>
        ),
    },
    {
      key: "lastUsedAt",
      header: "Last Used",
      render: (row) =>
        row.lastUsedAt
          ? new Date(row.lastUsedAt as string).toLocaleDateString()
          : "Never",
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
      render: (row) =>
        !row.revoked && selectedTenantId ? (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              onClick={() =>
                regenerateApiKeyMutation.mutate({
                  tenantId: selectedTenantId,
                  keyId: row.id as string,
                })
              }
              loading={regenerateApiKeyMutation.isPending}
              title="Regenerate & email to admin"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                revokeApiKeyMutation.mutate({
                  tenantId: selectedTenantId,
                  keyId: row.id as string,
                })
              }
              loading={revokeApiKeyMutation.isPending}
            >
              Revoke
            </Button>
          </div>
        ) : null,
    },
  ];

  const allApiKeyColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "tenant",
      header: "Tenant",
      render: (row) => {
        const tenant = row.tenant as { name: string; slug: string } | undefined;
        return tenant ? `${tenant.name} (${tenant.slug})` : "—";
      },
    },
    { key: "name", header: "Key Name" },
    {
      key: "maskedKey",
      header: "Key (Masked)",
      render: (row) => (
        <code className="rounded bg-purple-500/10 px-2 py-0.5 text-xs">
          {row.maskedKey as string}
        </code>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      render: (row) => (
        <Badge variant={row.mode === "SANDBOX" ? "warning" : "info"}>
          {(row.mode as string) ?? "LIVE"}
        </Badge>
      ),
    },
    {
      key: "revoked",
      header: "Status",
      render: (row) =>
        row.revoked ? (
          <Badge variant="danger">Revoked</Badge>
        ) : (
          <Badge variant="success">Active</Badge>
        ),
    },
    {
      key: "lastUsedAt",
      header: "Last Used",
      render: (row) =>
        row.lastUsedAt
          ? new Date(row.lastUsedAt as string).toLocaleDateString()
          : "Never",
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
        const tenantId =
          (row.tenant as { id: string } | undefined)?.id ??
          (row.tenantId as string);
        return !row.revoked && tenantId ? (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              onClick={() =>
                regenerateApiKeyMutation.mutate({
                  tenantId,
                  keyId: row.id as string,
                })
              }
              loading={regenerateApiKeyMutation.isPending}
              title="Regenerate & email to admin"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                revokeApiKeyMutation.mutate({
                  tenantId,
                  keyId: row.id as string,
                })
              }
              loading={revokeApiKeyMutation.isPending}
            >
              Revoke
            </Button>
          </div>
        ) : null;
      },
    },
  ];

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
        Platform Administration
      </h1>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg bg-purple-500/10 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-[#0f0e22] text-white shadow-sm"
                : "text-purple-300/40 hover:text-purple-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Overview ── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
      )}

      {/* ── Tenants ── */}
      {activeTab === "tenants" && (
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            All Tenants
          </h2>
          {tenantsQuery.isLoading ? (
            <PageSpinner />
          ) : (
            <Table
              columns={tenantColumns}
              data={tenantsQuery.data?.data ?? []}
            />
          )}
        </Card>
      )}

      {/* ── Users ── */}
      {activeTab === "users" && (
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            All Users (Cross-Tenant)
          </h2>
          {usersQuery.isLoading ? (
            <PageSpinner />
          ) : (
            <Table columns={userColumns} data={usersQuery.data?.data ?? []} />
          )}
        </Card>
      )}

      {/* ── API Keys ── */}
      {activeTab === "api-keys" && (
        <div className="space-y-6">
          {/* All API Keys (cross-tenant, masked) */}
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-white">
              All API Keys (Cross-Tenant)
            </h2>
            <p className="mb-4 text-sm text-purple-300/40">
              All tenant API keys with masked values. Regenerated keys are sent
              to the tenant admin's registered email.
            </p>
            {allApiKeysQuery.isLoading ? (
              <PageSpinner />
            ) : (allApiKeysQuery.data?.data ?? []).length === 0 ? (
              <p className="py-4 text-center text-purple-300/40">
                No API keys found
              </p>
            ) : (
              <Table
                columns={allApiKeyColumns}
                data={allApiKeysQuery.data?.data ?? []}
                page={page}
                totalPages={allApiKeysQuery.data?.meta?.totalPages ?? 1}
              />
            )}
          </Card>

          {/* Per-tenant Key Management */}
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-white">
              Cross-Tenant API Key Management
            </h2>
            <p className="mb-4 text-sm text-purple-300/40">
              Select a tenant to manage their API keys.
            </p>
            <div className="mb-4">
              <select
                className="w-full rounded-md border border-purple-500/20 px-3 py-2 text-sm"
                value={selectedTenantId ?? ""}
                onChange={(e) => {
                  setSelectedTenantId(e.target.value || null);
                  setCreatedKey(null);
                }}
              >
                <option value="">Select a tenant...</option>
                {(tenantsQuery.data?.data ?? []).map(
                  (t: Record<string, unknown>) => (
                    <option key={t.id as string} value={t.id as string}>
                      {t.name as string} ({t.slug as string})
                    </option>
                  ),
                )}
              </select>
            </div>

            {selectedTenantId && (
              <>
                {/* Create new key */}
                <div className="mb-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="API key name..."
                    className="flex-1 rounded-md border border-purple-500/20 px-3 py-2 text-sm"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                  />
                  <Button
                    size="sm"
                    disabled={!newKeyName.trim()}
                    loading={createApiKeyMutation.isPending}
                    onClick={() =>
                      createApiKeyMutation.mutate({
                        tenantId: selectedTenantId,
                        name: newKeyName.trim(),
                      })
                    }
                  >
                    Create Key
                  </Button>
                </div>

                {/* Show the created key (one-time) */}
                {createdKey && (
                  <div className="mb-4 rounded-md border border-green-200 bg-emerald-500/10 p-3">
                    <p className="mb-1 text-sm font-medium text-emerald-300">
                      API Key created — copy it now:
                    </p>
                    <code className="block break-all rounded bg-[#0f0e22] p-2 text-xs text-green-900">
                      {createdKey}
                    </code>
                    <button
                      className="mt-2 text-xs text-emerald-400 underline"
                      onClick={() => {
                        navigator.clipboard.writeText(createdKey);
                        toast("Copied to clipboard", "success");
                      }}
                    >
                      Copy to clipboard
                    </button>
                  </div>
                )}

                {/* Keys table */}
                {tenantApiKeysQuery.isLoading ? (
                  <PageSpinner />
                ) : (
                  <Table
                    columns={apiKeyColumns}
                    data={tenantApiKeysQuery.data?.data ?? []}
                  />
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* ── Audit ── */}
      {activeTab === "audit" && (
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Platform Audit Log
          </h2>
          {auditQuery.isLoading ? (
            <PageSpinner />
          ) : (
            <Table columns={auditColumns} data={auditQuery.data?.data ?? []} />
          )}
        </Card>
      )}
    </div>
  );
}
