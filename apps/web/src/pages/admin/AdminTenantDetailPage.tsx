import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import {
  ArrowLeft,
  Building2,
  Users,
  FileText,
  Mail,
  Key,
  Webhook,
  Shield,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
  AlertTriangle,
  FileWarning,
} from "lucide-react";
import { useState } from "react";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: React.ReactNode }
> = {
  DRAFT: {
    label: "Draft",
    color: "bg-gray-500/20 text-gray-400",
    icon: <FileText className="h-4 w-4" />,
  },
  SENT: {
    label: "Sent",
    color: "bg-blue-500/20 text-blue-400",
    icon: <Send className="h-4 w-4" />,
  },
  DELIVERED: {
    label: "Delivered",
    color: "bg-cyan-500/20 text-cyan-400",
    icon: <Mail className="h-4 w-4" />,
  },
  IN_PROGRESS: {
    label: "In Progress",
    color: "bg-yellow-500/20 text-yellow-400",
    icon: <Clock className="h-4 w-4" />,
  },
  COMPLETED: {
    label: "Completed",
    color: "bg-green-500/20 text-green-400",
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  DECLINED: {
    label: "Declined",
    color: "bg-red-500/20 text-red-400",
    icon: <XCircle className="h-4 w-4" />,
  },
  VOIDED: {
    label: "Voided",
    color: "bg-orange-500/20 text-orange-400",
    icon: <AlertTriangle className="h-4 w-4" />,
  },
  EXPIRED: {
    label: "Expired",
    color: "bg-zinc-500/20 text-zinc-400",
    icon: <FileWarning className="h-4 w-4" />,
  },
};

export default function AdminTenantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const tenantQuery = useQuery({
    queryKey: ["super-admin", "tenants", id],
    queryFn: () => superAdminApi.getTenantDetail(id!),
    enabled: !!id,
  });

  const apiKeysQuery = useQuery({
    queryKey: ["super-admin", "tenants", id, "api-keys"],
    queryFn: () => superAdminApi.listTenantApiKeys(id!),
    enabled: !!id,
  });

  const webhooksQuery = useQuery({
    queryKey: ["super-admin", "tenants", id, "webhooks"],
    queryFn: () => superAdminApi.listTenantWebhooks(id!),
    enabled: !!id,
  });

  const regenerateMutation = useMutation({
    mutationFn: (keyId: string) =>
      superAdminApi.regenerateTenantApiKey(id!, keyId),
    onSuccess: () => {
      toast("API key regenerated — new key emailed to tenant admin", "success");
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "tenants", id, "api-keys"],
      });
    },
    onError: () => toast("Failed to regenerate API key", "error"),
  });

  const revokeMutation = useMutation({
    mutationFn: (keyId: string) => superAdminApi.revokeTenantApiKey(id!, keyId),
    onSuccess: () => {
      toast("API key revoked", "success");
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "tenants", id, "api-keys"],
      });
    },
    onError: () => toast("Failed to revoke API key", "error"),
  });

  if (tenantQuery.isLoading) return <PageSpinner />;
  if (tenantQuery.isError) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400">Failed to load tenant details.</p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => navigate("/admin/tenants")}
        >
          Back to Tenants
        </Button>
      </div>
    );
  }

  const tenant = tenantQuery.data;
  const counts = tenant?._count ?? {};
  const statusCounts = tenant?.envelopeStatusCounts ?? {};
  const isSuspended = !!tenant?.deletedAt;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/admin/tenants")}
        >
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <Building2 className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white">{tenant?.name}</h1>
            <Badge variant={isSuspended ? "danger" : "success"}>
              {isSuspended ? "Suspended" : "Active"}
            </Badge>
            {tenant?.billingPlan && (
              <Badge variant="default">
                {tenant.billingPlan.plan?.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-1">
            Slug: <span className="text-gray-300">{tenant?.slug}</span>
            {tenant?.supportEmail && (
              <>
                {" "}
                &middot; Support:{" "}
                <span className="text-gray-300">{tenant.supportEmail}</span>
              </>
            )}
            {tenant?.createdAt && (
              <>
                {" "}
                &middot; Created:{" "}
                <span className="text-gray-300">
                  {new Date(tenant.createdAt).toLocaleDateString()}
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Overview Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <MetricCard
          icon={<Users className="h-5 w-5 text-blue-400" />}
          label="Users"
          value={counts.memberships ?? 0}
        />
        <MetricCard
          icon={<FileText className="h-5 w-5 text-indigo-400" />}
          label="Templates"
          value={counts.templates ?? 0}
        />
        <MetricCard
          icon={<Mail className="h-5 w-5 text-purple-400" />}
          label="Envelopes"
          value={counts.envelopes ?? 0}
        />
        <MetricCard
          icon={<Webhook className="h-5 w-5 text-cyan-400" />}
          label="Webhooks"
          value={counts.webhooks ?? 0}
        />
        <MetricCard
          icon={<Key className="h-5 w-5 text-amber-400" />}
          label="API Keys"
          value={counts.apiKeys ?? 0}
        />
      </div>

      {/* Envelope Status Breakdown */}
      <Card>
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Mail className="h-5 w-5 text-purple-400" /> Envelope Status
            Breakdown
          </h2>
        </div>
        <div className="p-4">
          {Object.keys(statusCounts).length === 0 ? (
            <p className="text-gray-400 text-sm">No envelopes yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(STATUS_CONFIG).map(([status, config]) => {
                const count = statusCounts[status] ?? 0;
                if (
                  count === 0 &&
                  !["DRAFT", "SENT", "IN_PROGRESS", "COMPLETED"].includes(
                    status,
                  )
                )
                  return null;
                return (
                  <div
                    key={status}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 ${config.color}`}
                  >
                    {config.icon}
                    <div>
                      <p className="text-xs opacity-70">{config.label}</p>
                      <p className="text-lg font-bold">{count}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Webhooks */}
      <Card>
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Webhook className="h-5 w-5 text-cyan-400" /> Webhook Subscriptions
          </h2>
        </div>
        <div className="p-4">
          {webhooksQuery.isLoading ? (
            <PageSpinner />
          ) : !webhooksQuery.data?.data?.length ? (
            <p className="text-gray-400 text-sm">No webhooks configured.</p>
          ) : (
            <div className="space-y-3">
              {webhooksQuery.data.data.map((wh: any) => (
                <div
                  key={wh.id}
                  className="flex items-center justify-between rounded-lg border border-gray-700 bg-gray-800/50 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {wh.url}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Events: {wh.events?.join(", ") || "none"} &middot;
                      Deliveries: {wh._count?.deliveries ?? 0}
                    </p>
                  </div>
                  <Badge variant={wh.active ? "success" : "danger"}>
                    {wh.active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* API Keys */}
      <Card>
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Key className="h-5 w-5 text-amber-400" /> API Keys
          </h2>
        </div>
        <div className="p-4">
          {apiKeysQuery.isLoading ? (
            <PageSpinner />
          ) : !apiKeysQuery.data?.data?.length ? (
            <p className="text-gray-400 text-sm">No API keys issued.</p>
          ) : (
            <div className="space-y-3">
              {apiKeysQuery.data.data.map((key: any) => (
                <ApiKeyRow
                  key={key.id}
                  apiKey={key}
                  onRegenerate={() => regenerateMutation.mutate(key.id)}
                  onRevoke={() => revokeMutation.mutate(key.id)}
                  isRegenerating={regenerateMutation.isPending}
                  isRevoking={revokeMutation.isPending}
                />
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Security Policy */}
      {tenant?.securityPolicy && (
        <Card>
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-400" /> Security Policy
            </h2>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <PolicyItem
              label="MFA Required"
              value={tenant.securityPolicy.mfaRequired ? "Yes" : "No"}
            />
            <PolicyItem
              label="Session Timeout"
              value={`${tenant.securityPolicy.sessionTimeoutMinutes ?? 60}m`}
            />
            <PolicyItem
              label="Max Login Attempts"
              value={tenant.securityPolicy.maxLoginAttempts ?? 5}
            />
            <PolicyItem
              label="Lockout Duration"
              value={`${tenant.securityPolicy.lockoutDurationMinutes ?? 15}m`}
            />
          </div>
        </Card>
      )}
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <Card>
      <div className="flex items-center gap-3 p-4">
        {icon}
        <div>
          <p className="text-xs text-gray-400">{label}</p>
          <p className="text-xl font-bold text-white">{value}</p>
        </div>
      </div>
    </Card>
  );
}

function PolicyItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <p className="text-gray-400">{label}</p>
      <p className="text-white font-medium">{String(value)}</p>
    </div>
  );
}

function ApiKeyRow({
  apiKey,
  onRegenerate,
  onRevoke,
  isRegenerating,
  isRevoking,
}: {
  apiKey: any;
  onRegenerate: () => void;
  onRevoke: () => void;
  isRegenerating: boolean;
  isRevoking: boolean;
}) {
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);

  const maskedDisplay = showKey
    ? apiKey.maskedKey || apiKey.keyPrefix + "****"
    : "••••••••••••••••";

  const handleCopy = () => {
    navigator.clipboard.writeText(apiKey.maskedKey || apiKey.keyPrefix);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-700 bg-gray-800/50 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-white">{apiKey.name}</p>
          <Badge variant={apiKey.revoked ? "danger" : "success"}>
            {apiKey.revoked ? "Revoked" : apiKey.mode || "LIVE"}
          </Badge>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <code className="text-xs font-mono text-gray-300 bg-gray-900 px-2 py-0.5 rounded">
            {maskedDisplay}
          </code>
          <button
            onClick={() => setShowKey(!showKey)}
            className="text-gray-400 hover:text-gray-200"
          >
            {showKey ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={handleCopy}
            className="text-gray-400 hover:text-gray-200"
          >
            {copied ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-0.5">
          Created: {new Date(apiKey.createdAt).toLocaleDateString()}
          {apiKey.lastUsedAt && (
            <>
              {" "}
              &middot; Last used:{" "}
              {new Date(apiKey.lastUsedAt).toLocaleDateString()}
            </>
          )}
          {apiKey.expiresAt && (
            <>
              {" "}
              &middot; Expires:{" "}
              {new Date(apiKey.expiresAt).toLocaleDateString()}
            </>
          )}
        </p>
      </div>
      {!apiKey.revoked && (
        <div className="flex gap-2 ml-4">
          <Button
            size="sm"
            variant="ghost"
            onClick={onRegenerate}
            loading={isRegenerating}
            title="Regenerate — new key emailed to tenant admin"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Regenerate
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={onRevoke}
            loading={isRevoking}
          >
            Revoke
          </Button>
        </div>
      )}
    </div>
  );
}
