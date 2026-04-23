import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { envelopesApi, templatesApi } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { Plus, Trash2 } from 'lucide-react';

const recipientSchema = z.object({
  email: z.string().email('Invalid email'),
  name: z.string().min(1, 'Name required'),
  recipientRole: z.string().min(1, 'Role required'),
  recipientType: z.string().default('SIGNER'),
  routingOrder: z.coerce.number().min(1).default(1),
});

const schema = z.object({
  templateId: z.string().min(1, 'Select a template'),
  subject: z.string().min(1, 'Subject is required'),
  message: z.string().optional(),
  expiresAt: z.string().optional(),
  recipients: z.array(recipientSchema).min(1, 'Add at least one recipient'),
});

type FormData = z.infer<typeof schema>;

export default function EnvelopeCreatePage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: templateData } = useQuery({
    queryKey: ['templates', 'published'],
    queryFn: () => templatesApi.list({ status: 'PUBLISHED', limit: 100 }),
  });

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { recipients: [{ email: '', name: '', recipientRole: 'signer_1', recipientType: 'SIGNER', routingOrder: 1 }] },
  });

  const { fields: recipientFields, append, remove } = useFieldArray({ control, name: 'recipients' });

  const createMutation = useMutation({
    mutationFn: (data: FormData) => envelopesApi.create(data),
    onSuccess: (env) => {
      toast('Envelope created', 'success');
      navigate(`/envelopes/${env.id}`);
    },
    onError: () => toast('Failed to create envelope', 'error'),
  });

  const templates = templateData?.data ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Create Envelope</h1>
      <form onSubmit={handleSubmit((data) => createMutation.mutate(data))} className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Envelope Details</h2>
          <div className="space-y-4">
            <Select
              label="Template"
              error={errors.templateId?.message}
              placeholder="Select a template"
              options={templates.map((t: Record<string, unknown>) => ({ value: t.id as string, label: t.name as string }))}
              {...register('templateId')}
            />
            <Input label="Subject" error={errors.subject?.message} {...register('subject')} />
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Message (optional)</label>
              <textarea
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                rows={3}
                {...register('message')}
              />
            </div>
            <Input label="Expires At" type="datetime-local" {...register('expiresAt')} />
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Recipients</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                append({ email: '', name: '', recipientRole: `signer_${recipientFields.length + 1}`, recipientType: 'SIGNER', routingOrder: recipientFields.length + 1 })
              }
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          {errors.recipients?.message && (
            <p className="mb-3 text-sm text-red-600">{errors.recipients.message}</p>
          )}
          <div className="space-y-4">
            {recipientFields.map((field, idx) => (
              <div key={field.id} className="flex items-start gap-3 rounded-lg border border-gray-200 p-4">
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Name"
                    error={errors.recipients?.[idx]?.name?.message}
                    {...register(`recipients.${idx}.name`)}
                  />
                  <Input
                    label="Email"
                    type="email"
                    error={errors.recipients?.[idx]?.email?.message}
                    {...register(`recipients.${idx}.email`)}
                  />
                  <Input
                    label="Role"
                    error={errors.recipients?.[idx]?.recipientRole?.message}
                    {...register(`recipients.${idx}.recipientRole`)}
                  />
                  <Select
                    label="Type"
                    options={[
                      { value: 'SIGNER', label: 'Signer' },
                      { value: 'APPROVER', label: 'Approver' },
                      { value: 'CC', label: 'CC' },
                      { value: 'VIEWER', label: 'Viewer' },
                    ]}
                    {...register(`recipients.${idx}.recipientType`)}
                  />
                  <Input
                    label="Routing Order"
                    type="number"
                    {...register(`recipients.${idx}.routingOrder`)}
                  />
                </div>
                {recipientFields.length > 1 && (
                  <button type="button" onClick={() => remove(idx)} className="mt-6 text-red-400 hover:text-red-600">
                    <Trash2 className="h-5 w-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="secondary" type="button" onClick={() => navigate('/envelopes')}>
            Cancel
          </Button>
          <Button type="submit" loading={createMutation.isPending}>
            Create Envelope
          </Button>
        </div>
      </form>
    </div>
  );
}
