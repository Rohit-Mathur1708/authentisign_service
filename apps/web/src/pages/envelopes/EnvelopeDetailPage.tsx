import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { envelopesApi } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { useState } from "react";
import {
  Send,
  XCircle,
  Bell,
  Download,
  ChevronLeft,
  Clock,
  CheckCircle,
  Eye,
  FileDown,
} from "lucide-react";

export default function EnvelopeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  const { data: envelope, isLoading } = useQuery({
    queryKey: ["envelope", id],
    queryFn: () => envelopesApi.getById(id!),
    enabled: !!id,
  });

  const { data: timeline } = useQuery({
    queryKey: ["envelope-timeline", id],
    queryFn: () => envelopesApi.getTimeline(id!),
    enabled: !!id,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["envelope", id] });

  const sendMutation = useMutation({
    mutationFn: () => envelopesApi.send(id!),
    onSuccess: () => {
      toast("Envelope sent", "success");
      invalidate();
    },
    onError: () => toast("Failed to send", "error"),
  });

  const voidMutation = useMutation({
    mutationFn: () => envelopesApi.void(id!, { reason: voidReason }),
    onSuccess: () => {
      toast("Envelope voided", "success");
      setVoidOpen(false);
      invalidate();
    },
    onError: () => toast("Failed to void", "error"),
  });

  const remindMutation = useMutation({
    mutationFn: () => envelopesApi.remind(id!),
    onSuccess: () => toast("Reminders sent", "success"),
    onError: () => toast("Failed to send reminders", "error"),
  });

  const openBuilderHtmlForPrint = async (blob: Blob, fallbackName: string) => {
    const html = await blob.text();
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast("Please allow popups to download builder documents", "error");
      return;
    }

    // Wait for the download HTML's JavaScript to finish paginating before
    // triggering print.  The inline script posts a message when page cards
    // are built and rendered (after fonts load + rAF cycles).
    let printed = false;
    const safePrint = () => {
      if (printed) return;
      printed = true;
      try {
        if (printWindow && !printWindow.closed) printWindow.print();
      } catch {
        // popup may have been closed by user
      }
    };

    const onMessage = (e: MessageEvent) => {
      if (e.source === printWindow && e.data?.type === "signdoc:ready") {
        window.removeEventListener("message", onMessage);
        safePrint();
      }
    };
    window.addEventListener("message", onMessage);

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    // Fallback: poll the popup's readiness flag every 500ms.
    // This covers cases where postMessage is blocked (e.g. cross-origin).
    const poll = setInterval(() => {
      try {
        if (
          (printWindow as unknown as Record<string, unknown>).__signdocReady
        ) {
          clearInterval(poll);
          window.removeEventListener("message", onMessage);
          safePrint();
        }
      } catch {
        // cross-origin — rely on postMessage only
      }
    }, 500);

    // Hard fallback: if nothing worked after 15 seconds, print anyway.
    setTimeout(() => {
      clearInterval(poll);
      window.removeEventListener("message", onMessage);
      safePrint();
    }, 15000);
  };

  const handleDownload = async () => {
    try {
      const result = await envelopesApi.downloadFinal(id!);
      if (result.isBuilderHtml) {
        await openBuilderHtmlForPrint(
          result.blob,
          envelope?.subject || "document",
        );
      } else {
        const url = URL.createObjectURL(result.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${envelope?.subject || "document"}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      toast("Download failed", "error");
    }
  };

  if (isLoading) return <PageSpinner />;
  if (!envelope)
    return <p className="text-purple-300/40">Envelope not found</p>;

  const recipients = (envelope.recipients as Record<string, unknown>[]) ?? [];
  const events = (timeline as Record<string, unknown>[]) ?? [];

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/envelopes")}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{envelope.subject}</h1>
          {envelope.message && (
            <p className="text-sm text-purple-300/40">{envelope.message}</p>
          )}
        </div>
        <Badge variant={envelope.status}>{envelope.status}</Badge>
      </div>

      {/* Actions */}
      <div className="mb-6 flex flex-wrap gap-3">
        {envelope.status === "DRAFT" && (
          <Button
            onClick={() => sendMutation.mutate()}
            loading={sendMutation.isPending}
          >
            <Send className="h-4 w-4" /> Send
          </Button>
        )}
        {["SENT", "DELIVERED", "IN_PROGRESS"].includes(envelope.status) && (
          <>
            <Button
              variant="secondary"
              onClick={() => remindMutation.mutate()}
              loading={remindMutation.isPending}
            >
              <Bell className="h-4 w-4" /> Remind
            </Button>
            <Button variant="danger" onClick={() => setVoidOpen(true)}>
              <XCircle className="h-4 w-4" /> Void
            </Button>
          </>
        )}
        {envelope.status === "COMPLETED" && (
          <>
            <Button variant="outline" onClick={handleDownload}>
              <Download className="h-4 w-4" /> Download All
            </Button>
            {recipients.map((r) => {
              const rType = (r.recipientType as string) || "SIGNER";
              if (rType === "CC" || rType === "VIEWER") return null;
              return (
                <Button
                  key={r.id as string}
                  variant="outline"
                  onClick={async () => {
                    try {
                      const result = await envelopesApi.downloadForRecipient(
                        id!,
                        r.id as string,
                      );
                      if (result.isBuilderHtml) {
                        await openBuilderHtmlForPrint(
                          result.blob,
                          (r.name as string) || "signer",
                        );
                      } else {
                        const url = URL.createObjectURL(result.blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${(r.name as string) || "signer"}-signed.pdf`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }
                    } catch {
                      toast("Download failed", "error");
                    }
                  }}
                >
                  <FileDown className="h-4 w-4" /> {r.name as string}
                </Button>
              );
            })}
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recipients */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">Recipients</h2>
          <div className="space-y-3">
            {recipients.map((r) => (
              <div
                key={r.id as string}
                className="flex items-center justify-between rounded-md border border-purple-500/10 p-3"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    {r.name as string}
                  </p>
                  <p className="text-xs text-purple-300/40">
                    {r.email as string} · {r.recipientRole as string}
                  </p>
                </div>
                <Badge variant={r.status as string}>{r.status as string}</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Timeline */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">Timeline</h2>
          {events.length === 0 ? (
            <p className="text-sm text-purple-300/40">No events yet</p>
          ) : (
            <div className="space-y-3">
              {events.map((ev, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {ev.action === "ENVELOPE_COMPLETED" ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : ev.action === "ENVELOPE_VIEWED" ? (
                      <Eye className="h-5 w-5 text-blue-500" />
                    ) : (
                      <Clock className="h-5 w-5 text-purple-300/40" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-purple-200">
                      {(ev.action as string).replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-purple-300/40">
                      {new Date(ev.createdAt as string).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Void modal */}
      <Modal
        open={voidOpen}
        onClose={() => setVoidOpen(false)}
        title="Void Envelope"
      >
        <div className="space-y-4">
          <p className="text-sm text-purple-300/40">
            This action cannot be undone. All recipients will be notified.
          </p>
          <Input
            label="Reason"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Enter a reason for voiding"
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setVoidOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => voidMutation.mutate()}
              loading={voidMutation.isPending}
            >
              Void Envelope
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
