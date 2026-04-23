import { useQuery } from '@tanstack/react-query';
import { reportsApi, envelopesApi, templatesApi } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { FileText, Mail, CheckCircle, Clock } from 'lucide-react';

export default function DashboardHome() {
  const statsQuery = useQuery({ queryKey: ['reports', 'envelope-stats'], queryFn: reportsApi.envelopeStats });
  const envelopesQuery = useQuery({
    queryKey: ['envelopes', 'recent'],
    queryFn: () => envelopesApi.list({ page: 1, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }),
  });
  const templatesQuery = useQuery({
    queryKey: ['templates', 'count'],
    queryFn: () => templatesApi.list({ page: 1, limit: 1 }),
  });

  if (statsQuery.isLoading) return <PageSpinner />;

  const stats = statsQuery.data;
  const recentEnvelopes = envelopesQuery.data?.data ?? [];
  const templateCount = templatesQuery.data?.meta?.total ?? 0;

  const cards = [
    { label: 'Total Envelopes', value: stats?.total ?? 0, icon: <Mail className="h-6 w-6 text-blue-500" /> },
    { label: 'Pending', value: stats?.pending ?? 0, icon: <Clock className="h-6 w-6 text-yellow-500" /> },
    { label: 'Completed', value: stats?.completed ?? 0, icon: <CheckCircle className="h-6 w-6 text-green-500" /> },
    { label: 'Templates', value: templateCount, icon: <FileText className="h-6 w-6 text-purple-500" /> },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Stat cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{c.label}</p>
                <p className="mt-1 text-2xl font-semibold text-gray-900">{c.value}</p>
              </div>
              {c.icon}
            </div>
          </Card>
        ))}
      </div>

      {/* Recent activity */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Recent Envelopes</h2>
        {recentEnvelopes.length === 0 ? (
          <p className="text-sm text-gray-500">No envelopes yet.</p>
        ) : (
          <div className="space-y-3">
            {recentEnvelopes.map((env: Record<string, unknown>) => (
              <div key={env.id as string} className="flex items-center justify-between rounded-md border border-gray-100 p-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{env.subject as string}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(env.createdAt as string).toLocaleDateString()}
                  </p>
                </div>
                <Badge variant={env.status as string}>{env.status as string}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
