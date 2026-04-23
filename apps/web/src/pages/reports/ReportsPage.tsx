import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { PageSpinner } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { BarChart3, TrendingUp, FileText } from "lucide-react";

export default function ReportsPage() {
  const [days, setDays] = useState(30);
  const dayOptions = [
    { value: "7", label: "Last 7 days" },
    { value: "30", label: "Last 30 days" },
    { value: "90", label: "Last 90 days" },
  ];
  const statsQuery = useQuery({
    queryKey: ["reports", "envelope-stats"],
    queryFn: reportsApi.envelopeStats,
  });
  const activityQuery = useQuery({
    queryKey: ["reports", "signing-activity", days],
    queryFn: () => reportsApi.signingActivity(days),
  });
  const usageQuery = useQuery({
    queryKey: ["reports", "template-usage"],
    queryFn: reportsApi.templateUsage,
  });

  if (statsQuery.isLoading || activityQuery.isLoading || usageQuery.isLoading)
    return <PageSpinner />;

  const stats =
    (statsQuery.data as {
      total?: number;
      byStatus?: Record<string, number>;
    }) ?? {};
  const activity = (activityQuery.data as Array<Record<string, unknown>>) ?? [];
  const usage = (usageQuery.data as Array<Record<string, unknown>>) ?? [];
  const statusEntries = Object.entries(stats.byStatus ?? {});
  const peakCount = Math.max(
    1,
    ...activity.map((item) => Number(item.count ?? 0)),
  );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-white">Reports</h1>
        <Select
          value={String(days)}
          onChange={(event) => setDays(Number(event.target.value))}
          options={dayOptions}
          containerClassName="w-auto"
          className="w-[150px]"
        />
      </div>

      {/* Envelope stats */}
      <Card className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-purple-400" />
          <h2 className="text-lg font-semibold text-white">
            Envelope Statistics
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-purple-500/10 p-4 text-center">
            <p className="text-2xl font-bold text-white">{stats.total ?? 0}</p>
            <p className="text-sm text-purple-300/40">Total Envelopes</p>
          </div>
          {statusEntries.map(([key, val]) => (
            <div
              key={key}
              className="rounded-lg border border-purple-500/10 p-4 text-center"
            >
              <p className="text-2xl font-bold text-white">{val}</p>
              <p className="text-sm text-purple-300/40 capitalize">
                {key.replace(/([A-Z])/g, " $1")}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Signing activity */}
      <Card className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-semibold text-white">
            Signing Activity (last {days} days)
          </h2>
        </div>
        {activity.length === 0 ? (
          <p className="text-sm text-purple-300/40">
            No activity data available
          </p>
        ) : (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-purple-500/10 p-3">
                <p className="text-xs uppercase tracking-wide text-purple-300/40">
                  Sent
                </p>
                <p className="mt-1 text-xl font-semibold text-white">
                  {activity.reduce(
                    (sum, item) => sum + Number(item.sent ?? 0),
                    0,
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-purple-500/10 p-3">
                <p className="text-xs uppercase tracking-wide text-purple-300/40">
                  Completed
                </p>
                <p className="mt-1 text-xl font-semibold text-white">
                  {activity.reduce(
                    (sum, item) => sum + Number(item.completed ?? 0),
                    0,
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-purple-500/10 p-3">
                <p className="text-xs uppercase tracking-wide text-purple-300/40">
                  Signed Events
                </p>
                <p className="mt-1 text-xl font-semibold text-white">
                  {activity.reduce(
                    (sum, item) => sum + Number(item.signed ?? 0),
                    0,
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-end gap-1" style={{ height: 160 }}>
              {activity.map((d, i) => {
                const h = (Number(d.count ?? 0) / peakCount) * 100;
                return (
                  <div key={i} className="group relative flex-1">
                    <div
                      className="mx-auto w-full max-w-[20px] rounded-t bg-purple-600/100 transition-colors hover:bg-purple-600"
                      style={{ height: `${Math.max(h, 2)}%` }}
                    />
                    <div className="absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded bg-gray-800 px-2 py-1 text-xs text-white group-hover:block">
                      {Number(d.count ?? 0)}
                    </div>
                    <p className="mt-2 truncate text-center text-[10px] text-purple-300/40">
                      {String(d.date).slice(5)}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Template usage */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-purple-400" />
          <h2 className="text-lg font-semibold text-white">Template Usage</h2>
        </div>
        {usage.length === 0 ? (
          <p className="text-sm text-purple-300/40">No template usage data</p>
        ) : (
          <div className="space-y-3">
            {usage.map((t) => (
              <div
                key={t.id as string}
                className="flex items-center justify-between rounded-md border border-purple-500/10 p-3"
              >
                <div>
                  <p className="text-sm font-medium text-white">
                    {t.name as string}
                  </p>
                  <p className="text-xs text-purple-300/40">
                    {t.envelopeCount as number} envelopes
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={String(t.status || "primary")}>
                    {String(t.status)}
                  </Badge>
                  <Badge variant="primary">{t.envelopeCount as number}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
