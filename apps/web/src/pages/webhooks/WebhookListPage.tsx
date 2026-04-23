import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { webhooksApi } from "@/lib/api";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";
import { Plus, Webhook, Trash2, Zap, Bell, ShieldCheck } from "lucide-react";
import WebhookDetailPanel from "./WebhookDetailPanel";

const EVENTS = [
  "envelope.sent",
  "envelope.viewed",
  "envelope.completed",
  "envelope.declined",
  "envelope.voided",
  "envelope.expired",
  "recipient.completed",
  "recipient.declined",
];

const WEBHOOK_PRESETS = [
  {
    id: "all-events",
    name: "All Events",
    description:
      "Subscribe to every envelope and recipient event — ideal for full audit trails.",
    icon: <Zap className="h-6 w-6 text-purple-400" />,
    events: [
      "envelope.sent",
      "envelope.viewed",
      "envelope.completed",
      "envelope.declined",
      "envelope.voided",
      "envelope.expired",
      "recipient.completed",
      "recipient.declined",
    ],
  },
  {
    id: "signing-lifecycle",
    name: "Signing Lifecycle",
    description:
      "Track envelopes from send through completion or decline — the most common setup.",
    icon: <Bell className="h-6 w-6 text-blue-400" />,
    events: [
      "envelope.sent",
      "envelope.completed",
      "envelope.declined",
      "envelope.voided",
    ],
  },
  {
    id: "completion-only",
    name: "Completion Only",
    description:
      "Fire only when an envelope is fully signed — minimal noise, maximum signal.",
    icon: <ShieldCheck className="h-6 w-6 text-green-400" />,
    events: ["envelope.completed", "recipient.completed"],
  },
];

const webhookSchema = z.object({
  url: z.string().url("Must be a valid URL"),
  description: z.string().optional(),
  events: z.array(z.string()).min(1, "Select at least one event"),
});

type WebhookFormData = z.infer<typeof webhookSchema>;

export default function WebhookListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedWebhookId, setSelectedWebhookId] = useState<string | null>(
    null,
  );
  const { page, limit, setPage } = usePagination();

  const [presetUrl, setPresetUrl] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const createFromPreset = (preset: (typeof WEBHOOK_PRESETS)[0]) => {
    if (!presetUrl.trim()) {
      toast("Enter your webhook endpoint URL first", "error");
      return;
    }
    try {
      new URL(presetUrl);
    } catch {
      toast("Enter a valid URL (e.g. https://example.com/webhook)", "error");
      return;
    }
    createMutation.mutate({
      url: presetUrl.trim(),
      description: preset.name,
      events: preset.events,
    });
    setActivePreset(null);
    setPresetUrl("");
  };

  const { data, isLoading } = useQuery({
    queryKey: ["webhooks", { page, limit }],
    queryFn: () => webhooksApi.list({ page, limit }),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<WebhookFormData>({
    resolver: zodResolver(webhookSchema),
    defaultValues: { events: [] },
  });

  const selectedEvents = watch("events");

  const toggleEvent = (event: string) => {
    const current = selectedEvents || [];
    if (current.includes(event)) {
      setValue(
        "events",
        current.filter((e) => e !== event),
      );
    } else {
      setValue("events", [...current, event]);
    }
  };

  const createMutation = useMutation({
    mutationFn: (d: WebhookFormData) => webhooksApi.create(d),
    onSuccess: () => {
      toast("Webhook created", "success");
      setModalOpen(false);
      reset();
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
    onError: () => toast("Failed to create webhook", "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => webhooksApi.delete(id),
    onSuccess: () => {
      toast("Webhook deleted", "success");
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
    onError: () => toast("Failed to delete webhook", "error"),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    { key: "url", header: "URL" },
    {
      key: "description",
      header: "Description",
      render: (row) => (row.description as string) || "—",
    },
    {
      key: "events",
      header: "Events",
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {((row.events as string[]) ?? []).map((e) => (
            <Badge key={e} variant="default">
              {e}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (row) => (
        <Badge variant={row.active ? "success" : "default"}>
          {row.active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            deleteMutation.mutate(row.id as string);
          }}
          className="text-purple-300/40 hover:text-red-500"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  if (isLoading) return <PageSpinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Webhooks</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> New Webhook
        </Button>
      </div>

      {data?.data?.length === 0 ? (
        <div className="space-y-6">
          <EmptyState
            icon={<Webhook className="h-12 w-12" />}
            title="No webhooks configured"
            description="Webhooks notify your server in real-time when events happen. Choose a preset below or create a custom webhook."
          />

          {/* Quick-setup: endpoint URL */}
          <div className="mx-auto max-w-xl">
            <label className="mb-1.5 block text-sm font-medium text-purple-200">
              Your webhook endpoint URL
            </label>
            <Input
              placeholder="https://your-server.com/api/webhooks"
              value={presetUrl}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setPresetUrl(e.target.value)
              }
            />
          </div>

          {/* Presets grid */}
          <div className="grid gap-4 sm:grid-cols-3">
            {WEBHOOK_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="group relative flex flex-col rounded-xl border border-purple-500/20 bg-[#1a1a2e] p-5 transition hover:border-purple-500/40"
              >
                <div className="mb-3 flex items-center gap-3">
                  {preset.icon}
                  <h3 className="text-base font-semibold text-white">
                    {preset.name}
                  </h3>
                </div>
                <p className="mb-4 flex-1 text-sm text-gray-400">
                  {preset.description}
                </p>
                <div className="mb-4 flex flex-wrap gap-1">
                  {preset.events.map((ev) => (
                    <span
                      key={ev}
                      className="rounded bg-purple-500/10 px-2 py-0.5 text-xs text-purple-300"
                    >
                      {ev}
                    </span>
                  ))}
                </div>
                <Button
                  size="sm"
                  className="w-full"
                  loading={
                    createMutation.isPending && activePreset === preset.id
                  }
                  onClick={() => {
                    setActivePreset(preset.id);
                    createFromPreset(preset);
                  }}
                >
                  <Plus className="h-4 w-4" /> Use This Preset
                </Button>
              </div>
            ))}
          </div>

          <p className="text-center text-sm text-gray-500">
            Or{" "}
            <button
              className="text-purple-400 underline hover:text-purple-300"
              onClick={() => setModalOpen(true)}
            >
              create a custom webhook
            </button>{" "}
            with your own event selection.
          </p>
        </div>
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          onRowClick={(row) => setSelectedWebhookId(row.id as string)}
        />
      )}

      {selectedWebhookId && (
        <WebhookDetailPanel
          webhookId={selectedWebhookId}
          onClose={() => setSelectedWebhookId(null)}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Webhook"
        className="max-w-xl"
      >
        <form
          onSubmit={handleSubmit((d) => createMutation.mutate(d))}
          className="space-y-4"
        >
          <Input
            label="URL"
            error={errors.url?.message}
            placeholder="https://example.com/webhook"
            {...register("url")}
          />
          <Input label="Description" {...register("description")} />
          <div>
            <label className="mb-2 block text-sm font-medium text-purple-200">
              Events
            </label>
            {errors.events?.message && (
              <p className="mb-2 text-sm text-red-400">
                {errors.events.message}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {EVENTS.map((ev) => (
                <label
                  key={ev}
                  className="flex items-center gap-2 text-sm text-purple-200"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents?.includes(ev)}
                    onChange={() => toggleEvent(ev)}
                    className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                  />
                  {ev}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
