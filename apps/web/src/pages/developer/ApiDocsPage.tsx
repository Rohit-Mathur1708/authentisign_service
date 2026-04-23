import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  BookOpen,
  Key,
  FileText,
  Mail,
  Upload,
  Users,
  Webhook,
  PenTool,
  Download,
  ChevronDown,
  ChevronRight,
  Lock,
} from "lucide-react";

interface ApiEndpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  auth: "Bearer" | "API Key" | "Token" | "Public";
  description?: string;
}

interface ApiSection {
  title: string;
  icon: React.ReactNode;
  description: string;
  endpoints: ApiEndpoint[];
}

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-green-500/20 text-green-300",
  POST: "bg-blue-500/20 text-blue-300",
  PATCH: "bg-yellow-500/20 text-yellow-300",
  DELETE: "bg-red-500/20 text-red-300",
};

const API_SECTIONS: ApiSection[] = [
  {
    title: "Authentication",
    icon: <Lock className="h-5 w-5" />,
    description:
      "Register, login, and manage JWT tokens. All authenticated requests require a Bearer token.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/auth/register",
        summary: "Register a new user and create a tenant organization",
        auth: "Public",
      },
      {
        method: "POST",
        path: "/api/v1/auth/login",
        summary: "Login with email and password to receive JWT tokens",
        auth: "Public",
      },
      {
        method: "POST",
        path: "/api/v1/auth/refresh",
        summary: "Refresh an expired access token using your refresh token",
        auth: "Public",
      },
    ],
  },
  {
    title: "Document Assets",
    icon: <Upload className="h-5 w-5" />,
    description:
      "Upload PDF documents to use as templates or envelope documents.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/document-assets/upload",
        summary: "Upload a PDF document (multipart/form-data)",
        auth: "Bearer",
        description:
          'Send file as form field "file". Accepted: application/pdf. Returns pageCount and documentAssetId.',
      },
      {
        method: "GET",
        path: "/api/v1/document-assets",
        summary: "List uploaded document assets",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "Templates",
    icon: <FileText className="h-5 w-5" />,
    description:
      "Create and manage reusable document templates with fields for signers. Templates must be published before use.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/templates",
        summary: "Create a new template",
        auth: "Bearer",
        description: "Provide name, description, documentAssetId, and tags.",
      },
      {
        method: "GET",
        path: "/api/v1/templates",
        summary: "List templates with pagination/filter",
        auth: "Bearer",
        description: "Query params: status, page, limit, search.",
      },
      {
        method: "GET",
        path: "/api/v1/templates/:id",
        summary: "Get template details including fields and versions",
        auth: "Bearer",
      },
      {
        method: "PATCH",
        path: "/api/v1/templates/:id",
        summary: "Update template name, description, or tags",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/templates/:id/fields",
        summary: "Add a field to the template",
        auth: "Bearer",
        description:
          "Field types: SIGNATURE, TEXT, DATE_SIGNED, CHECKBOX, INITIAL, FULL_NAME, EMAIL, COMPANY, TITLE. Position uses % coordinates (x, y, width, height).",
      },
      {
        method: "POST",
        path: "/api/v1/templates/:id/publish",
        summary: "Publish template (creates a version snapshot)",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/templates/:id/archive",
        summary: "Archive a published template",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/templates/:id/clone",
        summary: "Clone a template with its fields",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "Envelopes",
    icon: <Mail className="h-5 w-5" />,
    description:
      "Create, send, and manage document signing envelopes. An envelope is a specific sending instance from a template.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/envelopes",
        summary: "Create a new envelope from a template",
        auth: "Bearer",
        description:
          "Provide templateId, subject, message, and optional expiresAt.",
      },
      {
        method: "GET",
        path: "/api/v1/envelopes",
        summary: "List envelopes with pagination/filter",
        auth: "Bearer",
        description:
          "Query params: status (DRAFT/SENT/COMPLETED/VOIDED), page, limit, sortBy, sortOrder.",
      },
      {
        method: "GET",
        path: "/api/v1/envelopes/:id",
        summary: "Get envelope details with recipients and documents",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/envelopes/:id/send",
        summary: "Send the envelope to recipients (triggers emails)",
        auth: "Bearer",
        description:
          "Envelope must be DRAFT with at least one recipient and document.",
      },
      {
        method: "POST",
        path: "/api/v1/envelopes/:id/void",
        summary: "Void a sent envelope",
        auth: "Bearer",
        description: "Provide reason. Invalidates all signing tokens.",
      },
      {
        method: "POST",
        path: "/api/v1/envelopes/:id/remind",
        summary: "Send reminder to pending recipients",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/envelopes/:id/timeline",
        summary: "Get full activity timeline for an envelope",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/envelopes/:id/download",
        summary: "Download the completed signed document (PDF)",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "Recipients",
    icon: <Users className="h-5 w-5" />,
    description:
      "Add and manage recipients on an envelope. Recipients can be signers, approvers, CC, or viewers.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/recipients/envelope/:envelopeId",
        summary: "Add a recipient to an envelope",
        auth: "Bearer",
        description:
          "Provide name, email, role (SIGNER/APPROVER/CC/VIEWER), recipientLabel, routingOrder.",
      },
      {
        method: "GET",
        path: "/api/v1/recipients/envelope/:envelopeId",
        summary: "List all recipients for an envelope",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/recipients/:id",
        summary: "Get recipient details",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "Signing Sessions",
    icon: <PenTool className="h-5 w-5" />,
    description:
      "Token-based signing endpoints used by recipients. These are public endpoints accessed via the signing token from email.",
    endpoints: [
      {
        method: "GET",
        path: "/api/v1/signing/session/:token",
        summary: "Access signing session (loads document + fields)",
        auth: "Token",
        description:
          "Returns envelope info, documents, and fields assigned to this recipient.",
      },
      {
        method: "POST",
        path: "/api/v1/signing/session/:token/complete",
        summary: "Submit field values and complete signing",
        auth: "Token",
        description:
          "Submit array of {id, value} pairs. Signatures are base64 PNG, text is plain string.",
      },
    ],
  },
  {
    title: "Embedded Signing",
    icon: <Download className="h-5 w-5" />,
    description:
      "Create embedded signing sessions for iframe integration. Allows in-app signing without redirects.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/embed/sessions",
        summary: "Create an embedded signing session",
        auth: "Bearer",
        description:
          "Provide envelopeId and recipientId. Returns session URL and token for iframe embedding.",
      },
      {
        method: "GET",
        path: "/api/v1/embed/sessions/:token",
        summary: "Get embedded session details",
        auth: "Token",
      },
      {
        method: "POST",
        path: "/api/v1/embed/sessions/:token/events",
        summary: "Post event from embedded session",
        auth: "Token",
      },
    ],
  },
  {
    title: "Webhooks",
    icon: <Webhook className="h-5 w-5" />,
    description:
      "Manage webhook subscriptions for real-time event notifications. See the Webhook Documentation page for detailed integration guidance.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/webhooks",
        summary: "Create a webhook subscription",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/webhooks",
        summary: "List webhook subscriptions",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/webhooks/:id",
        summary: "Get webhook details with recent deliveries",
        auth: "Bearer",
      },
      {
        method: "PATCH",
        path: "/api/v1/webhooks/:id",
        summary: "Update webhook URL, events, or active status",
        auth: "Bearer",
      },
      {
        method: "DELETE",
        path: "/api/v1/webhooks/:id",
        summary: "Delete a webhook subscription",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/webhooks/:id/test",
        summary: "Send a test ping to webhook endpoint",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "API Keys",
    icon: <Key className="h-5 w-5" />,
    description:
      "Manage API keys for service-to-service authentication. API keys are sent via the X-API-Key header.",
    endpoints: [
      {
        method: "POST",
        path: "/api/v1/api-keys",
        summary: "Create a new API key (raw key returned ONLY once)",
        auth: "Bearer",
        description:
          "Provide name, optional expiresAt, mode (LIVE/SANDBOX). The raw key is shown only in the response.",
      },
      {
        method: "GET",
        path: "/api/v1/api-keys",
        summary: "List all API keys (masked, showing keyPrefix only)",
        auth: "Bearer",
      },
      {
        method: "DELETE",
        path: "/api/v1/api-keys/:id",
        summary: "Revoke an API key (immediately invalidated)",
        auth: "Bearer",
      },
      {
        method: "POST",
        path: "/api/v1/api-keys/:id/rotate",
        summary: "Rotate an API key (revoke old + create new)",
        auth: "Bearer",
      },
    ],
  },
  {
    title: "Reports",
    icon: <BookOpen className="h-5 w-5" />,
    description: "Access analytics and usage reports for your tenant.",
    endpoints: [
      {
        method: "GET",
        path: "/api/v1/reports/envelope-stats",
        summary: "Get envelope count breakdown by status",
        auth: "Bearer",
      },
      {
        method: "GET",
        path: "/api/v1/reports/signing-activity",
        summary: "Get daily signing activity for the last N days",
        auth: "Bearer",
        description: "Query param: days (default 30).",
      },
      {
        method: "GET",
        path: "/api/v1/reports/template-usage",
        summary: "Get template usage metrics (envelope count per template)",
        auth: "Bearer",
      },
    ],
  },
];

