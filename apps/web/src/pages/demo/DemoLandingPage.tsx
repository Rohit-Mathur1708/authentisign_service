import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, embedApi } from '@/lib/api';

/**
 * Demo Landing Page — simulates a tenant/customer website.
 * Shows how a tenant would create an embedded signing session
 * and launch the embedded signer flow.
 *
 * Since POST /embed/sessions requires authentication (JWT),
 * this page includes a lightweight auth step — simulating how
 * a real tenant's backend would authenticate before creating sessions.
 */
export default function DemoLandingPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@demo.com');
  const [password, setPassword] = useState('Admin123!');
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [envelopeId, setEnvelopeId] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Check if already authenticated
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) setAuthenticated(true);
  }, []);

  const handleAuth = async () => {
    setAuthLoading(true);
    setError('');
    try {
      const data = await authApi.login({ email, password });
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('user', JSON.stringify(data.user));
      if (data.user?.tenantId) {
        localStorage.setItem('tenantId', data.user.tenantId);
      }
      setAuthenticated(true);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Authentication failed';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateSession = async () => {
    if (!envelopeId.trim() || !recipientId.trim()) {
      setError('Envelope ID and Recipient ID are required');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const session = await embedApi.createSession({
        envelopeId: envelopeId.trim(),
        recipientId: recipientId.trim(),
      });
      // Navigate to the embed page with the token
      navigate(`/demo/sign/${session.token}`);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to create session';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Nav */}
      <header className="border-b bg-[#0f0e22]/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              T
            </div>
            <span className="text-lg font-semibold text-white">TenantApp Demo</span>
          </div>
          <nav className="flex gap-4 text-sm text-purple-300/40">
            <a href="/demo" className="font-medium text-indigo-400">Home</a>
            <a href="/demo/embed-example" className="hover:text-white">Embed Example</a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <div className="mx-auto max-w-5xl px-6 py-16">
        <div className="text-center">
          <div className="mb-4 inline-flex items-center rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-400">
            Demo Integration
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Embedded Document Signing
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-purple-300/40">
            This demo shows how a tenant website would integrate Authentisign&apos;s embedded
            signing experience. Enter envelope and recipient IDs to start a signing
            session, or view the embed code example.
          </p>
        </div>

        {/* Session creator card */}
        <div className="mx-auto mt-12 max-w-lg rounded-xl border bg-[#0f0e22] p-6 shadow-sm">
          {!authenticated ? (
            <>
              <h2 className="text-lg font-semibold text-white">Connect to Authentisign</h2>
              <p className="mt-1 text-sm text-purple-300/40">
                Authenticate as a tenant admin first. In production, your backend would
                use an API key — this demo uses email/password for simplicity.
              </p>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-purple-200">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-500/10 p-3 text-sm text-red-400">
                    {error}
                  </div>
                )}
                <button
                  onClick={handleAuth}
                  disabled={authLoading}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
                >
                  {authLoading ? 'Connecting…' : 'Connect'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Launch Signing Session</h2>
                <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400">
                  Connected
                </span>
              </div>
              <p className="mt-1 text-sm text-purple-300/40">
                Enter the envelope and recipient IDs from your Authentisign dashboard.
              </p>

          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-purple-200">Envelope ID</label>
              <input
                type="text"
                value={envelopeId}
                onChange={(e) => setEnvelopeId(e.target.value)}
                placeholder="e.g. d4a4360e-8383-43ac-830f-9c01eb9d0052"
                className="mt-1 block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-purple-200">Recipient ID</label>
              <input
                type="text"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                placeholder="e.g. abc123-def456..."
                className="mt-1 block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              onClick={handleCreateSession}
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {loading ? 'Creating Session…' : 'Start Embedded Signing'}
            </button>
          </div>
            </>
          )}
        </div>

        {/* How it works */}
        <div className="mx-auto mt-16 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-white">How It Works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-400">
                1
              </div>
              <h3 className="mt-3 font-medium text-white">Create Session</h3>
              <p className="mt-1 text-sm text-purple-300/40">
                Your backend calls <code className="rounded bg-purple-500/10 px-1 text-xs">POST /api/v1/embed/sessions</code> with the envelope and recipient IDs.
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-400">
                2
              </div>
              <h3 className="mt-3 font-medium text-white">Embed Signer</h3>
              <p className="mt-1 text-sm text-purple-300/40">
                Load the returned URL in an iframe. The signer sees the document with all
                assigned fields.
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-400">
                3
              </div>
              <h3 className="mt-3 font-medium text-white">Listen for Events</h3>
              <p className="mt-1 text-sm text-purple-300/40">
                Receive <code className="rounded bg-purple-500/10 px-1 text-xs">postMessage</code> events
                for completion, decline, or errors.
              </p>
            </div>
          </div>
        </div>

        {/* Code example preview */}
        <div className="mx-auto mt-16 max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-white">Integration Code</h2>
          <pre className="mt-6 overflow-x-auto rounded-xl bg-gray-900 p-5 text-sm leading-relaxed text-gray-100">
{`// 1. Your backend creates an embed session
const response = await fetch('/api/v1/embed/sessions', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer <your-api-token>',
    'Content-Type': 'application/json',
    'x-tenant-id': '<your-tenant-id>',
  },
  body: JSON.stringify({
    envelopeId: '<envelope-id>',
    recipientId: '<recipient-id>',
  }),
});
const { url, token, expiresAt } = await response.json();

// 2. Embed in your frontend
const iframe = document.createElement('iframe');
iframe.src = url + '?origin=' + encodeURIComponent(window.location.origin);
iframe.style.cssText = 'width:100%;height:700px;border:none;';
document.getElementById('signing-container').appendChild(iframe);

// 3. Listen for events from the iframe
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://your-authentisign-host.com') return;
  const { type, payload } = event.data;
  switch (type) {
    case 'signdoc:ready':
      console.log('Signer loaded');
      break;
    case 'signdoc:completed':
      console.log('Signing completed!', payload);
      // Redirect to success page
      break;
    case 'signdoc:declined':
      console.log('Signer declined');
      break;
    case 'signdoc:error':
      console.error('Signing error:', payload);
      break;
    case 'signdoc:sessionExpired':
      console.warn('Session expired, request a new one');
      break;
  }
});`}
          </pre>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-16 border-t bg-[#0f0e22] py-6 text-center text-sm text-purple-300/40">
        TenantApp Demo &middot; Powered by Authentisign
      </footer>
    </div>
  );
}
