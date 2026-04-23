import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { templatesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { Edit, Upload, Archive, Copy, ChevronLeft } from 'lucide-react';

export default function TemplateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: template, isLoading } = useQuery({
    queryKey: ['template', id],
    queryFn: () => templatesApi.getById(id!),
    enabled: !!id,
  });

  const { data: versions } = useQuery({
    queryKey: ['template-versions', id],
    queryFn: () => templatesApi.getVersions(id!),
    enabled: !!id,
  });

  const publishMutation = useMutation({
    mutationFn: () => templatesApi.publish(id!),
    onSuccess: () => {
      toast('Template published', 'success');
      queryClient.invalidateQueries({ queryKey: ['template', id] });
    },
    onError: () => toast('Failed to publish', 'error'),
  });

  const archiveMutation = useMutation({
    mutationFn: () => templatesApi.archive(id!),
    onSuccess: () => {
      toast('Template archived', 'success');
      queryClient.invalidateQueries({ queryKey: ['template', id] });
    },
    onError: () => toast('Failed to archive', 'error'),
  });

  const cloneMutation = useMutation({
    mutationFn: () => templatesApi.clone(id!),
    onSuccess: (res) => {
      toast('Template cloned', 'success');
      navigate(`/templates/${res.id}`);
    },
    onError: () => toast('Failed to clone', 'error'),
  });

  if (isLoading) return <PageSpinner />;
  if (!template) return <p className="text-purple-300/40">Template not found</p>;

  const latestVersion = template.versions?.[0];
  const latestLayout = (latestVersion?.layoutConfig as Record<string, unknown> | undefined) ?? undefined;
  const latestHeader = (latestVersion?.headerConfig as Record<string, unknown> | undefined) ?? undefined;
  const latestFooter = (latestVersion?.footerConfig as Record<string, unknown> | undefined) ?? undefined;

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/templates')}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{template.name}</h1>
          {template.description && <p className="text-sm text-purple-300/40">{template.description}</p>}
        </div>
        <Badge variant={template.status}>{template.status}</Badge>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <Button variant="outline" onClick={() => navigate(`/templates/${id}/edit`)}>
          <Edit className="h-4 w-4" /> Edit Builder
        </Button>
        {template.status === 'DRAFT' && (
          <Button onClick={() => publishMutation.mutate()} loading={publishMutation.isPending}>
            <Upload className="h-4 w-4" /> Publish
          </Button>
        )}
        {template.status !== 'ARCHIVED' && (
          <Button variant="secondary" onClick={() => archiveMutation.mutate()} loading={archiveMutation.isPending}>
            <Archive className="h-4 w-4" /> Archive
          </Button>
        )}
        <Button variant="secondary" onClick={() => cloneMutation.mutate()} loading={cloneMutation.isPending}>
          <Copy className="h-4 w-4" /> Clone
        </Button>
      </div>

      {/* Info */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold text-white">Details</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-purple-300/40">Created</dt>
              <dd className="text-white">{new Date(template.createdAt).toLocaleDateString()}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-purple-300/40">Updated</dt>
              <dd className="text-white">{new Date(template.updatedAt).toLocaleDateString()}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-purple-300/40">Status</dt>
              <dd><Badge variant={template.status}>{template.status}</Badge></dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold text-white">Version History</h2>
          {versions && versions.length > 0 ? (
            <div className="space-y-2">
              {versions.map((v: Record<string, unknown>) => (
                <div key={v.id as string} className="flex items-center justify-between rounded-md border border-purple-500/10 p-3">
                  <div>
                    <span className="text-sm font-medium text-white">Version {String(v.version)}</span>
                    {v.isPublished ? <Badge variant="success" className="ml-2">Published</Badge> : null}
                  </div>
                  <span className="text-xs text-purple-300/40">{new Date(v.createdAt as string).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-purple-300/40">No versions available</p>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold text-white">Layout Foundation</h2>
          {latestVersion ? (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Rendering Mode</dt>
                <dd className="text-white">{latestVersion.renderingMode}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Document Title</dt>
                <dd className="text-white">{String(latestLayout?.documentTitle || 'Not set')}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Header</dt>
                <dd className="text-white">{latestHeader?.enabled ? 'Enabled' : 'Disabled'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Footer</dt>
                <dd className="text-white">{latestFooter?.enabled ? 'Enabled' : 'Disabled'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Components</dt>
                <dd className="text-white">{latestVersion.components?.length ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-purple-300/40">Merge Fields</dt>
                <dd className="text-white">{latestVersion.mergeFields?.length ?? 0}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-purple-300/40">No version configuration available yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
