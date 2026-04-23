import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Code2,
  Copy,
  Check,
  Monitor,
  Smartphone,
  Shield,
  Zap,
  BookOpen,
  ExternalLink,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

function CopyBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative">
      <pre className="overflow-x-auto rounded-lg border border-purple-500/10 bg-[#0b0a1a] p-4 text-sm leading-relaxed text-purple-200/80">
        <code>{code}</code>
      </pre>
      <button
        onClick={handleCopy}
        className="absolute right-2 top-2 rounded-md border border-purple-500/20 bg-[#13112a] p-1.5 text-purple-300/50 opacity-0 transition-all hover:bg-purple-500/10 hover:text-purple-300 group-hover:opacity-100"
        title="Copy to clipboard"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-green-400" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-purple-500/10 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-5 py-3 text-left text-sm font-medium text-purple-200/80 hover:bg-purple-500/5"
      >
        {open ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
        {title}
      </button>
      {open && <div className="px-5 pb-4">{children}</div>}
    </div>
  );
}

export default function EmbedSdkDocsPage() {
  const backendUrl = window.location.origin;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      {/* Hero */}
      <div className="rounded-xl border border-purple-500/10 bg-gradient-to-br from-[#1a1840] to-[#13112a] p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-purple-500/10 p-2">
            <Code2 className="h-6 w-6 text-purple-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Embed SDK</h1>
            <p className="mt-1 text-sm text-purple-300/50">
              Add secure document signing to your application with a few lines
              of code
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Badge variant="info" className="gap-1.5">
            <Shield className="h-3 w-3" /> Secure iframe isolation
          </Badge>
          <Badge variant="info" className="gap-1.5">
            <Monitor className="h-3 w-3" /> Responsive modal &amp; inline modes
          </Badge>
          <Badge variant="info" className="gap-1.5">
            <Smartphone className="h-3 w-3" /> Mobile-friendly
          </Badge>
          <Badge variant="info" className="gap-1.5">
            <Zap className="h-3 w-3" /> Zero dependencies
          </Badge>
        </div>
      </div>

      {/* Quick Start */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Zap className="h-4 w-4 text-yellow-400" />
            Quick Start
          </h2>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-sm text-purple-300/60">
            The fastest way to add signing to your app. Two steps: include the
            SDK, then call{" "}
            <code className="rounded bg-purple-500/10 px-1.5 py-0.5 text-purple-300">
              AuthentiSign.open()
            </code>
            .
          </p>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-purple-300/40">
              Step 1 — Include the SDK
            </p>
            <CopyBlock
              code={`<script src="${backendUrl}/api/v1/embed/sdk.js"></script>`}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-purple-300/40">
              Step 2 — Open the signing popup
            </p>
            <CopyBlock

              code={`// Your backend creates the embed session and returns the token
// POST ${backendUrl}/api/v1/embed/sessions
// Body: { "envelopeId": "...", "recipientId": "..." }
// Returns: { "token": "emb_abc123...", "url": "...", ... }

const signer = AuthentiSign.open({
  serverUrl: '${backendUrl}',
  token: embedToken,  // from your backend

  onReady() {
    console.log('Signing UI loaded');
  },
  onCompleted(data) {
    console.log('Document signed!', data);
    // Update your UI, redirect, etc.
  },
  onDeclined(data) {
    console.log('Signer declined', data);
  },
  onError(err) {
    console.error('Signing error', err);
  },
  onClose() {
    console.log('Popup closed');
  }
});

// Programmatically close if needed:
// signer.close();`}
            />
          </div>
        </div>
      </Card>

      {/* Integration Flow */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <BookOpen className="h-4 w-4 text-blue-400" />
            Integration Flow
          </h2>
        </div>
        <div className="p-5">
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-sm font-bold text-purple-400">
                1
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Create an Envelope
                </h3>
                <p className="mt-1 text-xs text-purple-300/50">
                  Use the API to create an envelope with documents and
                  recipients.
                </p>
                <CopyBlock
                  code={`POST /api/v1/envelopes
{
  "subject": "Contract Agreement",
  "message": "Please sign this document",
  "documents": [...],
  "recipients": [
    { "name": "John Doe", "email": "john@example.com", "role": "SIGNER" }
  ]
}

// Then send the envelope:
POST /api/v1/envelopes/:id/send`}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-sm font-bold text-purple-400">
                2
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Create an Embed Session
                </h3>
                <p className="mt-1 text-xs text-purple-300/50">
                  Call the embed API from your <strong>backend</strong> (never
                  expose your API key to the browser).
                </p>
                <CopyBlock
                  code={`POST /api/v1/embed/sessions
Authorization: Bearer <your-jwt-token>
Content-Type: application/json

{
  "envelopeId": "uuid-of-the-envelope",
  "recipientId": "uuid-of-the-recipient"
}

// Response:
{
  "token": "emb_a1b2c3d4...",
  "url": "${backendUrl}/embed/sign/emb_a1b2c3d4...",
  "expiresAt": "2026-04-06T11:15:00.000Z",
  "envelopeId": "...",
  "recipientId": "...",
  "recipientName": "John Doe",
  "recipientEmail": "john@example.com"
}`}
                />
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-sm font-bold text-purple-400">
                3
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Open the Signing Popup
                </h3>
                <p className="mt-1 text-xs text-purple-300/50">
                  Pass the token to your frontend and use the SDK to open the
                  signing modal.
                </p>
                <CopyBlock

                  code={`const signer = AuthentiSign.open({
  serverUrl: '${backendUrl}',
  token: 'emb_a1b2c3d4...',
  onCompleted(data) {
    alert('Document signed successfully!');
    window.location.href = '/thank-you';
  }
});`}
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* API Reference */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Code2 className="h-4 w-4 text-green-400" />
            SDK API Reference
          </h2>
        </div>
        <div>
          <CollapsibleSection title="AuthentiSign.open(options)" defaultOpen>
            <p className="mb-3 text-xs text-purple-300/50">
              Opens the signing experience in a secure full-screen modal popup
              with an embedded iframe.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-purple-500/10 text-left text-purple-300/40">
                    <th className="pb-2 pr-4 font-medium">Option</th>
                    <th className="pb-2 pr-4 font-medium">Type</th>
                    <th className="pb-2 pr-4 font-medium">Required</th>
                    <th className="pb-2 font-medium">Description</th>
                  </tr>
                </thead>
                <tbody className="text-purple-200/70">
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      serverUrl
                    </td>
                    <td className="py-2 pr-4">string</td>
                    <td className="py-2 pr-4">Yes</td>
                    <td className="py-2">
                      Base URL of the AuthentiSign server
                    </td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      token
                    </td>
                    <td className="py-2 pr-4">string</td>
                    <td className="py-2 pr-4">Yes*</td>
                    <td className="py-2">
                      Embed session token (from your backend)
                    </td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onReady
                    </td>
                    <td className="py-2 pr-4">() =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">
                      Called when the signing UI has loaded
                    </td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onCompleted
                    </td>
                    <td className="py-2 pr-4">(data) =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">Called when signing is completed</td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onDeclined
                    </td>
                    <td className="py-2 pr-4">(data) =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">Called when signer declines</td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onError
                    </td>
                    <td className="py-2 pr-4">(err) =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">
                      Called on errors (expired session, load failure, etc.)
                    </td>
                  </tr>
                  <tr className="border-b border-purple-500/5">
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onClose
                    </td>
                    <td className="py-2 pr-4">() =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">
                      Called when the popup is closed (by user or
                      programmatically)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-purple-300">
                      onFieldChanged
                    </td>
                    <td className="py-2 pr-4">(data) =&gt; void</td>
                    <td className="py-2 pr-4">No</td>
                    <td className="py-2">
                      Called when a signer fills or changes a field
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-purple-300/40">
              Returns a{" "}
              <code className="rounded bg-purple-500/10 px-1 text-purple-300">
                session
              </code>{" "}
              object with a{" "}
              <code className="rounded bg-purple-500/10 px-1 text-purple-300">
                .close()
              </code>{" "}
              method.
            </p>
          </CollapsibleSection>

          <CollapsibleSection title="AuthentiSign.mount(container, options)">
            <p className="mb-3 text-xs text-purple-300/50">
              Renders the signing experience inline inside a container element
              (no modal overlay). Useful for single-page apps or custom layouts.
            </p>
            <CopyBlock

              code={`// Mount inline in a div
AuthentiSign.mount('signing-container', {
  serverUrl: '${backendUrl}',
  token: 'emb_abc123...',
  onCompleted(data) {
    console.log('Signed!', data);
  }
});

// Or pass a DOM element directly:
const el = document.getElementById('my-div');
AuthentiSign.mount(el, { ... });`}
            />
          </CollapsibleSection>

          <CollapsibleSection title="session.close()">
            <p className="text-xs text-purple-300/50">
              Programmatically close the signing popup and clean up resources.
              Triggers the{" "}
              <code className="rounded bg-purple-500/10 px-1 text-purple-300">
                onClose
              </code>{" "}
              callback.
            </p>
          </CollapsibleSection>
        </div>
      </Card>

      {/* Events Reference */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <ExternalLink className="h-4 w-4 text-amber-400" />
            Lifecycle Events
          </h2>
        </div>
        <div className="p-5">
          <p className="mb-4 text-xs text-purple-300/50">
            The SDK relays these events from the signing iframe via postMessage.
            All events are origin-validated for security.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-purple-500/10 text-left text-purple-300/40">
                  <th className="pb-2 pr-4 font-medium">Event</th>
                  <th className="pb-2 pr-4 font-medium">Callback</th>
                  <th className="pb-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="text-purple-200/70">
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:ready
                  </td>
                  <td className="py-2 pr-4">onReady</td>
                  <td className="py-2">
                    Signing UI has loaded and is interactive
                  </td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:sessionLoaded
                  </td>
                  <td className="py-2 pr-4">onReady</td>
                  <td className="py-2">
                    Session data has been loaded (includes envelope/field info)
                  </td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:fieldChanged
                  </td>
                  <td className="py-2 pr-4">onFieldChanged</td>
                  <td className="py-2">
                    A field value was updated by the signer
                  </td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:completionStarted
                  </td>
                  <td className="py-2 pr-4">onCompletionStarted</td>
                  <td className="py-2">Signer clicked "Complete Signing"</td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:completed
                  </td>
                  <td className="py-2 pr-4">onCompleted</td>
                  <td className="py-2">
                    Signing has been successfully completed
                  </td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:declined
                  </td>
                  <td className="py-2 pr-4">onDeclined</td>
                  <td className="py-2">Signer declined the document</td>
                </tr>
                <tr className="border-b border-purple-500/5">
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:error
                  </td>
                  <td className="py-2 pr-4">onError</td>
                  <td className="py-2">An error occurred during signing</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-mono text-green-300/80">
                    signdoc:sessionExpired
                  </td>
                  <td className="py-2 pr-4">onError</td>
                  <td className="py-2">
                    The embed session token has expired (15-min TTL)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* Security */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Shield className="h-4 w-4 text-red-400" />
            Security Model
          </h2>
        </div>
        <div className="space-y-3 p-5 text-xs text-purple-300/60">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded bg-green-500/10 p-1">
              <Check className="h-3 w-3 text-green-400" />
            </div>
            <div>
              <strong className="text-purple-200/80">
                Iframe sandbox isolation
              </strong>{" "}
              — The signing iframe runs with strict sandbox attributes
              preventing navigation, top-level access, and script injection.
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded bg-green-500/10 p-1">
              <Check className="h-3 w-3 text-green-400" />
            </div>
            <div>
              <strong className="text-purple-200/80">
                Origin-validated postMessage
              </strong>{" "}
              — All messages between the SDK and iframe are validated against
              the expected origin. Messages from unknown origins are silently
              dropped.
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded bg-green-500/10 p-1">
              <Check className="h-3 w-3 text-green-400" />
            </div>
            <div>
              <strong className="text-purple-200/80">Short-lived tokens</strong>{" "}
              — Embed session tokens expire after 15 minutes. They cannot be
              reused after signing is complete.
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded bg-green-500/10 p-1">
              <Check className="h-3 w-3 text-green-400" />
            </div>
            <div>
              <strong className="text-purple-200/80">
                CSP frame-ancestors
              </strong>{" "}
              — The signing page sets Content-Security-Policy{" "}
              <code className="text-purple-300">frame-ancestors</code> headers
              to restrict which domains can embed it.
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded bg-green-500/10 p-1">
              <Check className="h-3 w-3 text-green-400" />
            </div>
            <div>
              <strong className="text-purple-200/80">
                Server-side session creation
              </strong>{" "}
              — Embed tokens should always be created from your backend using
              authenticated API calls. Never expose your API key or JWT in
              client-side code.
            </div>
          </div>
        </div>
      </Card>

      {/* Full Example */}
      <Card className="overflow-hidden">
        <div className="border-b border-purple-500/10 bg-[#0f0e22] px-5 py-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Monitor className="h-4 w-4 text-cyan-400" />
            Full HTML Example
          </h2>
        </div>
        <div className="p-5">
          <CopyBlock

            code={`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Sign Document</title>
  <script src="${backendUrl}/api/v1/embed/sdk.js"><\/script>
</head>
<body>
  <button id="sign-btn">Sign Document</button>

  <script>
    document.getElementById('sign-btn').addEventListener('click', async () => {
      // 1. Call YOUR backend to create an embed session
      const res = await fetch('/api/create-signing-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          envelopeId: 'your-envelope-id',
          recipientId: 'your-recipient-id'
        })
      });
      const { token } = await res.json();

      // 2. Open the AuthentiSign signing popup
      AuthentiSign.open({
        serverUrl: '${backendUrl}',
        token: token,
        onCompleted(data) {
          alert('Document signed successfully!');
          location.reload();
        },
        onDeclined() {
          alert('Signing was declined.');
        },
        onError(err) {
          console.error('Signing error:', err);
          alert('An error occurred: ' + (err.message || 'Unknown error'));
        }
      });
    });
  <\/script>
</body>
</html>`}
          />
        </div>
      </Card>
    </div>
  );
}
