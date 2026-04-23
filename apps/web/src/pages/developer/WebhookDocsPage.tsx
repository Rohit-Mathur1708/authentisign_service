import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Webhook,
  ShieldCheck,
  RotateCcw,
  Code2,
  Bell,
  ArrowRight,
} from "lucide-react";

const WEBHOOK_EVENTS = [
  {
    event: "envelope.sent",
    description: "An envelope has been sent to its recipients.",
  },
  {
    event: "envelope.viewed",
    description: "A recipient has opened an envelope for viewing.",
  },
  {
    event: "envelope.completed",
    description: "All required recipients have completed signing.",
  },
  {
    event: "envelope.declined",
    description: "A recipient has declined to sign an envelope.",
  },
  {
    event: "envelope.voided",
    description: "An envelope has been voided by the sender.",
  },
  {
    event: "envelope.expired",
    description: "An envelope has passed its expiration date.",
  },
  {
    event: "recipient.completed",
    description: "An individual recipient has completed their signing action.",
  },
  {
    event: "recipient.declined",
    description: "An individual recipient has declined to sign.",
  },
];

const RETRY_SCHEDULE = [
  { attempt: 1, delay: "1 minute" },
  { attempt: 2, delay: "5 minutes" },
  { attempt: 3, delay: "15 minutes" },
  { attempt: 4, delay: "1 hour" },
  { attempt: 5, delay: "4 hours" },
];

