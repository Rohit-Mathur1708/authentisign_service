import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { rolesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { PageSpinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Plus, Shield, Trash2 } from 'lucide-react';

const roleSchema = z.object({
  name: z.string().min(1, 'Name required'),
  description: z.string().optional(),
});

type RoleFormData = z.infer<typeof roleSchema>;

export default function RoleListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const { data: rolesData, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesApi.list(),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<RoleFormData>({
    resolver: zodResolver(roleSchema),
  });

  const createMutation = useMutation({
    mutationFn: (d: RoleFormData) => rolesApi.create(d),
    onSuccess: () => {
      toast('Role created', 'success');
      setModalOpen(false);
      reset();
      queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: () => toast('Failed to create role', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rolesApi.delete(id),
    onSuccess: () => {
      toast('Role deleted', 'success');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: () => toast('Cannot delete system role', 'error'),
  });

  if (isLoading) return <PageSpinner />;

  const roles = (rolesData?.data ?? rolesData) as Record<string, unknown>[] | undefined;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Roles</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> New Role
        </Button>
      </div>

      {!roles || roles.length === 0 ? (
        <EmptyState icon={<Shield className="h-12 w-12" />} title="No roles found" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => (
            <Card key={role.id as string}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">{String(role.name)}</h3>
                  {role.description ? <p className="mt-1 text-xs text-purple-300/40">{String(role.description)}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  {role.isSystem ? <Badge variant="info">System</Badge> : null}
                  {!role.isSystem ? (
                    <button
                      onClick={() => deleteMutation.mutate(role.id as string)}
                      className="rounded p-1 text-purple-300/40 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
              {/* Permissions */}
              <div className="mt-3 flex flex-wrap gap-1">
                {((role.permissions as Record<string, unknown>[]) ?? []).map((p) => (
                  <Badge key={(p.permissionId ?? p.id) as string} variant="default">
                    {((p.permission as Record<string, unknown>)?.code ?? p.code ?? '') as string}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Role">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Input label="Role Name" error={errors.name?.message} {...register('name')} />
          <Input label="Description" {...register('description')} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
