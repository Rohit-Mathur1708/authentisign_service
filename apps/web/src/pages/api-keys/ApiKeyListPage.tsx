import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiKeysApi, billingApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";
import { Plus, Key, Copy, XCircle } from "lucide-react";

const keySchema = z.object({
  name: z.string().min(1, "Name is required"),
  mode: z.enum(["LIVE", "SANDBOX"]).default("LIVE"),
});

type KeyFormData = z.infer<typeof keySchema>;

const modeOptions = [
  { value: "LIVE", label: "Live" },
  { value: "SANDBOX", label: "Sandbox (Testing)" },
];

export default function ApiKeyListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const { page, limit, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ["api-keys", { page, limit }],
    queryFn: () => apiKeysApi.list({ page, limit }),
  });

  const planQuery = useQuery({
    queryKey: ["billing", "plan"],
    queryFn: billingApi.getPlan,
  });

  const quota = planQuery.data?.apiKeyQuota ?? 0;
  const used = planQuery.data?.usage?.apiKeysUsed ?? 0;
  const unlimited = quota === -1;
  const pct = unlimited
    ? 0
    : quota > 0
      ? Math.min(100, Math.round((used / quota) * 100))
      : 0;
  const overLimit = !unlimited && used >= quota;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<KeyFormData>({
    resolver: zodResolver(keySchema),
  });

  const createMutation = useMutation({
    mutationFn: (d: KeyFormData) => apiKeysApi.create(d),
    onSuccess: (res) => {
      setNewKey(res.key || res.apiKey || "Key created (check response)");
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: () => toast("Failed to create API key", "error"),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.revoke(id),
    onSuccess: () => {
      toast("API key revoked", "success");
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: () => toast("Failed to revoke", "error"),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    { key: "name", header: "Name" },
    {
      key: "keyPrefix",
      header: "Key Prefix",
      render: (row) => (
        <code className="text-xs">{row.keyPrefix as string}…</code>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      render: (row) => (
        <Badge
          variant={(row.mode as string) === "SANDBOX" ? "warning" : "info"}
        >
          {(row.mode as string) ?? "LIVE"}
        </Badge>
      ),
    },
    {
      key: "revoked",
      header: "Status",
      render: (row) => (
        <Badge variant={row.revoked ? "danger" : "success"}>
          {row.revoked ? "Revoked" : "Active"}
        </Badge>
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
      header: "",
      render: (row) =>
        !row.revoked ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              revokeMutation.mutate(row.id as string);
            }}
            className="text-purple-300/40 hover:text-red-500"
          >
            <XCircle className="h-4 w-4" />
          </button>
        ) : null,
    },
  ];

  if (isLoading) return <PageSpinner />;

  const handleCloseModal = () => {
    setModalOpen(false);
    setNewKey(null);
    reset();
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">API Keys</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> New API Key
        </Button>
      </div>

      {/* Quota Meter */}
      <Card className="mb-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-purple-200">API Key Usage</span>
            <span className="text-purple-300/40">
              {used} / {unlimited ? "∞" : quota} keys
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f0e22]/[0.08]">
            <div
              className={`h-full rounded-full transition-all ${overLimit ? "bg-red-500" : "bg-purple-500/100"}`}
              style={{ width: unlimited ? "0%" : `${pct}%` }}
            />
          </div>
          {overLimit && (
            <p className="text-xs text-red-500">
              Quota reached — upgrade your plan to create more keys
            </p>
          )}
        </div>
      </Card>

      {data?.data?.length === 0 ? (
        <EmptyState icon={<Key className="h-12 w-12" />} title="No API keys" />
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
        onClose={handleCloseModal}
        title={newKey ? "API Key Created" : "Create API Key"}
      >
        {newKey ? (
          <div className="space-y-4">
            <p className="text-sm text-purple-300/40">
              Copy this key now. You won't be able to see it again.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-purple-500/10 bg-[#13112a] p-3">
              <code className="flex-1 break-all text-sm">{newKey}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(newKey);
                  toast("Copied to clipboard", "success");
                }}
                className="text-purple-300/40 hover:text-purple-300/50"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleCloseModal}>Done</Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((d) => createMutation.mutate(d))}
            className="space-y-4"
          >
            <Input
              label="Key Name"
              error={errors.name?.message}
              placeholder="e.g. Production API"
              {...register("name")}
            />
            <Select
              label="Mode"
              options={modeOptions}
              defaultValue="LIVE"
              {...register("mode")}
            />
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                type="button"
                onClick={handleCloseModal}
              >
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Create
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
