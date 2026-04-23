import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { tenantsApi, usersApi } from "@/lib/api";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { useEffect, useState } from "react";
import { Shield, X, Plus } from "lucide-react";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  legalName: z.string().optional(),
  supportEmail: z
    .string()
    .email("Enter a valid support email")
    .optional()
    .or(z.literal("")),
  supportPhone: z.string().optional(),
  websiteUrl: z
    .string()
    .url("Enter a valid website URL")
    .optional()
    .or(z.literal("")),
  publicAppBaseUrl: z
    .string()
    .url("Enter a valid public app URL")
    .optional()
    .or(z.literal("")),
  signingRedirectBaseUrl: z
    .string()
    .url("Enter a valid signing redirect base URL")
    .optional()
    .or(z.literal("")),
  allowedSigningRedirectOrigin: z
    .string()
    .url("Enter a valid allowed origin")
    .optional()
    .or(z.literal("")),
  defaultSigningPathTemplate: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || value.startsWith("/"),
      "Signing path template must start with /",
    ),
  defaultLocale: z.string().optional(),
  defaultTimezone: z.string().optional(),
  dateFormat: z.string().optional(),
  emailReplyTo: z
    .string()
    .email("Enter a valid reply-to email")
    .optional()
    .or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

export default function SettingsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant, isLoading } = useQuery({
    queryKey: ["tenant", "current"],
    queryFn: tenantsApi.getCurrent,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (tenant) {
      reset({
        name: tenant.name,
        legalName: tenant.legalName || "",
        supportEmail: tenant.supportEmail || "",
        supportPhone: tenant.supportPhone || "",
        websiteUrl: tenant.websiteUrl || "",
        publicAppBaseUrl: tenant.publicAppBaseUrl || "",
        signingRedirectBaseUrl: tenant.signingRedirectBaseUrl || "",
        allowedSigningRedirectOrigin: tenant.allowedSigningRedirectOrigin || "",
        defaultSigningPathTemplate:
          tenant.defaultSigningPathTemplate || "/sign/{redirectToken}",
        defaultLocale: tenant.defaultLocale || "en-US",
        defaultTimezone: tenant.defaultTimezone || "UTC",
        dateFormat: tenant.dateFormat || "MM/DD/YYYY",
        emailReplyTo: tenant.emailReplyTo || "",
      });
    }
  }, [tenant, reset]);

  const updateMutation = useMutation({
    mutationFn: (d: FormData) => tenantsApi.update(d),
    onSuccess: () => {
      toast("Settings saved", "success");
      queryClient.invalidateQueries({ queryKey: ["tenant", "current"] });
    },
    onError: () => toast("Failed to save", "error"),
  });

  if (isLoading) return <PageSpinner />;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-white">Settings</h1>
      <Card>
        <form
          onSubmit={handleSubmit((d) => updateMutation.mutate(d))}
          className="space-y-4"
        >
          <Input
            label="Organization Name"
            error={errors.name?.message}
            {...register("name")}
          />
          <Input
            label="Legal Name"
            error={errors.legalName?.message}
            {...register("legalName")}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Support Email"
              error={errors.supportEmail?.message}
              {...register("supportEmail")}
            />
            <Input
              label="Reply-To Email"
              error={errors.emailReplyTo?.message}
              {...register("emailReplyTo")}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Support Phone"
              error={errors.supportPhone?.message}
              {...register("supportPhone")}
            />
            <Input
              label="Website URL"
              error={errors.websiteUrl?.message}
              {...register("websiteUrl")}
            />
          </div>
          <div className="space-y-4 rounded-lg border border-purple-500/10 p-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Signing Redirect
              </h2>
              <p className="mt-1 text-xs text-purple-300/40">
                Configure the tenant domain used in signer emails. Tenant
                developers can override the route per envelope through the
                create-envelope API using signingRedirectPath.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Input
                label="Public App Base URL"
                error={errors.publicAppBaseUrl?.message}
                {...register("publicAppBaseUrl")}
              />
              <Input
                label="Signing Redirect Base URL"
                error={errors.signingRedirectBaseUrl?.message}
                {...register("signingRedirectBaseUrl")}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Input
                label="Allowed Signing Origin"
                error={errors.allowedSigningRedirectOrigin?.message}
                {...register("allowedSigningRedirectOrigin")}
              />
              <Input
                label="Default Signing Path Template"
                error={errors.defaultSigningPathTemplate?.message}
                {...register("defaultSigningPathTemplate")}
              />
            </div>
            <p className="text-xs text-purple-300/40">
              Supported placeholders: {"{redirectToken}"}, {"{envelopeId}"},{" "}
              {"{recipientId}"}, {"{recipientRole}"}. Example: /esign/envelope/
              {"{redirectToken}"}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Input
              label="Default Locale"
              error={errors.defaultLocale?.message}
              {...register("defaultLocale")}
            />
            <Input
              label="Default Timezone"
              error={errors.defaultTimezone?.message}
              {...register("defaultTimezone")}
            />
            <Input
              label="Date Format"
              error={errors.dateFormat?.message}
              {...register("dateFormat")}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={updateMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Card>

      {/* Domain Restriction */}
      <DomainRestrictionSection />
    </div>
  );
}

function DomainRestrictionSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newDomain, setNewDomain] = useState("");

  const domainsQuery = useQuery({
    queryKey: ["domain-restrictions"],
    queryFn: usersApi.getAllowedDomains,
  });

  const updateMutation = useMutation({
    mutationFn: (domains: string[]) => usersApi.setAllowedDomains(domains),
    onSuccess: () => {
      toast("Domain restrictions updated", "success");
      queryClient.invalidateQueries({ queryKey: ["domain-restrictions"] });
    },
    onError: () => toast("Failed to update domain restrictions", "error"),
  });

  const domains: string[] = domainsQuery.data?.domains ?? [];

  const addDomain = () => {
    const d = newDomain.trim().toLowerCase();
    if (!d) return;
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) {
      toast("Enter a valid domain (e.g. example.com)", "error");
      return;
    }
    if (domains.includes(d)) {
      toast("Domain already added", "error");
      return;
    }
    updateMutation.mutate([...domains, d]);
    setNewDomain("");
  };

  const removeDomain = (domain: string) => {
    updateMutation.mutate(domains.filter((d) => d !== domain));
  };

  return (
    <Card className="mt-6">
      <div className="mb-4 flex items-center gap-2">
        <Shield className="h-5 w-5 text-blue-500" />
        <h2 className="text-lg font-semibold text-white">
          Invite Domain Restrictions
        </h2>
      </div>
      <p className="mb-4 text-sm text-purple-300/40">
        When domains are configured, only users with email addresses from these
        domains can be invited to your organization. Leave empty to allow any
        domain.
      </p>
      <div className="mb-4 flex gap-2">
        <input
          type="text"
          placeholder="example.com"
          className="flex-1 rounded-md border border-purple-500/20 px-3 py-2 text-sm"
          value={newDomain}
          onChange={(e) => setNewDomain(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addDomain())}
        />
        <Button
          size="sm"
          onClick={addDomain}
          loading={updateMutation.isPending}
        >
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
      {domains.length === 0 ? (
        <p className="text-sm italic text-purple-300/40">
          No domain restrictions — all email domains are allowed
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {domains.map((d) => (
            <span
              key={d}
              className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-3 py-1 text-sm text-blue-400"
            >
              {d}
              <button
                onClick={() => removeDomain(d)}
                className="text-blue-400 hover:text-red-500"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
