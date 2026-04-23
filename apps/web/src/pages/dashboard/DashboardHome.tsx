import { useQuery } from "@tanstack/react-query";
import {
  reportsApi,
  envelopesApi,
  templatesApi,
  documentAssetsApi,
} from "@/lib/api";
import { PageSpinner } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import {
  FileText,
  ShoppingCart,
  DollarSign,
  ShoppingBag,
  Shield,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";

/* ── colour tokens ── */
const purple = "#7c3aed";
const violet = "#a855f7";
const indigo = "#6366f1";
const blue = "#3b82f6";
const pink = "#ec4899";

/* ── chart dummy data (will be overridden by real counts) ── */
const pieColors = [purple, violet, indigo, blue, pink];

const monthLabels = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export default function DashboardHome() {
  const statsQuery = useQuery({
    queryKey: ["reports", "envelope-stats"],
    queryFn: reportsApi.envelopeStats,
  });
  const envelopesQuery = useQuery({
    queryKey: ["envelopes", "recent"],
    queryFn: () =>
      envelopesApi.list({
        page: 1,
        limit: 5,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
  });
  const templatesQuery = useQuery({
    queryKey: ["templates", "count"],
    queryFn: () => templatesApi.list({ page: 1, limit: 1 }),
  });
  const documentsQuery = useQuery({
    queryKey: ["documents", "recent"],
    queryFn: () =>
      documentAssetsApi.list({
        page: 1,
        limit: 5,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
  });
  const activityQuery = useQuery({
    queryKey: ["reports", "signing-activity"],
    queryFn: () => reportsApi.signingActivity(),
  });

  if (statsQuery.isLoading) return <PageSpinner />;

  const stats = statsQuery.data;
  const byStatus = stats?.byStatus ?? {};
  const pendingCount =
    (byStatus["SENT"] ?? 0) +
    (byStatus["DELIVERED"] ?? 0) +
    (byStatus["IN_PROGRESS"] ?? 0);
  const completedCount = byStatus["COMPLETED"] ?? 0;
  const recentEnvelopes = envelopesQuery.data?.data ?? [];
  const templateCount = templatesQuery.data?.meta?.total ?? 0;
  const recentDocuments = documentsQuery.data?.data ?? [];

  /* Build pie data from real status counts */
  const pieData = [
    { name: "Completed", value: completedCount },
    { name: "Pending", value: pendingCount },
    { name: "Draft", value: byStatus["DRAFT"] ?? 0 },
    {
      name: "Declined",
      value: (byStatus["DECLINED"] ?? 0) + (byStatus["VOIDED"] ?? 0),
    },
    { name: "Templates", value: templateCount },
  ];
  const totalPie = pieData.reduce((sum, item) => sum + item.value, 0);
  const hasAnalyticsData = totalPie > 0;

  /* Build line chart data from signing activity */
  const activityData = activityQuery.data ?? [];
  const lineData = monthLabels.map((m, i) => {
    const entry = (
      activityData as Array<{ month?: number; count?: number }>
    ).find((a) => a.month === i + 1);
    return { name: m, value: entry?.count ?? 0 };
  });

  /* Bar chart — reuse monthly data or status breakdown */
  const barData = [
    { name: "Sent", value: byStatus["SENT"] ?? 0 },
    { name: "Delivered", value: byStatus["DELIVERED"] ?? 0 },
    { name: "Progress", value: byStatus["IN_PROGRESS"] ?? 0 },
    { name: "Completed", value: completedCount },
    {
      name: "Declined",
      value: (byStatus["DECLINED"] ?? 0) + (byStatus["VOIDED"] ?? 0),
    },
  ];

  /* Stat cards */
  const cards = [
    {
      label: "Total Envelopes",
      value: stats?.total ?? 0,
      icon: <ShoppingCart className="h-5 w-5" />,
      color: "bg-purple-500/20 text-purple-400",
    },
    {
      label: "Pending",
      value: pendingCount,
      icon: <DollarSign className="h-5 w-5" />,
      color: "bg-amber-500/20 text-amber-400",
    },
    {
      label: "Completed",
      value: completedCount,
      icon: <ShoppingBag className="h-5 w-5" />,
      color: "bg-orange-500/20 text-orange-400",
    },
    {
      label: "Templates",
      value: templateCount,
      icon: <Shield className="h-5 w-5" />,
      color: "bg-blue-500/20 text-blue-400",
    },
  ];

  /* Invoice progress  */
  const invoiceData = [
    {
      label: "Completed",
      pct: stats?.total ? Math.round((completedCount / stats.total) * 100) : 0,
      color: "bg-blue-500",
    },
    {
      label: "Pending",
      pct: stats?.total ? Math.round((pendingCount / stats.total) * 100) : 0,
      color: "bg-purple-500",
    },
    {
      label: "Draft",
      pct: stats?.total
        ? Math.round(((byStatus["DRAFT"] ?? 0) / stats.total) * 100)
        : 0,
      color: "bg-pink-500",
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Dashboard</h1>

      {/* ── Stat Cards ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-300/50">{c.label}</p>
                <p className="mt-1 text-3xl font-bold text-white">{c.value}</p>
              </div>
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full ${c.color}`}
              >
                {c.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Charts Row ── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Analytics — Donut */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-2 text-sm font-semibold text-purple-200/70">
            Analytics
          </h2>
          <div className="relative mx-auto h-52 w-52">
            {hasAnalyticsData ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={pieColors[i % pieColors.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-full border border-dashed border-purple-500/20 bg-[#13112a]" />
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-white">{totalPie}</span>
              <span className="text-xs text-purple-300/50">
                {hasAnalyticsData ? "Total" : "No data yet"}
              </span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {pieData.map((d, i) => (
              <div
                key={d.name}
                className="flex items-center gap-1.5 text-xs text-purple-200/60"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: pieColors[i] }}
                />
                {d.name}
              </div>
            ))}
          </div>
        </div>

        {/* Reports — Line */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-4 text-sm font-semibold text-purple-200/70">
            Signing Activity
          </h2>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={lineData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(139,92,246,0.08)"
              />
              <XAxis
                dataKey="name"
                tick={{ fill: "rgba(139,92,246,0.4)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "rgba(139,92,246,0.4)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#13112a",
                  border: "1px solid rgba(139,92,246,0.2)",
                  borderRadius: 8,
                  color: "#fff",
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={purple}
                strokeWidth={2}
                dot={{ fill: purple, r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Turnover — Bar */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-4 text-sm font-semibold text-purple-200/70">
            Status Breakdown
          </h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={barData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(139,92,246,0.08)"
              />
              <XAxis
                dataKey="name"
                tick={{ fill: "rgba(139,92,246,0.4)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "rgba(139,92,246,0.4)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#13112a",
                  border: "1px solid rgba(139,92,246,0.2)",
                  borderRadius: 8,
                  color: "#fff",
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {barData.map((_, i) => (
                  <Cell key={i} fill={pieColors[i % pieColors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Progress + Recent ── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progress bars */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-4 text-sm font-semibold text-purple-200/70">
            Envelope Distribution
          </h2>
          <div className="space-y-4">
            {invoiceData.map((d) => (
              <div key={d.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-purple-200/60">{d.label}</span>
                  <span className="text-purple-200/60">{d.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-purple-500/10">
                  <div
                    className={`h-2 rounded-full ${d.color}`}
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Envelopes */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-4 text-sm font-semibold text-purple-200/70">
            Recent Envelopes
          </h2>
          {recentEnvelopes.length === 0 ? (
            <p className="text-sm text-purple-300/40">No envelopes yet.</p>
          ) : (
            <div className="space-y-3">
              {recentEnvelopes.map((env: Record<string, unknown>) => (
                <div
                  key={env.id as string}
                  className="flex items-center justify-between rounded-lg border border-purple-500/10 bg-[#13112a] p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-purple-100">
                      {env.subject as string}
                    </p>
                    <p className="text-xs text-purple-300/40">
                      {new Date(env.createdAt as string).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={env.status as string}>
                    {env.status as string}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Documents */}
        <div className="rounded-xl border border-purple-500/10 bg-[#0f0e22] p-5">
          <h2 className="mb-4 text-sm font-semibold text-purple-200/70">
            Recent Documents
          </h2>
          {recentDocuments.length === 0 ? (
            <p className="text-sm text-purple-300/40">
              No documents uploaded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentDocuments.map((doc: Record<string, unknown>) => (
                <div
                  key={doc.id as string}
                  className="flex items-center gap-3 rounded-lg border border-purple-500/10 bg-[#13112a] p-3"
                >
                  <FileText className="h-5 w-5 text-purple-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-purple-100">
                      {doc.originalFileName as string}
                    </p>
                    <p className="text-xs text-purple-300/40">
                      {doc.pageCount as number}{" "}
                      {(doc.pageCount as number) === 1 ? "page" : "pages"} ·{" "}
                      {((doc.fileSize as number) / 1024).toFixed(0)} KB ·{" "}
                      {new Date(doc.createdAt as string).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