function CollapsibleSection({ section }: { section: ApiSection }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between p-5 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="text-purple-400">{section.icon}</span>
          <div>
            <h3 className="text-base font-semibold text-white">
              {section.title}
            </h3>
            <p className="mt-0.5 text-sm text-purple-300/60">
              {section.description}
            </p>
          </div>
        </div>
        <span className="text-purple-300/40">
          {open ? (
            <ChevronDown className="h-5 w-5" />
          ) : (
            <ChevronRight className="h-5 w-5" />
          )}
        </span>
      </button>
      {open && (
        <div className="border-t border-purple-500/10 px-5 pb-5">
          <div className="divide-y divide-purple-500/5">
            {section.endpoints.map((ep, i) => (
              <div key={i} className="py-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 shrink-0 rounded px-2 py-0.5 font-mono text-xs font-semibold ${METHOD_COLORS[ep.method]}`}
                  >
                    {ep.method}
                  </span>
                  <div className="min-w-0 flex-1">
                    <code className="break-all text-sm text-white">
                      {ep.path}
                    </code>
                    <p className="mt-1 text-sm text-purple-300/70">
                      {ep.summary}
                    </p>
                    {ep.description && (
                      <p className="mt-1 text-xs text-purple-300/50">
                        {ep.description}
                      </p>
                    )}
                  </div>
                  <Badge variant="default" className="shrink-0 text-xs">
                    {ep.auth}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <BookOpen className="h-7 w-7 text-purple-400" />
          <h1 className="text-2xl font-bold text-white">API Reference</h1>
        </div>
        <p className="mt-2 text-purple-300/70">
          Complete reference for all tenant-accessible AuthentiSign APIs. Use
          these endpoints to integrate document signing into your application.
        </p>
      </div>

      {/* Quick Start */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-white">Quick Start</h2>
          <div className="space-y-3 text-sm text-purple-300/70">
            <div>
              <h4 className="mb-1 font-medium text-purple-200">Base URL</h4>
              <code className="rounded bg-purple-500/10 px-3 py-1.5 text-sm text-white">
                https://authentisign.uvation.com/api/v1
              </code>
            </div>
            <div>
              <h4 className="mb-1 font-medium text-purple-200">
                Authentication
              </h4>
              <p>
                All authenticated endpoints require either a JWT Bearer token or
                an API Key. Include one of these headers with every request:
              </p>
              <pre className="mt-2 rounded bg-black/40 p-3 font-mono text-xs text-green-300">
                {`// JWT Bearer Token (from /auth/login)
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...

// API Key (from API Keys section)
X-API-Key: ask_a1b2c3d4e5f6...`}
              </pre>
            </div>
            <div>
              <h4 className="mb-1 font-medium text-purple-200">
                Common Response Format
              </h4>
              <p>
                List endpoints return paginated results. Errors include a
                correlationId for debugging:
              </p>
              <pre className="mt-2 rounded bg-black/40 p-3 font-mono text-xs text-green-300">
                {`// Paginated list response
{ "data": [...], "meta": { "total": 42, "page": 1, "limit": 20, "totalPages": 3 } }

// Error response
{ "statusCode": 400, "message": "...", "error": "Bad Request", "correlationId": "..." }`}
              </pre>
            </div>
          </div>
        </div>
      </Card>

      {/* Typical Integration Sequence */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-white">
            Typical Integration Sequence
          </h2>
          <div className="rounded border border-purple-500/10 bg-purple-500/5 p-4 font-mono text-xs text-purple-300/80 space-y-1">
            <p>1. POST /auth/login → get accessToken</p>
            <p>2. POST /document-assets/upload → documentAssetId</p>
            <p>3. POST /templates → templateId</p>
            <p>4. POST /templates/:id/fields (repeat per field)</p>
            <p>5. POST /templates/:id/publish</p>
            <p>6. POST /envelopes → envelopeId</p>
            <p>7. POST /recipients/envelope/:id (repeat per recipient)</p>
            <p>8. POST /envelopes/:id/send</p>
            <p className="text-purple-300/50">
              {" "}
              ↳ Recipients receive email with signing link
            </p>
            <p className="text-purple-300/50">
              {" "}
              ↳ Webhook: envelope.sent fires
            </p>
            <p>9. GET /signing/session/:token (recipient views)</p>
            <p>10. POST /signing/session/:token/complete (recipient signs)</p>
            <p className="text-purple-300/50">
              {" "}
              ↳ Webhook: recipient.completed / envelope.completed fires
            </p>
            <p>11. GET /envelopes/:id/download (retrieve signed PDF)</p>
          </div>
        </div>
      </Card>

      {/* API Sections */}
      <div className="space-y-3">
        {API_SECTIONS.map((section) => (
          <CollapsibleSection key={section.title} section={section} />
        ))}
      </div>

      {/* Rate Limiting & HTTP Codes */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-white">
            HTTP Status Codes
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 text-sm">
            {[
              { code: "200", text: "OK — Request succeeded" },
              { code: "201", text: "Created — Resource created" },
              { code: "400", text: "Bad Request — Validation error" },
              { code: "401", text: "Unauthorized — Auth required or invalid" },
              { code: "403", text: "Forbidden — Insufficient permissions" },
              { code: "404", text: "Not Found — Resource not found" },
              { code: "409", text: "Conflict — Duplicate resource" },
              { code: "422", text: "Unprocessable — Business logic error" },
              { code: "429", text: "Too Many Requests — Rate limited" },
              { code: "500", text: "Internal Error — Server error" },
            ].map(({ code, text }) => (
              <div
                key={code}
                className="flex items-center gap-2 text-purple-300/70"
              >
                <span className="w-10 shrink-0 font-mono font-semibold text-purple-200">
                  {code}
                </span>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Resources */}
      <Card>
        <div className="space-y-3 p-6">
          <h2 className="text-lg font-semibold text-white">
            Additional Resources
          </h2>
          <ul className="space-y-2 text-sm text-purple-300/70">
            <li>
              <strong className="text-purple-200">
                Interactive API Docs (Swagger)
              </strong>{" "}
              — Available at{" "}
              <code className="text-purple-200">
                https://authentisign.uvation.com/docs
              </code>{" "}
              when the platform is running. Try endpoints directly from the
              browser.
            </li>
            <li>
              <strong className="text-purple-200">Webhook Documentation</strong>{" "}
              — See the Webhook Docs page for event payloads, HMAC verification,
              and retry policy.
            </li>
            <li>
              <strong className="text-purple-200">Sandbox</strong> — Use the
              Sandbox section to create test API keys and envelopes without
              affecting production data.
            </li>
          </ul>
        </div>
      </Card>
    </div>
  );
}
