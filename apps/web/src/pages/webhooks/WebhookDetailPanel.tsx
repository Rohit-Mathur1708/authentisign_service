import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { webhooksApi } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { PageSpinner } from "@/components/ui/Spinner";
import {
  X,
  Eye,
  EyeOff,
  Copy,
  Send,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

interface WebhookDetailPanelProps {
  webhookId: string;
  onClose: () => void;
}

export default function WebhookDetailPanel({
  webhookId,
  onClose,
}: WebhookDetailPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showSecret, setShowSecret] = useState(false);

  const { data: webhook, isLoading } = useQuery({
    queryKey: ["webhook", webhookId],
    queryFn: () => webhooksApi.getById(webhookId),
  });

  const testMutation = useMutation({
    mutationFn: () => webhooksApi.test(webhookId),
    onSuccess: () => {
      toast("Test webhook sent", "success");
      queryClient.invalidateQueries({ queryKey: ["webhook", webhookId] });
    },
    onError: () => toast("Test delivery failed", "error"),
  });

  const retryMutation = useMutation({
    mutationFn: (deliveryId: string) =>
      webhooksApi.retryDelivery(webhookId, deliveryId),
    onSuccess: () => {
      toast("Delivery retried", "success");
      queryClient.invalidateQueries({ queryKey: ["webhook", webhookId] });
    },
    onError: () => toast("Retry failed", "error"),
  });

  const copySecret = () => {
    if (webhook?.secret) {
      navigator.clipboard.writeText(webhook.secret);
      toast("Secret copied to clipboard", "success");
    }
  };

  const maskSecret = (secret: string) => {
    if (!secret) return "••••••••";
    return secret.substring(0, 8) + "••••••••••••••••";
  };

  if (isLoading) return <PageSpinner />;
  if (!webhook) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-[#0f0a1e] shadow-2xl border-l border-purple-500/20">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-purple-500/20 bg-[#0f0a1e] px-6 py-4">
          <h2 className="text-lg font-semibold text-white">Webhook Details</h2>
          <button
            onClick={onClose}
            className="text-purple-300/60 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Overview */}
          <Card>
            <div className="space-y-4 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-purple-200">
                  Endpoint URL
                </h3>
                <Badge variant={webhook.active ? "success" : "default"}>
                  {webhook.active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="break-all rounded bg-purple-500/10 px-3 py-2 font-mono text-sm text-white">
                {webhook.url}
              </p>
              {webhook.description && (
                <p className="text-sm text-purple-300/70">
                  {webhook.description}
                </p>
              )}
              <div>
                <h4 className="mb-2 text-sm font-medium text-purple-200">
                  Subscribed Events
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(webhook.events ?? []).map((ev: string) => (
                    <Badge key={ev} variant="default">
                      {ev}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Signing Secret */}
          <Card>
            <div className="space-y-3 p-4">
              <h3 className="text-sm font-medium text-purple-200">
                Signing Secret
              </h3>
              <p className="text-xs text-purple-300/60">
                Use this secret to verify webhook payloads via HMAC-SHA256
                signature.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded bg-purple-500/10 px-3 py-2 font-mono text-sm text-white">
                  {showSecret ? webhook.secret : maskSecret(webhook.secret)}
                </code>
                <button
                  onClick={() => setShowSecret(!showSecret)}
                  className="rounded p-2 text-purple-300/60 hover:bg-purple-500/10 hover:text-white"
                  title={showSecret ? "Hide" : "Reveal"}
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={copySecret}
                  className="rounded p-2 text-purple-300/60 hover:bg-purple-500/10 hover:text-white"
                  title="Copy"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded border border-purple-500/20 bg-purple-900/20 p-3">
                <p className="mb-1 text-xs font-medium text-purple-200">
                  Verification Header
                </p>
                <code className="text-xs text-purple-300/80">
                  X-Webhook-Signature:
                  t=&#123;timestamp&#125;,v1=&#123;hmac_sha256&#125;
                </code>
              </div>
            </div>
          </Card>

          {/* Test Webhook */}
          <Card>
            <div className="flex items-center justify-between p-4">
              <div>
                <h3 className="text-sm font-medium text-purple-200">
                  Test Delivery
                </h3>
                <p className="text-xs text-purple-300/60">
                  Send a test ping event to verify your endpoint is reachable.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => testMutation.mutate()}
                loading={testMutation.isPending}
              >
                <Send className="mr-1 h-3.5 w-3.5" /> Send Test
              </Button>
            </div>
          </Card>

          {/* Recent Deliveries */}
          <Card>
            <div className="p-4">
              <h3 className="mb-4 text-sm font-medium text-purple-200">
                Recent Deliveries
              </h3>
              {!webhook.deliveries || webhook.deliveries.length === 0 ? (
                <p className="text-sm text-purple-300/50">No deliveries yet.</p>
              ) : (
                <div className="space-y-3">
                  {webhook.deliveries.map((d: Record<string, unknown>) => (
                    <div
                      key={d.id as string}
                      className="rounded border border-purple-500/10 bg-purple-500/5 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {d.deliveredAt ? (
                            <CheckCircle2 className="h-4 w-4 text-green-400" />
                          ) : d.failedAt ? (
                            <XCircle className="h-4 w-4 text-red-400" />
                          ) : (
                            <Clock className="h-4 w-4 text-yellow-400" />
                          )}
                          <Badge variant="default">{d.event as string}</Badge>
                          {d.responseStatus && (
                            <span className="font-mono text-xs text-purple-300/60">
                              HTTP {d.responseStatus as number}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-purple-300/40">
                          {new Date(d.createdAt as string).toLocaleString()}
                        </span>
                      </div>
                      {d.failedAt && !d.deliveredAt && (
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs text-red-400/80">
                            {(d.failReason as string) || "Delivery failed"} —
                            Attempt {d.attemptCount as number}/
                            {d.maxAttempts as number}
                          </span>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => retryMutation.mutate(d.id as string)}
                            loading={retryMutation.isPending}
                          >
                            <RotateCcw className="mr-1 h-3 w-3" /> Retry
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Created Info */}
          <div className="text-xs text-purple-300/40">
            Created {new Date(webhook.createdAt).toLocaleString()} · ID:{" "}
            {webhook.id}
          </div>
        </div>
      </div>
    </div>
  );
}
