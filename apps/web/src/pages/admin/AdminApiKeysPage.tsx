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
  RefreshCw,
  Key,
  Building2,
  Search,
  ShieldAlert,
  Activity,
} from "lucide-react";

export default function AdminApiKeysPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { page, limit, setPage } = usePagination();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  const tenantsQuery = useQuery({
    queryKey: ["super-admin", "tenants", { page: 1, limit: 100 }],
    queryFn: () => superAdminApi.listTenants({ page: 1, limit: 100 }),
  });

  const allApiKeysQuery = useQuery({
    queryKey: [
      "super-admin",
      "all-api-keys",
      { page, limit, search: debouncedSearch },
    ],
    queryFn: () =>
      superAdminApi.listAllApiKeys({ page, limit, search: debouncedSearch }),
  });

  const tenantApiKeysQuery = useQuery({
    queryKey: ["super-admin", "tenant-api-keys", selectedTenantId],
    queryFn: () => superAdminApi.listTenantApiKeys(selectedTenantId!),
    enabled: !!selectedTenantId,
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
      queryClient.invalidateQueries({ queryKey: ["super-admin"] });
    },
    onError: () => toast("Failed to create API key", "error"),
  });

  const revokeApiKeyMutation = useMutation({
    mutationFn: ({ tenantId, keyId }: { tenantId: string; keyId: string }) =>
      superAdminApi.revokeTenantApiKey(tenantId, keyId),
    onSuccess: () => {
      toast("API key revoked", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin"] });
    },
    onError: () => toast("Failed to revoke API key", "error"),
  });

  const regenerateApiKeyMutation = useMutation({
    mutationFn: ({ tenantId, keyId }: { tenantId: string; keyId: string }) =>
      superAdminApi.regenerateTenantApiKey(tenantId, keyId),
    onSuccess: () => {
      toast("API key regenerated and sent to tenant admin's email", "success");
      queryClient.invalidateQueries({ queryKey: ["super-admin"] });
    },
    onError: () => toast("Failed to regenerate API key", "error"),
  });

  // Stats from loaded data
  const allKeys = allApiKeysQuery.data?.data ?? [];
  const totalKeys = allApiKeysQuery.data?.meta?.total ?? 0;
  const activeKeys = allKeys.filter(
    (k: Record<string, unknown>) => !k.revoked,
  ).length;
  const revokedKeys = allKeys.filter(
    (k: Record<string, unknown>) => k.revoked,
  ).length;

  const allApiKeyColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "tenant",
      header: "Tenant",
      render: (row) => {
        const tenant = row.tenant as
          | { name: string; slug: string; status: string; supportEmail: string }
          | undefined;
        return tenant ? (
          <div>
            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-purple-300/40" />
              <span className="font-medium">{tenant.name}</span>
            </div>
            <p className="text-xs text-purple-300/40">{tenant.slug}</p>
          </div>
        ) : (
          "—"
        );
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
      key: "expiresAt",
      header: "Expires",
      render: (row) => {
        if (!row.expiresAt) return "Never";
        const d = new Date(row.expiresAt as string);
        const expired = d < new Date();
        return (
          <span className={expired ? "text-red-500" : ""}>
            {d.toLocaleDateString()}
          </span>
        );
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
        const tenantId =
          (row.tenant as { id: string } | undefined)?.id ??
          (row.tenantId as string);
        return !row.revoked && tenantId ? (
          <div className="flex justify-end gap-1">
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

  const tenantKeyColumns: TableColumn<Record<string, unknown>>[] = [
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
          <div className="flex justify-end gap-1">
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

  // Selected tenant billing info for quota display
  const selectedTenant = selectedTenantId
    ? (tenantsQuery.data?.data ?? []).find(
        (t: Record<string, unknown>) => t.id === selectedTenantId,
      )
    : null;
  const tenantPlan = (selectedTenant as any)?.billingPlan;
  const tenantKeyCount = (tenantApiKeysQuery.data?.data ?? []).filter(
    (k: Record<string, unknown>) => !k.revoked,
  ).length;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">
          Platform API Key Management
        </h1>
        <p className="mt-1 text-sm text-purple-300/40">
          Manage API keys across all tenants — view, create, revoke, and
          regenerate
        </p>
      </div>

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="flex items-center gap-3">
            <Key className="h-8 w-8 text-purple-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Keys</p>
              <p className="text-2xl font-semibold">{totalKeys}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <Activity className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-sm text-purple-300/40">Active (this page)</p>
              <p className="text-2xl font-semibold">{activeKeys}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-8 w-8 text-red-500" />
            <div>
              <p className="text-sm text-purple-300/40">Revoked (this page)</p>
              <p className="text-2xl font-semibold">{revokedKeys}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        {/* All API Keys (cross-tenant) */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            All API Keys (Cross-Tenant)
          </h2>

          {/* Search */}
          <div className="mb-4">
            <div className="relative w-80">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/40" />
              <Input
                placeholder="Search by key name or tenant…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          {allApiKeysQuery.isLoading ? (
            <PageSpinner />
          ) : (allApiKeysQuery.data?.data ?? []).length === 0 ? (
            <p className="py-4 text-center text-purple-300/40">No API keys found</p>
          ) : (
            <Table
              columns={allApiKeyColumns}
              data={allApiKeysQuery.data?.data ?? []}
              page={page}
              totalPages={allApiKeysQuery.data?.meta?.totalPages ?? 1}
              onPageChange={setPage}
            />
          )}
        </Card>

        {/* Per-tenant Key Management */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Per-Tenant Key Management
          </h2>
          <p className="mb-4 text-sm text-purple-300/40">
            Select a tenant to manage their API keys directly.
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
              {/* Quota meter for selected tenant */}
              {tenantPlan && (
                <div className="mb-4 rounded-lg border border-purple-500/10 bg-[#13112a] p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-purple-200">
                      API Key Quota ({(tenantPlan.plan as string).toUpperCase()}{" "}
                      plan)
                    </span>
                    <span className="text-purple-300/40">
                      {tenantKeyCount} /{" "}
                      {tenantPlan.apiKeyQuota === -1
                        ? "∞"
                        : tenantPlan.apiKeyQuota}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#0f0e22]/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        tenantPlan.apiKeyQuota !== -1 &&
                        tenantKeyCount >= tenantPlan.apiKeyQuota
                          ? "bg-red-500"
                          : "bg-purple-500/100"
                      }`}
                      style={{
                        width:
                          tenantPlan.apiKeyQuota === -1
                            ? "0%"
                            : `${Math.min(100, Math.round((tenantKeyCount / tenantPlan.apiKeyQuota) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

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

              {tenantApiKeysQuery.isLoading ? (
                <PageSpinner />
              ) : (
                <Table
                  columns={tenantKeyColumns}
                  data={tenantApiKeysQuery.data?.data ?? []}
                />
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
