import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { envelopesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useState } from 'react';
import { Send, XCircle, Bell, Download, ChevronLeft, Clock, CheckCircle, Eye } from 'lucide-react';

export default function EnvelopeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');

  const { data: envelope, isLoading } = useQuery({
    queryKey: ['envelope', id],
    queryFn: () => envelopesApi.getById(id!),
    enabled: !!id,
  });

  const { data: timeline } = useQuery({
    queryKey: ['envelope-timeline', id],
    queryFn: () => envelopesApi.getTimeline(id!),
    enabled: !!id,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['envelope', id] });

  const sendMutation = useMutation({
    mutationFn: () => envelopesApi.send(id!),
    onSuccess: () => { toast('Envelope sent', 'success'); invalidate(); },
    onError: () => toast('Failed to send', 'error'),
  });

  const voidMutation = useMutation({
    mutationFn: () => envelopesApi.void(id!, { reason: voidReason }),
    onSuccess: () => { toast('Envelope voided', 'success'); setVoidOpen(false); invalidate(); },
    onError: () => toast('Failed to void', 'error'),
  });

  const remindMutation = useMutation({
    mutationFn: () => envelopesApi.remind(id!),
    onSuccess: () => toast('Reminders sent', 'success'),
    onError: () => toast('Failed to send reminders', 'error'),
  });

  const handleDownload = async () => {
    try {
      const blob = await envelopesApi.downloadFinal(id!);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${envelope?.subject || 'document'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Download failed', 'error');
    }
  };

  if (isLoading) return <PageSpinner />;
  if (!envelope) return <p className="text-gray-500">Envelope not found</p>;

  const recipients = (envelope.recipients as Record<string, unknown>[]) ?? [];
  const events = (timeline as Record<string, unknown>[]) ?? [];

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/envelopes')}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{envelope.subject}</h1>
          {envelope.message && <p className="text-sm text-gray-500">{envelope.message}</p>}
        </div>
        <Badge variant={envelope.status}>{envelope.status}</Badge>
      </div>

      {/* Actions */}
      <div className="mb-6 flex flex-wrap gap-3">
        {envelope.status === 'DRAFT' && (
          <Button onClick={() => sendMutation.mutate()} loading={sendMutation.isPending}>
            <Send className="h-4 w-4" /> Send
          </Button>
        )}
        {['SENT', 'DELIVERED', 'IN_PROGRESS'].includes(envelope.status) && (
          <>
            <Button variant="secondary" onClick={() => remindMutation.mutate()} loading={remindMutation.isPending}>
              <Bell className="h-4 w-4" /> Remind
            </Button>
            <Button variant="danger" onClick={() => setVoidOpen(true)}>
              <XCircle className="h-4 w-4" /> Void
            </Button>
          </>
        )}
        {envelope.status === 'COMPLETED' && (
          <Button variant="outline" onClick={handleDownload}>
            <Download className="h-4 w-4" /> Download
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recipients */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Recipients</h2>
          <div className="space-y-3">
            {recipients.map((r) => (
              <div key={r.id as string} className="flex items-center justify-between rounded-md border border-gray-100 p-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{r.name as string}</p>
                  <p className="text-xs text-gray-500">{r.email as string} · {r.recipientRole as string}</p>
                </div>
                <Badge variant={r.status as string}>{r.status as string}</Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Timeline */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Timeline</h2>
          {events.length === 0 ? (
            <p className="text-sm text-gray-500">No events yet</p>
          ) : (
            <div className="space-y-3">
              {events.map((ev, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {ev.action === 'ENVELOPE_COMPLETED' ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : ev.action === 'ENVELOPE_VIEWED' ? (
                      <Eye className="h-5 w-5 text-blue-500" />
                    ) : (
                      <Clock className="h-5 w-5 text-gray-400" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700">{(ev.action as string).replace(/_/g, ' ')}</p>
                    <p className="text-xs text-gray-500">{new Date(ev.createdAt as string).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Void modal */}
      <Modal open={voidOpen} onClose={() => setVoidOpen(false)} title="Void Envelope">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">This action cannot be undone. All recipients will be notified.</p>
          <Input
            label="Reason"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Enter a reason for voiding"
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setVoidOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => voidMutation.mutate()} loading={voidMutation.isPending}>
              Void Envelope
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
