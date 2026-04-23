import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { tenantsApi } from "@/lib/api";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";

const schema = z.object({
  mfaRequired: z.boolean(),
  mfaRequiredForAdmin: z.boolean(),
  passwordMinLength: z.number().min(8).max(128),
  passwordRequireUppercase: z.boolean(),
  passwordRequireLowercase: z.boolean(),
  passwordRequireNumbers: z.boolean(),
  passwordRequireSpecial: z.boolean(),
  sessionTimeoutMinutes: z.number().min(5).max(1440),
  maxLoginAttempts: z.number().min(3).max(20),
  lockoutDurationMinutes: z.number().min(1).max(1440),
});

type FormData = z.infer<typeof schema>;

const defaults: FormData = {
  mfaRequired: false,
  mfaRequiredForAdmin: false,
  passwordMinLength: 8,
  passwordRequireUppercase: true,
  passwordRequireLowercase: true,
  passwordRequireNumbers: true,
  passwordRequireSpecial: false,
  sessionTimeoutMinutes: 60,
  maxLoginAttempts: 5,
  lockoutDurationMinutes: 15,
};

export default function SecurityPolicyPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: policy, isLoading } = useQuery({
    queryKey: ["tenant", "security-policy"],
    queryFn: tenantsApi.getSecurityPolicy,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (policy) {
      reset({
        mfaRequired: policy.mfaRequired ?? defaults.mfaRequired,
        mfaRequiredForAdmin:
          policy.mfaRequiredForAdmin ?? defaults.mfaRequiredForAdmin,
        passwordMinLength:
          policy.passwordMinLength ?? defaults.passwordMinLength,
        passwordRequireUppercase:
          policy.passwordRequireUppercase ?? defaults.passwordRequireUppercase,
        passwordRequireLowercase:
          policy.passwordRequireLowercase ?? defaults.passwordRequireLowercase,
        passwordRequireNumbers:
          policy.passwordRequireNumbers ?? defaults.passwordRequireNumbers,
        passwordRequireSpecial:
          policy.passwordRequireSpecial ?? defaults.passwordRequireSpecial,
        sessionTimeoutMinutes:
          policy.sessionTimeoutMinutes ?? defaults.sessionTimeoutMinutes,
        maxLoginAttempts: policy.maxLoginAttempts ?? defaults.maxLoginAttempts,
        lockoutDurationMinutes:
          policy.lockoutDurationMinutes ?? defaults.lockoutDurationMinutes,
      });
    }
  }, [policy, reset]);

  const updateMutation = useMutation({
    mutationFn: (d: FormData) => tenantsApi.updateSecurityPolicy(d),
    onSuccess: () => {
      toast("Security policy updated", "success");
      queryClient.invalidateQueries({
        queryKey: ["tenant", "security-policy"],
      });
    },
    onError: () => toast("Failed to update security policy", "error"),
  });

  if (isLoading) return <PageSpinner />;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-white">Security Policy</h1>

      <form
        onSubmit={handleSubmit((d) => updateMutation.mutate(d))}
        className="space-y-6"
      >
        {/* MFA Section */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Multi-Factor Authentication
          </h2>
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                {...register("mfaRequired")}
              />
              <span className="text-sm text-purple-200">
                Require MFA for all users
              </span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                {...register("mfaRequiredForAdmin")}
              />
              <span className="text-sm text-purple-200">
                Require MFA for admin users only
              </span>
            </label>
          </div>
        </Card>

        {/* Password Policy */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Password Policy
          </h2>
          <div className="space-y-4">
            <Input
              label="Minimum password length"
              type="number"
              error={errors.passwordMinLength?.message}
              {...register("passwordMinLength", { valueAsNumber: true })}
            />
            <div className="grid grid-cols-2 gap-4">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                  {...register("passwordRequireUppercase")}
                />
                <span className="text-sm text-purple-200">Require uppercase</span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                  {...register("passwordRequireLowercase")}
                />
                <span className="text-sm text-purple-200">Require lowercase</span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                  {...register("passwordRequireNumbers")}
                />
                <span className="text-sm text-purple-200">Require numbers</span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                  {...register("passwordRequireSpecial")}
                />
                <span className="text-sm text-purple-200">
                  Require special characters
                </span>
              </label>
            </div>
          </div>
        </Card>

        {/* Session & Lockout */}
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Session & Lockout
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Input
              label="Session timeout (min)"
              type="number"
              error={errors.sessionTimeoutMinutes?.message}
              {...register("sessionTimeoutMinutes", { valueAsNumber: true })}
            />
            <Input
              label="Max login attempts"
              type="number"
              error={errors.maxLoginAttempts?.message}
              {...register("maxLoginAttempts", { valueAsNumber: true })}
            />
            <Input
              label="Lockout duration (min)"
              type="number"
              error={errors.lockoutDurationMinutes?.message}
              {...register("lockoutDurationMinutes", { valueAsNumber: true })}
            />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={updateMutation.isPending}>
            Save Security Policy
          </Button>
        </div>
      </form>
    </div>
  );
}
