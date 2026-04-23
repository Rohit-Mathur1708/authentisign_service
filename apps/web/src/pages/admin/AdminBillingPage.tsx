import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { superAdminApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { DollarSign, TrendingUp, PieChart } from "lucide-react";

const PLAN_OPTIONS = ["free", "starter", "professional", "enterprise"];

export default function AdminBillingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingTenant, setEditingTenant] = useState<{
    id: string;
    name: string;
    plan: string;
  } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("");

  const billingQuery = useQuery({
    queryKey: ["super-admin", "billing-overview"],
    queryFn: superAdminApi.getBillingOverview,
  });

  const updateBillingMutation = useMutation({
    mutationFn: ({ tenantId, plan }: { tenantId: string; plan: string }) =>
      superAdminApi.updateTenantBilling(tenantId, { plan }),
    onSuccess: () => {
      toast("Tenant billing updated", "success");
      queryClient.invalidateQueries({
        queryKey: ["super-admin", "billing-overview"],
      });
      setEditingTenant(null);
    },
    onError: () => toast("Failed to update billing", "error"),
  });

  if (billingQuery.isLoading) return <PageSpinner />;

  const overview = billingQuery.data || {
    totalTenants: 0,
    totalRevenue: 0,
    planDistribution: {},
    tenantPlans: [],
  };

  const planColors: Record<string, "default" | "info" | "success" | "warning"> =
    {
      free: "default",
      starter: "info",
      professional: "success",
      enterprise: "warning",
    };

  const tenantPlanColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "tenantName",
      header: "Tenant",
      render: (row) => {
        const companyLabel =
          (row.tenantCompanyName as string) ||
          (row.tenantBrandName as string) ||
          null;
        return (
          <div>
            <p className="font-medium">{row.tenantName as string}</p>
            {companyLabel && (
              <p className="text-xs text-purple-300/40">{companyLabel}</p>
            )}
            <p className="text-xs text-purple-300/40">{row.tenantSlug as string}</p>
          </div>
        );
      },
    },
    {
      key: "plan",
      header: "Plan",
      render: (row) => (
        <Badge variant={planColors[(row.plan as string) || "free"] ?? "default"}>
          {((row.plan as string) || "free").toUpperCase()}
        </Badge>
      ),
    },
    {
      key: "envelopeQuota",
      header: "Envelope Quota",
      render: (row) => {
        const q = row.envelopeQuota as number;
        return q === -1 ? "Unlimited" : q.toString();
      },
    },
    {
      key: "apiKeyQuota",
      header: "API Key Quota",
      render: (row) => {
        const q = row.apiKeyQuota as number;
        return q === -1 ? "Unlimited" : q.toString();
      },
    },
    {
      key: "userQuota",
      header: "User Quota",
      render: (row) => {
        const q = row.userQuota as number;
        return q === -1 ? "Unlimited" : q.toString();
      },
    },
    {
      key: "currentPeriodEnd",
      header: "Period Ends",
      render: (row) =>
        row.currentPeriodEnd
          ? new Date(row.currentPeriodEnd as string).toLocaleDateString()
          : "—",
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setEditingTenant({
              id: row.tenantId as string,
              name: row.tenantName as string,
              plan: (row.plan as string) || "free",
            });
            setSelectedPlan((row.plan as string) || "free");
          }}
        >
          Edit Plan
        </Button>
      ),
    },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">
        Platform Billing
      </h1>

      {/* Revenue Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="flex items-center gap-3">
            <DollarSign className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-sm text-purple-300/40">Total Revenue</p>
              <p className="text-2xl font-semibold">
                ${((overview.totalRevenue || 0) / 100).toFixed(2)}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <TrendingUp className="h-8 w-8 text-blue-500" />
            <div>
              <p className="text-sm text-purple-300/40">Paying Tenants</p>
              <p className="text-2xl font-semibold">
                {overview.totalTenants ?? 0}
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-3">
            <PieChart className="h-8 w-8 text-purple-500" />
            <div>
              <p className="text-sm text-purple-300/40">Plan Distribution</p>
              <div className="flex gap-2 pt-1">
                {Object.entries(
                  (overview.planDistribution as Record<string, number>) || {},
                ).map(([plan, count]) => (
                  <Badge
                    key={plan}
                    variant={planColors[plan] ?? "default"}
                  >
                    {plan}: {count}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Tenant Plans Table */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold text-white">
          Tenant Billing Plans
        </h2>
        {(overview.tenantPlans ?? []).length === 0 ? (
          <p className="py-8 text-center text-purple-300/40">
            No billing plans found
          </p>
        ) : (
          <Table
            columns={tenantPlanColumns}
            data={overview.tenantPlans ?? []}
          />
        )}
      </Card>

      {/* Edit Plan Modal */}
      <Modal
        open={!!editingTenant}
        onClose={() => setEditingTenant(null)}
        title={`Edit Plan — ${editingTenant?.name ?? ""}`}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-purple-200">
              Plan
            </label>
            <select
              className="w-full rounded-md border border-purple-500/20 px-3 py-2 text-sm"
              value={selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
            >
              {PLAN_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => setEditingTenant(null)}
            >
              Cancel
            </Button>
            <Button
              loading={updateBillingMutation.isPending}
              onClick={() =>
                editingTenant &&
                updateBillingMutation.mutate({
                  tenantId: editingTenant.id,
                  plan: selectedPlan,
                })
              }
            >
              Update Plan
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
