import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { EmbedEvent } from "@/lib/embed-messaging";

/**
 * Demo Embed Page — shows a real iframe embedding of the Authentisign signer.
 * The token comes from either:
 *   - URL param /demo/sign/:sessionId (from DemoLandingPage flow)
 *   - manual entry on /demo/embed-example
 */
export default function DemoEmbedPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [token, setToken] = useState(sessionId || "");
  const [started, setStarted] = useState(!!sessionId);
  const [events, setEvents] = useState<
    Array<{ time: string; type: string; payload?: unknown }>
  >([]);
  const [signerStatus, setSignerStatus] = useState<string>("waiting");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const appendEvent = useCallback((type: string, payload?: unknown) => {
    setEvents((prev) => [
      { time: new Date().toLocaleTimeString(), type, payload },
      ...prev.slice(0, 49), // Keep last 50
    ]);
  }, []);

  // Listen for postMessage events from the signing iframe
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      // Only accept messages from our own origin (same-origin embed)
      if (event.origin !== window.location.origin) return;
      const data = event.data as EmbedEvent;
      if (!data?.type?.startsWith("signdoc:")) return;

      appendEvent(data.type, data.payload);

      switch (data.type) {
        case "signdoc:ready":
          setSignerStatus("ready");
          break;
        case "signdoc:sessionLoaded":
          setSignerStatus("loaded");
          break;
        case "signdoc:completionStarted":
          setSignerStatus("completing");
          break;
        case "signdoc:completed":
          setSignerStatus("completed");
          setTimeout(() => navigate("/demo/completed"), 2000);
          break;
        case "signdoc:declined":
          setSignerStatus("declined");
          break;
        case "signdoc:sessionExpired":
          setSignerStatus("expired");
          break;
        case "signdoc:error":
          setSignerStatus("error");
          break;
      }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [appendEvent, navigate]);

  const embedUrl =
    started && token
      ? `/embed/sign/${token}?origin=${encodeURIComponent(window.location.origin)}`
      : "";

  const statusColors: Record<string, string> = {
    waiting: "bg-purple-500/10 text-purple-300/50",
    ready: "bg-blue-500/15 text-blue-400",
    loaded: "bg-blue-500/15 text-blue-400",
    completing: "bg-yellow-500/15 text-yellow-400",
    completed: "bg-emerald-500/15 text-emerald-400",
    declined: "bg-orange-100 text-orange-700",
    expired: "bg-amber-100 text-amber-700",
    error: "bg-red-500/15 text-red-400",
  };

  return (
    <div className="min-h-screen bg-[#13112a]">
      {/* Header */}
      <header className="border-b bg-[#0f0e22]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              T
            </div>
            <span className="font-semibold text-white">TenantApp Demo</span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[signerStatus] || statusColors.waiting}`}
            >
              {signerStatus.toUpperCase()}
            </span>
            <a
              href="/demo"
              className="text-sm text-indigo-400 hover:text-indigo-800"
            >
              ← Back to Demo
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* Manual token input when accessed via /demo/embed-example */}
        {!started && (
          <div className="mx-auto mb-6 max-w-lg rounded-lg border bg-[#0f0e22] p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-white">
              Enter Embed Token
            </h2>
            <p className="mt-1 text-xs text-purple-300/40">
              Paste an embed token (emb_...) to load the signing experience
              below.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="emb_..."
                className="flex-1 rounded-lg border border-purple-500/20 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                onClick={() => {
                  if (token.trim()) setStarted(true);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Load
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          {/* Iframe Container */}
          <div className="overflow-hidden rounded-xl border bg-[#0f0e22] shadow-sm">
            <div className="border-b bg-[#13112a] px-4 py-2">
              <h3 className="text-sm font-medium text-purple-200">
                Embedded Signing Experience
              </h3>
              <p className="text-xs text-purple-300/40">
                This iframe simulates how your customers would see the signing
                flow.
              </p>
            </div>
            <div className="relative" style={{ minHeight: 600 }}>
              {embedUrl ? (
                <iframe
                  ref={iframeRef}
                  src={embedUrl}
                  title="Embedded Signing"
                  className="h-[700px] w-full border-0"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                />
              ) : (
                <div className="flex h-[700px] items-center justify-center text-purple-300/40">
                  <div className="text-center">
                    <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-purple-500/10 p-3">
                      <svg
                        className="h-6 w-6 text-purple-300/40"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <p className="text-sm">
                      Enter an embed token to load the signing experience
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Event log sidebar */}
          <div className="rounded-xl border bg-[#0f0e22] shadow-sm">
            <div className="border-b px-4 py-2">
              <h3 className="text-sm font-medium text-purple-200">Event Log</h3>
              <p className="text-xs text-purple-300/40">
                postMessage events from the iframe
              </p>
            </div>
            <div className="max-h-[660px] overflow-y-auto p-3">
              {events.length === 0 ? (
                <p className="py-8 text-center text-xs text-purple-300/40">
                  No events yet. Events will appear here as the signer
                  interacts.
                </p>
              ) : (
                <div className="space-y-2">
                  {events.map((evt, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-purple-500/10 bg-[#13112a] p-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-indigo-400">
                          {evt.type}
                        </span>
                        <span className="text-[10px] text-purple-300/40">
                          {evt.time}
                        </span>
                      </div>
                      {evt.payload != null && (
                        <pre className="mt-1 max-h-20 overflow-auto text-[10px] text-purple-300/40">
                          {String(JSON.stringify(evt.payload, null, 2))}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
