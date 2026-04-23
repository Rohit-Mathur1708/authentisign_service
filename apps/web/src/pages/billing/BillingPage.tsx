import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { billingApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { usePagination } from "@/hooks/usePagination";
import {
  CreditCard,
  CheckCircle,
  ArrowUpCircle,
  Key,
  Copy,
  ExternalLink,
} from "lucide-react";

interface Plan {
  id: string;
  plan: string;
  envelopeQuota: number;
  apiKeyQuota: number;
  userQuota: number;
  periodStart?: string;
  periodEnd?: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  usage?: {
    envelopesUsed: number;
    apiKeysUsed: number;
    usersUsed: number;
  };
}

interface AvailablePlan {
  plan?: string;
  name?: string;
  envelopeQuota: number;
  apiKeyQuota: number;
  userQuota: number;
  price: number;
}

export default function BillingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { page, limit, setPage } = usePagination();
  const [searchParams, setSearchParams] = useSearchParams();
  const [upgradeModal, setUpgradeModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDescription, setPaymentDescription] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  // Handle Stripe checkout return
  useEffect(() => {
    const checkout = searchParams.get("checkout");
    if (checkout === "success") {
      toast("Payment successful! Your plan has been upgraded.", "success");
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      searchParams.delete("checkout");
      searchParams.delete("plan");
      setSearchParams(searchParams, { replace: true });
    } else if (checkout === "cancelled") {
      toast("Checkout was cancelled.", "info");
      searchParams.delete("checkout");
      setSearchParams(searchParams, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const planQuery = useQuery({
    queryKey: ["billing", "plan"],
    queryFn: billingApi.getPlan,
  });

  const availablePlansQuery = useQuery({
    queryKey: ["billing", "available-plans"],
    queryFn: billingApi.getAvailablePlans,
  });

  const invoicesQuery = useQuery({
    queryKey: ["billing", "invoices", { page, limit }],
    queryFn: () => billingApi.getInvoices({ page, limit }),
  });

  const stripeStatusQuery = useQuery({
    queryKey: ["billing", "stripe-status"],
    queryFn: billingApi.getStripeStatus,
    staleTime: 5 * 60 * 1000,
  });

  const stripeEnabled = stripeStatusQuery.data?.enabled ?? false;

  const updatePlanMutation = useMutation({
    mutationFn: (plan: string) => billingApi.updatePlan({ plan }),
    onSuccess: () => {
      toast("Plan updated successfully", "success");
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      setUpgradeModal(false);
      setSelectedPlan(null);
    },
    onError: () => toast("Failed to update plan", "error"),
  });

  const paymentMutation = useMutation({
    mutationFn: (data: { amount: number; description?: string }) =>
      billingApi.processPayment(data),
    onSuccess: () => {
      toast("Payment processed successfully", "success");
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      setPaymentModal(false);
      setPaymentAmount("");
      setPaymentDescription("");
    },
    onError: () => toast("Failed to process payment", "error"),
  });

  const payAndGenerateKeyMutation = useMutation({
    mutationFn: (data: { amount: number; description?: string }) =>
      billingApi.processPaymentAndGenerateKey(data),
    onSuccess: (data) => {
      setGeneratedKey(data.apiKey?.key ?? data.apiKey ?? data.key ?? null);
      toast("Payment processed & API key generated", "success");
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: () => toast("Failed to process payment", "error"),
  });

  if (planQuery.isLoading) return <PageSpinner />;

  const plan: Plan | null = planQuery.data;
  const availablePlans: AvailablePlan[] = (availablePlansQuery.data ?? []).map(
    (item: AvailablePlan) => ({
      ...item,
      plan: item.plan ?? item.name ?? "free",
    }),
  );
  const currentPlanKey = (plan?.plan ?? "free").toLowerCase();

  const planColors: Record<string, string> = {
    free: "default",
    starter: "info",
    professional: "success",
    enterprise: "warning",
  };

  const invoiceColumns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "createdAt",
      header: "Date",
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
    { key: "description", header: "Description" },
    {
      key: "amount",
      header: "Amount",
      render: (row) =>
        `$${((row.amount as number) / 100).toFixed(2)} ${((row.currency as string) || "USD").toUpperCase()}`,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "PAID" ? "success" : "warning"}>
          {row.status as string}
        </Badge>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Billing & Payments</h1>
        <div className="flex gap-2">
          {stripeEnabled && plan?.stripeCustomerId && (
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  const { url } = await billingApi.createPortalSession();
                  if (url) window.location.href = url;
                } catch {
                  toast("Failed to open billing portal", "error");
                }
              }}
            >
              <ExternalLink className="h-4 w-4" /> Manage Subscription
            </Button>
          )}
          <Button variant="secondary" onClick={() => setPaymentModal(true)}>
            <CreditCard className="h-4 w-4" /> Make Payment
          </Button>
          <Button onClick={() => setUpgradeModal(true)}>
            <ArrowUpCircle className="h-4 w-4" /> Change Plan
          </Button>
        </div>
      </div>

      {/* Current Plan Card */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center gap-3">
            <CheckCircle className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-sm text-purple-300/40">Current Plan</p>
              <Badge
                variant={
                  (planColors[plan?.plan ?? "free"] as
                    | "default"
                    | "info"
                    | "success"
                    | "warning") ?? "default"
                }
              >
                {(plan?.plan ?? "free").toUpperCase()}
              </Badge>
            </div>
          </div>
        </Card>
        <Card>
          <div>
            <p className="text-sm text-purple-300/40">Envelope Quota</p>
            <p className="text-2xl font-semibold">
              {plan?.envelopeQuota ?? 10}
            </p>
          </div>
        </Card>
        <Card>
          <div>
            <p className="text-sm text-purple-300/40">API Key Quota</p>
            <p className="text-2xl font-semibold">{plan?.apiKeyQuota ?? 2}</p>
          </div>
        </Card>
        <Card>
          <div>
            <p className="text-sm text-purple-300/40">User Quota</p>
            <p className="text-2xl font-semibold">{plan?.userQuota ?? 5}</p>
          </div>
        </Card>
      </div>

      {/* Quota Usage */}
      {plan?.usage && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              label: "Envelopes",
              used: plan.usage.envelopesUsed,
              quota: plan.envelopeQuota,
              color: "bg-blue-500",
            },
            {
              label: "API Keys",
              used: plan.usage.apiKeysUsed,
              quota: plan.apiKeyQuota,
              color: "bg-purple-500/100",
            },
            {
              label: "Users",
              used: plan.usage.usersUsed,
              quota: plan.userQuota,
              color: "bg-emerald-500/100",
            },
          ].map((item) => {
            const unlimited = item.quota === -1;
            const pct = unlimited
              ? 0
              : item.quota > 0
                ? Math.min(100, Math.round((item.used / item.quota) * 100))
                : 0;
            const overLimit = !unlimited && item.used >= item.quota;
            return (
              <Card key={item.label}>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-purple-200">
                      {item.label}
                    </span>
                    <span className="text-purple-300/40">
                      {item.used} / {unlimited ? "∞" : item.quota}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f0e22]/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all ${overLimit ? "bg-red-500" : item.color}`}
                      style={{ width: unlimited ? "0%" : `${pct}%` }}
                    />
                  </div>
                  {overLimit && (
                    <p className="text-xs text-red-500">
                      Quota reached — upgrade to continue
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(plan?.periodStart || plan?.currentPeriodStart) && (
        <p className="mb-6 text-sm text-purple-300/40">
          Billing period:{" "}
          {new Date(
            plan.periodStart || plan.currentPeriodStart!,
          ).toLocaleDateString()}{" "}
          –{" "}
          {new Date(
            plan.periodEnd || plan.currentPeriodEnd || "",
          ).toLocaleDateString()}
        </p>
      )}

      {/* Invoices */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold text-white">
          Payment History
        </h2>
        {invoicesQuery.isLoading ? (
          <PageSpinner />
        ) : (invoicesQuery.data?.data ?? []).length === 0 ? (
          <p className="py-8 text-center text-purple-300/40">No invoices yet</p>
        ) : (
          <Table
            columns={invoiceColumns}
            data={invoicesQuery.data?.data ?? []}
            page={page}
            totalPages={invoicesQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setPage}
          />
        )}
      </Card>

      {/* Upgrade Plan Modal */}
      <Modal
        open={upgradeModal}
        onClose={() => {
          setUpgradeModal(false);
          setSelectedPlan(null);
        }}
        title="Change Plan"
      >
        <div className="space-y-3">
          {availablePlans.map((p: AvailablePlan) => {
            const planKey = (p.plan ?? "free").toLowerCase();

            return (
              <button
                key={planKey}
                type="button"
                onClick={() => setSelectedPlan(planKey)}
                aria-pressed={selectedPlan === planKey}
                className={`w-full rounded-lg border p-4 text-left transition-all ${
                  selectedPlan === planKey
                    ? "border-purple-400 bg-purple-500/15 shadow-[0_0_0_1px_rgba(192,132,252,0.2)]"
                    : "border-purple-500/10 hover:border-purple-400/40 hover:bg-purple-500/5"
                } ${currentPlanKey === planKey ? "border-purple-300/20" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold capitalize text-white">
                        {p.plan}
                      </p>
                      {currentPlanKey === planKey ? (
                        <span className="rounded-full border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-purple-200">
                          Current
                        </span>
                      ) : null}
                      {selectedPlan === planKey ? (
                        <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-emerald-200">
                          Selected
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-purple-300/40">
                      {p.envelopeQuota} envelopes · {p.apiKeyQuota} keys ·{" "}
                      {p.userQuota} users
                    </p>
                  </div>
                  <p className="text-lg font-bold">${p.price}/mo</p>
                </div>
              </button>
            );
          })}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setUpgradeModal(false)}>
              Cancel
            </Button>
            {stripeEnabled && selectedPlan && selectedPlan !== "free" ? (
              <Button
                disabled={!selectedPlan || selectedPlan === currentPlanKey}
                loading={checkoutLoading}
                onClick={async () => {
                  if (!selectedPlan || selectedPlan === currentPlanKey) return;
                  setCheckoutLoading(true);
                  try {
                    const { url } = await billingApi.createCheckoutSession({
                      plan: selectedPlan,
                    });
                    if (url) {
                      window.location.href = url;
                    }
                  } catch {
                    toast("Failed to start checkout", "error");
                    setCheckoutLoading(false);
                  }
                }}
              >
                <CreditCard className="h-4 w-4" /> Pay with Stripe
              </Button>
            ) : (
              <Button
                disabled={!selectedPlan || selectedPlan === currentPlanKey}
                loading={updatePlanMutation.isPending}
                onClick={() =>
                  selectedPlan && updatePlanMutation.mutate(selectedPlan)
                }
              >
                Confirm
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Payment Modal */}
      <Modal
        open={paymentModal}
        onClose={() => {
          setPaymentModal(false);
          setGeneratedKey(null);
        }}
        title="Make Payment"
      >
        {generatedKey ? (
          <div className="space-y-4">
            <p className="text-sm text-purple-300/40">
              Payment processed! Your new API key has been generated. Copy it
              now — it won't be shown again.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-purple-500/10 bg-[#13112a] p-3">
              <code className="flex-1 break-all text-sm">{generatedKey}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(generatedKey);
                  toast("Copied to clipboard", "success");
                }}
                className="text-purple-300/40 hover:text-purple-300/50"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setPaymentModal(false);
                  setGeneratedKey(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">
                Amount (USD)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                placeholder="0.00"
                className="w-full rounded-md border border-purple-500/20 px-3 py-2 text-sm"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">
                Description (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Monthly subscription"
                className="w-full rounded-md border border-purple-500/20 px-3 py-2 text-sm"
                value={paymentDescription}
                onChange={(e) => setPaymentDescription(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => setPaymentModal(false)}
              >
                Cancel
              </Button>
              <Button
                disabled={!paymentAmount || Number(paymentAmount) <= 0}
                loading={paymentMutation.isPending}
                onClick={() =>
                  paymentMutation.mutate({
                    amount: Math.round(Number(paymentAmount) * 100),
                    description: paymentDescription || undefined,
                  })
                }
              >
                <CreditCard className="h-4 w-4" /> Pay
              </Button>
              <Button
                disabled={!paymentAmount || Number(paymentAmount) <= 0}
                loading={payAndGenerateKeyMutation.isPending}
                onClick={() =>
                  payAndGenerateKeyMutation.mutate({
                    amount: Math.round(Number(paymentAmount) * 100),
                    description: paymentDescription || undefined,
                  })
                }
              >
                <Key className="h-4 w-4" /> Pay & Generate API Key
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