export default function WebhookDocsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <Webhook className="h-7 w-7 text-purple-400" />
          <h1 className="text-2xl font-bold text-white">
            Webhook Documentation
          </h1>
        </div>
        <p className="mt-2 text-purple-300/70">
          Receive real-time notifications when events occur in your AuthentiSign
          account. Webhooks allow your application to react to envelope and
          recipient lifecycle events without polling.
        </p>
      </div>

      {/* Overview */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Bell className="h-5 w-5 text-purple-400" /> How Webhooks Work
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded border border-purple-500/20 bg-purple-500/5 p-4">
              <div className="mb-2 text-sm font-medium text-purple-200">
                1. Subscribe
              </div>
              <p className="text-xs text-purple-300/70">
                Create a webhook subscription in the Webhooks section. Provide
                your endpoint URL and select which events you want to receive.
              </p>
            </div>
            <div className="rounded border border-purple-500/20 bg-purple-500/5 p-4">
              <div className="mb-2 text-sm font-medium text-purple-200">
                2. Receive Events
              </div>
              <p className="text-xs text-purple-300/70">
                When a subscribed event occurs, AuthentiSign sends an HTTP POST
                request to your endpoint with a JSON payload containing the
                event data.
              </p>
            </div>
            <div className="rounded border border-purple-500/20 bg-purple-500/5 p-4">
              <div className="mb-2 text-sm font-medium text-purple-200">
                3. Verify & Process
              </div>
              <p className="text-xs text-purple-300/70">
                Verify the HMAC signature, then process the event. Respond with
                a 2xx status code to acknowledge delivery.
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Events Reference */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-white">Available Events</h2>
          <div className="divide-y divide-purple-500/10">
            {WEBHOOK_EVENTS.map((e) => (
              <div key={e.event} className="flex items-start gap-4 py-3">
                <Badge
                  variant="default"
                  className="mt-0.5 shrink-0 font-mono text-xs"
                >
                  {e.event}
                </Badge>
                <span className="text-sm text-purple-300/70">
                  {e.description}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Payload Structure */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Code2 className="h-5 w-5 text-purple-400" /> Payload Structure
          </h2>
          <p className="text-sm text-purple-300/70">
            Every webhook delivery is an HTTP POST with a JSON body. The payload
            structure is:
          </p>
          <pre className="overflow-x-auto rounded bg-black/40 p-4 text-sm text-green-300 font-mono">
            {`POST https://your-server.com/webhook
Content-Type: application/json
X-Webhook-Signature: t=1712402100,v1=5a4b3c...
X-Webhook-Id: delivery-uuid
X-Webhook-Attempt: 1

{
  "event": "envelope.completed",
  "timestamp": "2026-04-06T10:45:00.000Z",
  "data": {
    "envelopeId": "cc0e8400-...",
    "subject": "Employment Contract - John Smith",
    "status": "COMPLETED",
    "completedAt": "2026-04-06T10:45:00.000Z",
    "recipientCount": 2
  }
}`}
          </pre>
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-purple-200">Headers</h4>
            <div className="text-sm text-purple-300/70 space-y-1">
              <p>
                <code className="text-purple-200">X-Webhook-Signature</code> —
                HMAC-SHA256 signature for payload verification (see below).
              </p>
              <p>
                <code className="text-purple-200">X-Webhook-Id</code> — Unique
                delivery ID for idempotency tracking.
              </p>
              <p>
                <code className="text-purple-200">X-Webhook-Attempt</code> —
                Current delivery attempt number (1–5).
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Signature Verification */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <ShieldCheck className="h-5 w-5 text-purple-400" /> Signature
            Verification
          </h2>
          <p className="text-sm text-purple-300/70">
            Every webhook delivery includes an{" "}
            <code className="text-purple-200">X-Webhook-Signature</code> header.
            You should always verify this signature to ensure the payload was
            sent by AuthentiSign and has not been tampered with.
          </p>
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-purple-200">
              Verification Steps
            </h4>
            <ol className="space-y-2 text-sm text-purple-300/70 list-decimal list-inside">
              <li>
                Parse the header: extract{" "}
                <code className="text-purple-200">t</code> (timestamp) and{" "}
                <code className="text-purple-200">v1</code> (signature).
              </li>
              <li>
                Construct the signed payload:{" "}
                <code className="text-purple-200">
                  {"{timestamp}.{raw_body}"}
                </code>
              </li>
              <li>
                Compute HMAC-SHA256 of the signed payload using your webhook
                secret.
              </li>
              <li>
                Compare the computed signature with the{" "}
                <code className="text-purple-200">v1</code> value.
              </li>
              <li>
                Optionally check that the timestamp is within an acceptable
                window (e.g., 5 minutes) to prevent replay attacks.
              </li>
            </ol>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-medium text-purple-200">
              Node.js Example
            </h4>
            <pre className="overflow-x-auto rounded bg-black/40 p-4 text-sm text-green-300 font-mono">
              {`const crypto = require('crypto');

function verifyWebhook(rawBody, signatureHeader, secret) {
  const parts = {};
  signatureHeader.split(',').forEach(pair => {
    const [key, value] = pair.split('=');
    parts[key] = value;
  });

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(parts.t + '.' + rawBody)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(expectedSig, 'hex'),
    Buffer.from(parts.v1, 'hex')
  );
}`}
            </pre>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-medium text-purple-200">
              Python Example
            </h4>
            <pre className="overflow-x-auto rounded bg-black/40 p-4 text-sm text-green-300 font-mono">
              {`import hmac, hashlib

def verify_webhook(raw_body, signature_header, secret):
    parts = dict(p.split('=', 1) for p in signature_header.split(','))
    expected = hmac.new(
        secret.encode(), f"{parts['t']}.{raw_body}".encode(),
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, parts['v1'])`}
            </pre>
          </div>
        </div>
      </Card>

      {/* Retry Policy */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <RotateCcw className="h-5 w-5 text-purple-400" /> Retry Policy
          </h2>
          <p className="text-sm text-purple-300/70">
            If your endpoint returns a non-2xx status code (or is unreachable),
            AuthentiSign will retry delivery with exponential backoff:
          </p>
          <div className="rounded border border-purple-500/10 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-purple-500/10 bg-purple-500/5">
                  <th className="px-4 py-2 text-left font-medium text-purple-200">
                    Attempt
                  </th>
                  <th className="px-4 py-2 text-left font-medium text-purple-200">
                    Retry After
                  </th>
                </tr>
              </thead>
              <tbody>
                {RETRY_SCHEDULE.map((r) => (
                  <tr key={r.attempt} className="border-b border-purple-500/5">
                    <td className="px-4 py-2 text-purple-300/70">
                      Attempt {r.attempt}
                    </td>
                    <td className="px-4 py-2 text-purple-300/70">{r.delay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-purple-300/70">
            After 5 failed attempts, the delivery is marked as permanently
            failed. You can manually retry any failed delivery from the webhook
            detail panel.
          </p>
        </div>
      </Card>

      {/* Integration Flow */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <ArrowRight className="h-5 w-5 text-purple-400" /> Integration
            Example
          </h2>
          <p className="text-sm text-purple-300/70">
            A typical integration flow using the AuthentiSign platform at{" "}
            <code className="text-purple-200">
              https://authentisign.uvation.com
            </code>
            :
          </p>
          <ol className="space-y-3 text-sm text-purple-300/70 list-decimal list-inside">
            <li>
              <strong className="text-purple-200">Create a webhook</strong> — Go
              to Webhooks in your dashboard or call{" "}
              <code className="text-purple-200">POST /api/v1/webhooks</code>{" "}
              with your server URL and desired events.
            </li>
            <li>
              <strong className="text-purple-200">
                Store the signing secret
              </strong>{" "}
              — Save the webhook secret securely in your environment variables
              for signature verification.
            </li>
            <li>
              <strong className="text-purple-200">
                Implement your endpoint
              </strong>{" "}
              — Create an HTTP POST handler that verifies the HMAC signature and
              processes the event.
            </li>
            <li>
              <strong className="text-purple-200">Test the connection</strong> —
              Use the "Send Test" button in the webhook detail panel to verify
              your endpoint is reachable.
            </li>
            <li>
              <strong className="text-purple-200">Go live</strong> — Send real
              envelopes and observe deliveries in the webhook detail panel.
            </li>
          </ol>
          <div className="mt-4 rounded border border-purple-500/20 bg-purple-900/20 p-4">
            <p className="text-xs font-medium text-purple-200 mb-2">
              Quick API Reference
            </p>
            <div className="space-y-1 font-mono text-xs text-purple-300/60">
              <p>POST /api/v1/webhooks — Create subscription</p>
              <p>GET /api/v1/webhooks — List subscriptions</p>
              <p>GET /api/v1/webhooks/:id — Get details + recent deliveries</p>
              <p>PATCH /api/v1/webhooks/:id — Update subscription</p>
              <p>DELETE /api/v1/webhooks/:id — Delete subscription</p>
              <p>POST /api/v1/webhooks/:id/test — Send test ping</p>
              <p>
                POST /api/v1/webhooks/:id/deliveries/:did/retry — Retry failed
                delivery
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Best Practices */}
      <Card>
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-white">Best Practices</h2>
          <ul className="space-y-2 text-sm text-purple-300/70 list-disc list-inside">
            <li>
              <strong className="text-purple-200">
                Always verify signatures
              </strong>{" "}
              — Never trust webhook payloads without HMAC verification.
            </li>
            <li>
              <strong className="text-purple-200">Respond quickly</strong> —
              Return a 2xx response within 10 seconds. Process heavy logic
              asynchronously.
            </li>
            <li>
              <strong className="text-purple-200">Handle duplicates</strong> —
              Use the <code className="text-purple-200">X-Webhook-Id</code>{" "}
              header for idempotency. The same delivery may be retried.
            </li>
            <li>
              <strong className="text-purple-200">Use HTTPS</strong> — Always
              use HTTPS endpoints in production to protect webhook payloads in
              transit.
            </li>
            <li>
              <strong className="text-purple-200">Monitor deliveries</strong> —
              Check the webhook detail panel to view delivery history and
              identify failures.
            </li>
            <li>
              <strong className="text-purple-200">Keep secrets secure</strong> —
              Store your webhook signing secret in environment variables, never
              in client-side code.
            </li>
          </ul>
        </div>
      </Card>
    </div>
  );
}
