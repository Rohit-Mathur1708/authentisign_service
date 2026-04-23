import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { BarChart3, TrendingUp, FileText } from 'lucide-react';

export default function ReportsPage() {
  const statsQuery = useQuery({ queryKey: ['reports', 'envelope-stats'], queryFn: reportsApi.envelopeStats });
  const activityQuery = useQuery({ queryKey: ['reports', 'signing-activity'], queryFn: () => reportsApi.signingActivity(30) });
  const usageQuery = useQuery({ queryKey: ['reports', 'template-usage'], queryFn: reportsApi.templateUsage });

  if (statsQuery.isLoading) return <PageSpinner />;

  const stats = statsQuery.data ?? {};
  const activity = (activityQuery.data as Record<string, unknown>[]) ?? [];
  const usage = (usageQuery.data as Record<string, unknown>[]) ?? [];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Reports</h1>

      {/* Envelope stats */}
      <Card className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary-600" />
          <h2 className="text-lg font-semibold text-gray-900">Envelope Statistics</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(stats as Record<string, number>).map(([key, val]) => (
            <div key={key} className="rounded-lg border border-gray-100 p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">{val}</p>
              <p className="text-sm text-gray-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Signing activity */}
      <Card className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-green-600" />
          <h2 className="text-lg font-semibold text-gray-900">Signing Activity (last 30 days)</h2>
        </div>
        {activity.length === 0 ? (
          <p className="text-sm text-gray-500">No activity data available</p>
        ) : (
          <div className="flex items-end gap-1" style={{ height: 160 }}>
            {activity.map((d, i) => {
              const max = Math.max(...activity.map((a) => (a.count as number) || 1));
              const h = ((d.count as number) / max) * 100;
              return (
                <div key={i} className="group relative flex-1">
                  <div
                    className="mx-auto w-full max-w-[20px] rounded-t bg-primary-500 transition-colors hover:bg-primary-600"
                    style={{ height: `${Math.max(h, 2)}%` }}
                  />
                  <div className="absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded bg-gray-800 px-2 py-1 text-xs text-white group-hover:block">
                    {d.count as number}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Template usage */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-purple-600" />
          <h2 className="text-lg font-semibold text-gray-900">Template Usage</h2>
        </div>
        {usage.length === 0 ? (
          <p className="text-sm text-gray-500">No template usage data</p>
        ) : (
          <div className="space-y-3">
            {usage.map((t) => (
              <div key={t.templateId as string} className="flex items-center justify-between rounded-md border border-gray-100 p-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">{t.templateName as string}</p>
                  <p className="text-xs text-gray-500">{t.envelopeCount as number} envelopes</p>
                </div>
                <Badge variant="primary">{t.envelopeCount as number}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
