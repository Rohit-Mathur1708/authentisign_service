import { useSearchParams } from 'react-router-dom';

/**
 * Demo Completed Page — shown after successful embedded signing.
 */
export default function DemoCompletedPage() {
  const [searchParams] = useSearchParams();
  const envelope = searchParams.get('envelope') || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50">
      <header className="border-b bg-[#0f0e22]/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              T
            </div>
            <span className="text-lg font-semibold text-white">TenantApp Demo</span>
          </div>
          <a href="/demo" className="text-sm text-indigo-400 hover:text-indigo-800">
            ← Back to Demo
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
          <svg
            className="h-8 w-8 text-emerald-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>

        <h1 className="mt-6 text-3xl font-bold text-white">Signing Complete!</h1>
        <p className="mt-3 text-purple-300/40">
          The document has been signed successfully. In a real integration, you would
          receive a webhook notification and redirect the user to their next step.
        </p>

        {envelope && (
          <p className="mt-2 text-sm text-purple-300/40">
            Envelope: <code className="rounded bg-purple-500/10 px-1.5 py-0.5 text-xs">{envelope}</code>
          </p>
        )}

        <div className="mt-8 space-y-3">
          <a
            href="/demo"
            className="inline-block rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            Back to Demo Home
          </a>
        </div>

        {/* What happens next */}
        <div className="mt-16 rounded-xl border bg-[#0f0e22] p-6 text-left shadow-sm">
          <h3 className="text-sm font-semibold text-white">What Happens Next in Production</h3>
          <ul className="mt-3 space-y-2 text-sm text-purple-300/40">
            <li className="flex gap-2">
              <span className="text-green-500">✓</span>
              Authentisign triggers the <code className="text-xs">envelope.completed</code> webhook to your server
            </li>
            <li className="flex gap-2">
              <span className="text-green-500">✓</span>
              All recipients receive a confirmation email with the completed document
            </li>
            <li className="flex gap-2">
              <span className="text-green-500">✓</span>
              The signed PDF with embedded signature artifacts is stored securely
            </li>
            <li className="flex gap-2">
              <span className="text-green-500">✓</span>
              Audit events are recorded for compliance and legal proof
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
