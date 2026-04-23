import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiKeysApi, sandboxApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import {
  Key,
  Copy,
  Play,
  Webhook,
  FileText,
  Send,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

type Tab = "keys" | "test-envelopes" | "test-webhooks";

export default function SandboxPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("keys");
  const [createKeyModal, setCreateKeyModal] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [sandboxKey, setSandboxKey] = useState("");

  // Test endpoint state
  const [testSubject, setTestSubject] = useState("Test Document");
  const [testMessage, setTestMessage] = useState("This is a sandbox test");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookEvent, setWebhookEvent] = useState("envelope.completed");
  const [testResults, setTestResults] = useState<Record<
    string,
    unknown
  > | null>(null);

  // List sandbox API keys
  const keysQuery = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => apiKeysApi.list({ page: 1, limit: 50 }),
  });

  const sandboxKeys = (keysQuery.data?.data ?? []).filter(
    (k: Record<string, unknown>) => k.mode === "SANDBOX",
  );

  // Create sandbox key
  const createKeyMutation = useMutation({
    mutationFn: (name: string) =>
      apiKeysApi.create({ name, mode: "SANDBOX" } as Record<string, unknown>),
    onSuccess: (data) => {
      setNewKey(data.key || data.apiKey);
      setKeyName("");
      toast("Sandbox API key created", "success");
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: () => toast("Failed to create sandbox key", "error"),
  });

  // Sandbox test queries
  const sandboxInfoQuery = useQuery({
    queryKey: ["sandbox", "info", sandboxKey],
    queryFn: () => sandboxApi.getInfo(sandboxKey),
    enabled: !!sandboxKey && activeTab !== "keys",
    retry: false,
  });

  const sandboxEnvelopesQuery = useQuery({
    queryKey: ["sandbox", "envelopes", sandboxKey],
    queryFn: () => sandboxApi.listEnvelopes(sandboxKey),
    enabled: !!sandboxKey && activeTab === "test-envelopes",
    retry: false,
  });

  // Test mutations
  const createEnvelopeMutation = useMutation({
    mutationFn: () =>
      sandboxApi.createEnvelope(sandboxKey, {
        subject: testSubject,
        message: testMessage,
      }),
    onSuccess: (data) => {
      setTestResults(data);
      toast("Test envelope created", "success");
      queryClient.invalidateQueries({ queryKey: ["sandbox", "envelopes"] });
    },
    onError: (err: Error) => {
      toast(
        err.message || "Failed — make sure you're using a sandbox key",
        "error",
      );
    },
  });

  const sendEnvelopeMutation = useMutation({
    mutationFn: (id: string) => sandboxApi.sendEnvelope(sandboxKey, id),
    onSuccess: (data) => {
      setTestResults(data);
      toast("Test envelope sent", "success");
      queryClient.invalidateQueries({ queryKey: ["sandbox", "envelopes"] });
    },
    onError: (err: Error) => {
      toast(err.message || "Failed to send test envelope", "error");
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: () =>
      sandboxApi.testWebhook(sandboxKey, {
        url: webhookUrl,
        event: webhookEvent,
      }),
    onSuccess: (data) => {
      setTestResults(data);
      toast("Webhook test sent", "success");
    },
    onError: (err: Error) => {
      toast(
        err.message || "Failed — ensure you're using a sandbox key",
        "error",
      );
    },
  });

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "keys", label: "Sandbox Keys", icon: <Key className="h-4 w-4" /> },
    {
      key: "test-envelopes",
      label: "Test Envelopes",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      key: "test-webhooks",
      label: "Test Webhooks",
      icon: <Webhook className="h-4 w-4" />,
    },
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Sandbox & Testing
          </h1>
          <p className="mt-1 text-sm text-purple-300/40">
            Use sandbox API keys to test integrations without affecting
            production data.
          </p>
        </div>
      </div>

      {/* Sandbox Key Selector */}
      {activeTab !== "keys" && (
        <div className="mb-4 rounded-lg border border-yellow-200 bg-yellow-500/10 p-3">
          <label className="mb-1 block text-sm font-medium text-yellow-300">
            Sandbox API Key (required for test endpoints)
          </label>
          <input
            type="text"
            placeholder="Enter your sandbox API key (starts with sdsk_)..."
            className="w-full rounded-md border border-yellow-300 bg-[#0f0e22] px-3 py-2 text-sm"
            value={sandboxKey}
            onChange={(e) => setSandboxKey(e.target.value)}
          />
          {sandboxKey && sandboxInfoQuery.isError && (
            <p className="mt-1 flex items-center gap-1 text-xs text-red-400">
              <AlertCircle className="h-3 w-3" /> Invalid sandbox key or access
              denied
            </p>
          )}
          {sandboxKey && sandboxInfoQuery.isSuccess && (
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-400">
              <CheckCircle className="h-3 w-3" /> Connected to sandbox
              environment
            </p>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg bg-purple-500/10 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              setTestResults(null);
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-[#0f0e22] text-white shadow-sm"
                : "text-purple-300/40 hover:text-purple-200"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* ── Sandbox Keys Tab ── */}
      {activeTab === "keys" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setCreateKeyModal(true)}>
              <Key className="h-4 w-4" /> Create Sandbox Key
            </Button>
          </div>

          {keysQuery.isLoading ? (
            <PageSpinner />
          ) : sandboxKeys.length === 0 ? (
            <EmptyState
              icon={<Key className="h-12 w-12" />}
              title="No sandbox API keys"
              description="Create a sandbox key to start testing your integration."
            />
          ) : (
            <div className="space-y-3">
              {sandboxKeys.map((key: Record<string, unknown>) => (
                <Card key={key.id as string}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-white">
                        {key.name as string}
                      </p>
                      <p className="text-sm text-purple-300/40">
                        Prefix:{" "}
                        <code className="text-xs">
                          {key.keyPrefix as string}…
                        </code>
                      </p>
                      <p className="text-xs text-purple-300/40">
                        Created{" "}
                        {new Date(key.createdAt as string).toLocaleDateString()}
                        {key.lastUsedAt
                          ? ` · Last used ${new Date(key.lastUsedAt as string).toLocaleDateString()}`
                          : " · Never used"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="warning">SANDBOX</Badge>
                      <Badge variant={key.revoked ? "danger" : "success"}>
                        {key.revoked ? "Revoked" : "Active"}
                      </Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          <Modal
            open={createKeyModal}
            onClose={() => {
              setCreateKeyModal(false);
              setNewKey(null);
              setKeyName("");
            }}
            title={newKey ? "Sandbox Key Created" : "Create Sandbox API Key"}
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
                  <Button
                    onClick={() => {
                      setCreateKeyModal(false);
                      setNewKey(null);
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Input
                  label="Key Name"
                  placeholder="e.g. Development Testing"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                />
                <div className="flex justify-end gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => setCreateKeyModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={!keyName.trim()}
                    loading={createKeyMutation.isPending}
                    onClick={() => createKeyMutation.mutate(keyName.trim())}
                  >
                    Create
                  </Button>
                </div>
              </div>
            )}
          </Modal>
        </div>
      )}

      {/* ── Test Envelopes Tab ── */}
      {activeTab === "test-envelopes" && (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-white">
              Create Test Envelope
            </h2>
            <div className="space-y-3">
              <Input
                label="Subject"
                value={testSubject}
                onChange={(e) => setTestSubject(e.target.value)}
              />
              <Input
                label="Message (optional)"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  disabled={!sandboxKey || !testSubject}
                  loading={createEnvelopeMutation.isPending}
                  onClick={() => createEnvelopeMutation.mutate()}
                >
                  <Play className="h-4 w-4" /> Create Test Envelope
                </Button>
              </div>
            </div>
          </Card>

          {/* Test envelopes list */}
          {sandboxKey && (
            <Card>
              <h2 className="mb-4 text-lg font-semibold text-white">
                Sandbox Envelopes
              </h2>
              {sandboxEnvelopesQuery.isLoading ? (
                <PageSpinner />
              ) : (sandboxEnvelopesQuery.data?.data ?? []).length === 0 ? (
                <p className="py-4 text-center text-purple-300/40">
                  No test envelopes yet
                </p>
              ) : (
                <div className="space-y-2">
                  {(sandboxEnvelopesQuery.data?.data ?? []).map(
                    (env: Record<string, unknown>) => (
                      <div
                        key={env.id as string}
                        className="flex items-center justify-between rounded-lg border border-purple-500/10 p-3"
                      >
                        <div>
                          <p className="font-medium">{env.subject as string}</p>
                          <p className="text-xs text-purple-300/40">
                            {env.id as string} · {env.status as string}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="info">{env.status as string}</Badge>
                          {env.status === "DRAFT" && (
                            <Button
                              size="sm"
                              loading={sendEnvelopeMutation.isPending}
                              onClick={() =>
                                sendEnvelopeMutation.mutate(env.id as string)
                              }
                            >
                              <Send className="h-3 w-3" /> Send
                            </Button>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </Card>
          )}

          {/* Result panel */}
          {testResults && (
            <Card>
              <h3 className="mb-2 text-sm font-semibold text-purple-200">
                Response
              </h3>
              <pre className="max-h-64 overflow-auto rounded-lg bg-gray-900 p-4 text-xs text-green-400">
                {JSON.stringify(testResults, null, 2)}
              </pre>
            </Card>
          )}
        </div>
      )}

      {/* ── Test Webhooks Tab ── */}
      {activeTab === "test-webhooks" && (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-white">
              Test Webhook Delivery
            </h2>
            <div className="space-y-3">
              <Input
                label="Webhook URL"
                placeholder="https://your-server.com/webhooks"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
              />
              <div>
                <label className="mb-1 block text-sm font-medium text-purple-200">
                  Event Type
                </label>
                <select
                  className="w-full rounded-md border border-purple-500/20 px-3 py-2 text-sm"
                  value={webhookEvent}
                  onChange={(e) => setWebhookEvent(e.target.value)}
                >
                  <option value="envelope.completed">envelope.completed</option>
                  <option value="envelope.sent">envelope.sent</option>
                  <option value="envelope.voided">envelope.voided</option>
                  <option value="recipient.signed">recipient.signed</option>
                  <option value="recipient.declined">recipient.declined</option>
                </select>
              </div>
              <Button
                disabled={!sandboxKey || !webhookUrl}
                loading={testWebhookMutation.isPending}
                onClick={() => testWebhookMutation.mutate()}
              >
                <Webhook className="h-4 w-4" /> Send Test Webhook
              </Button>
            </div>
          </Card>

          {testResults && (
            <Card>
              <h3 className="mb-2 text-sm font-semibold text-purple-200">
                Response
              </h3>
              <pre className="max-h-64 overflow-auto rounded-lg bg-gray-900 p-4 text-xs text-green-400">
                {JSON.stringify(testResults, null, 2)}
              </pre>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
