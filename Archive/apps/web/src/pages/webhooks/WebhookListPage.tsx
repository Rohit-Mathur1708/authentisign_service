import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { webhooksApi } from '@/lib/api';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { usePagination } from '@/hooks/usePagination';
import { Plus, Webhook, Trash2 } from 'lucide-react';

const EVENTS = [
  'envelope.sent', 'envelope.viewed', 'envelope.completed',
  'envelope.declined', 'envelope.voided', 'envelope.expired',
  'recipient.completed', 'recipient.declined',
];

const webhookSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  description: z.string().optional(),
  events: z.array(z.string()).min(1, 'Select at least one event'),
});

type WebhookFormData = z.infer<typeof webhookSchema>;

export default function WebhookListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const { page, limit, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ['webhooks', { page, limit }],
    queryFn: () => webhooksApi.list({ page, limit }),
  });

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<WebhookFormData>({
    resolver: zodResolver(webhookSchema),
    defaultValues: { events: [] },
  });

  const selectedEvents = watch('events');

  const toggleEvent = (event: string) => {
    const current = selectedEvents || [];
    if (current.includes(event)) {
      setValue('events', current.filter((e) => e !== event));
    } else {
      setValue('events', [...current, event]);
    }
  };

  const createMutation = useMutation({
    mutationFn: (d: WebhookFormData) => webhooksApi.create(d),
    onSuccess: () => {
      toast('Webhook created', 'success');
      setModalOpen(false);
      reset();
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
    onError: () => toast('Failed to create webhook', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => webhooksApi.delete(id),
    onSuccess: () => {
      toast('Webhook deleted', 'success');
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    },
    onError: () => toast('Failed to delete webhook', 'error'),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    { key: 'url', header: 'URL' },
    { key: 'description', header: 'Description', render: (row) => (row.description as string) || '—' },
    {
      key: 'events',
      header: 'Events',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {((row.events as string[]) ?? []).map((e) => <Badge key={e} variant="default">{e}</Badge>)}
        </div>
      ),
    },
    {
      key: 'active',
      header: 'Status',
      render: (row) => <Badge variant={row.active ? 'success' : 'default'}>{row.active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <button onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(row.id as string); }} className="text-gray-400 hover:text-red-500">
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  if (isLoading) return <PageSpinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Webhooks</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> New Webhook
        </Button>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState icon={<Webhook className="h-12 w-12" />} title="No webhooks configured" />
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
        />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Webhook" className="max-w-xl">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Input label="URL" error={errors.url?.message} placeholder="https://example.com/webhook" {...register('url')} />
          <Input label="Description" {...register('description')} />
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Events</label>
            {errors.events?.message && <p className="mb-2 text-sm text-red-600">{errors.events.message}</p>}
            <div className="grid grid-cols-2 gap-2">
              {EVENTS.map((ev) => (
                <label key={ev} className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={selectedEvents?.includes(ev)}
                    onChange={() => toggleEvent(ev)}
                    className="h-4 w-4 rounded border-gray-300 text-primary-600"
                  />
                  {ev}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
