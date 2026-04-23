import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { envelopesApi, templatesApi } from "@/lib/api";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { AlertTriangle, Braces, Info, Plus, Trash2 } from "lucide-react";

const recipientSchema = z.object({
  email: z.string().email("Invalid email"),
  name: z.string().min(1, "Name required"),
  recipientRole: z.string().min(1, "Role required"),
  recipientType: z.string().default("SIGNER"),
  routingOrder: z.coerce.number().min(1).default(1),
});

const schema = z.object({
  templateId: z.string().min(1, "Select a template"),
  subject: z.string().min(1, "Subject is required"),
  message: z.string().optional(),
  expiresAt: z.string().optional(),
  recipients: z.array(recipientSchema).min(1, "Add at least one recipient"),
  variables: z.record(z.string(), z.string()).optional(),
});

type FormData = z.infer<typeof schema>;

const ROLE_LABELS: Record<string, string> = {
  signer_1: "Signer 1",
  signer_2: "Signer 2",
  signer_3: "Signer 3",
  approver_1: "Approver 1",
};
function roleLabel(role: string) {
  return ROLE_LABELS[role] ?? role;
}

export default function EnvelopeCreatePage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: templateData } = useQuery({
    queryKey: ["templates", "published"],
    queryFn: () => templatesApi.list({ status: "PUBLISHED", limit: 100 }),
  });

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      recipients: [
        {
          email: "",
          name: "",
          recipientRole: "signer_1",
          recipientType: "SIGNER",
          routingOrder: 1,
        },
      ],
    },
  });

  const {
    fields: recipientFields,
    append,
    remove,
  } = useFieldArray({ control, name: "recipients" });

  // Watch selected template to validate recipient roles
  const selectedTemplateId = useWatch({ control, name: "templateId" });
  const watchedRecipients = useWatch({ control, name: "recipients" });

  const { data: selectedTemplateData } = useQuery({
    queryKey: ["template", selectedTemplateId],
    queryFn: () => templatesApi.getById(selectedTemplateId!),
    enabled: !!selectedTemplateId,
  });

  // Extract unique recipient roles defined in the template fields
  const templateFields: Array<Record<string, unknown>> =
    (selectedTemplateData?.versions?.[0]?.fields as Array<
      Record<string, unknown>
    >) ?? [];
  const templateRoles = [
    ...new Set(
      templateFields.map((f) => f.recipientRole as string).filter(Boolean),
    ),
  ];

  // Extract variable fields from selected template
  const variableFields = templateFields.filter(
    (f) => f.fieldType === "VARIABLE" && f.variableKey,
  );

  const createMutation = useMutation({
    mutationFn: (data: FormData) => envelopesApi.create(data),
    onSuccess: (env) => {
      toast("Envelope created", "success");
      navigate(`/envelopes/${env.id}`);
    },
    onError: () => toast("Failed to create envelope", "error"),
  });

  const templates = templateData?.data ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold text-white">Create Envelope</h1>
      <form
        onSubmit={handleSubmit((data) => createMutation.mutate(data))}
        className="space-y-6"
      >
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Envelope Details
          </h2>
          <div className="space-y-4">
            <Select
              label="Template"
              error={errors.templateId?.message}
              placeholder="Select a template"
              options={templates.map((t: Record<string, unknown>) => ({
                value: t.id as string,
                label: t.name as string,
              }))}
              {...register("templateId")}
            />
            <Input
              label="Subject"
              error={errors.subject?.message}
              {...register("subject")}
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">
                Message (optional)
              </label>
              <textarea
                className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
                rows={3}
                {...register("message")}
              />
            </div>
            <Input
              label="Expires At"
              type="datetime-local"
              {...register("expiresAt")}
            />
          </div>
        </Card>

        {/* Template role information banner */}
        {selectedTemplateId && templateFields.length > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-500/10 p-3 text-sm text-blue-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">
                Template signature fields are assigned to:
              </p>
              <p className="mt-0.5">
                {templateRoles.length > 0
                  ? templateRoles.map(roleLabel).join(", ")
                  : "No fields defined yet — add signature fields in the template editor."}
              </p>
              <p className="mt-1 text-xs text-blue-400">
                Each recipient's <strong>Role</strong> below must match one of
                these to receive their signature block.
              </p>
            </div>
          </div>
        )}

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recipients</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                append({
                  email: "",
                  name: "",
                  recipientRole: `signer_${recipientFields.length + 1}`,
                  recipientType: "SIGNER",
                  routingOrder: recipientFields.length + 1,
                })
              }
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          {errors.recipients?.message && (
            <p className="mb-3 text-sm text-red-400">
              {errors.recipients.message}
            </p>
          )}
          <div className="space-y-4">
            {recipientFields.map((field, idx) => {
              const recipRole = watchedRecipients?.[idx]?.recipientRole ?? "";
              const roleHasNoFields =
                selectedTemplateId &&
                templateRoles.length > 0 &&
                recipRole &&
                !templateRoles.includes(recipRole);
              return (
                <div
                  key={field.id}
                  className={`flex items-start gap-3 rounded-lg border p-4 ${
                    roleHasNoFields
                      ? "border-amber-300 bg-amber-50"
                      : "border-purple-500/10"
                  }`}
                >
                  {roleHasNoFields && (
                    <div className="-mt-1 mb-2 flex w-full items-center gap-1.5 text-xs text-amber-700 col-span-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Role <strong>{recipRole}</strong> has no signature fields
                      in this template. Add fields for this role in the template
                      editor, or change the role to one of:{" "}
                      {templateRoles.map(roleLabel).join(", ")}.
                    </div>
                  )}
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Name"
                      error={errors.recipients?.[idx]?.name?.message}
                      {...register(`recipients.${idx}.name`)}
                    />
                    <Input
                      label="Email"
                      type="email"
                      error={errors.recipients?.[idx]?.email?.message}
                      {...register(`recipients.${idx}.email`)}
                    />
                    <Input
                      label="Role"
                      error={errors.recipients?.[idx]?.recipientRole?.message}
                      {...register(`recipients.${idx}.recipientRole`)}
                    />
                    <Select
                      label="Type"
                      options={[
                        { value: "SIGNER", label: "Signer" },
                        { value: "APPROVER", label: "Approver" },
                        { value: "CC", label: "CC" },
                        { value: "VIEWER", label: "Viewer" },
                      ]}
                      {...register(`recipients.${idx}.recipientType`)}
                    />
                    <Input
                      label="Routing Order"
                      type="number"
                      {...register(`recipients.${idx}.routingOrder`)}
                    />
                  </div>
                  {recipientFields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(idx)}
                      className="mt-6 text-red-400 hover:text-red-400"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Variable Fields section — only shown when template has VARIABLE fields */}
        {variableFields.length > 0 && (
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Braces className="h-5 w-5 text-purple-400" />
              <h2 className="text-lg font-semibold text-white">
                Variable Fields
              </h2>
            </div>
            <p className="mb-4 text-sm text-purple-300/60">
              Provide values for the template's variable fields. These will be
              pre-filled and read-only for signers.
            </p>
            <div className="space-y-3">
              {variableFields.map((vf) => {
                const key = vf.variableKey as string;
                return (
                  <Input
                    key={key}
                    label={
                      (vf.label as string) ||
                      key
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (c) => c.toUpperCase())
                    }
                    placeholder={`Value for ${key}`}
                    {...register(`variables.${key}`)}
                  />
                );
              })}
            </div>
          </Card>
        )}

        <div className="flex justify-end gap-3">
          <Button
            variant="secondary"
            type="button"
            onClick={() => navigate("/envelopes")}
          >
            Cancel
          </Button>
          <Button type="submit" loading={createMutation.isPending}>
            Create Envelope
          </Button>
        </div>
      </form>
    </div>
  );
}
