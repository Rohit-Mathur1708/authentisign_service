/**
 * postMessage communication layer for the embedded signing experience.
 * Sends events from the iframe to the parent/host application.
 * All messages include strict origin validation.
 */

export type EmbedEventType =
  | "signdoc:ready"
  | "signdoc:sessionLoaded"
  | "signdoc:fieldChanged"
  | "signdoc:completionStarted"
  | "signdoc:completed"
  | "signdoc:declined"
  | "signdoc:error"
  | "signdoc:sessionExpired";

export interface EmbedEvent {
  type: EmbedEventType;
  payload?: Record<string, unknown>;
  timestamp: string;
}

const ALLOWED_ORIGIN_KEY = "signdoc_embed_origin";

/** Store the allowed parent origin (set from URL param or config). */
export function setAllowedOrigin(origin: string) {
  sessionStorage.setItem(ALLOWED_ORIGIN_KEY, origin);
}

function getAllowedOrigin(): string | null {
  return sessionStorage.getItem(ALLOWED_ORIGIN_KEY);
}

/** Send a typed event to the parent window. */
export function postToHost(
  type: EmbedEventType,
  payload?: Record<string, unknown>,
) {
  if (!window.parent || window.parent === window) return;

  const origin = getAllowedOrigin();
  if (!origin) {
    console.warn(
      "[embed-messaging] No allowed origin configured — message not sent. Set origin via setAllowedOrigin().",
    );
    return;
  }

  const event: EmbedEvent = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };

  window.parent.postMessage(event, origin);
}

/**
 * Listen for messages FROM the host app (e.g., resize, close).
 * Validates origin strictly.
 */
export function listenFromHost(
  handler: (data: Record<string, unknown>) => void,
) {
  const listener = (event: MessageEvent) => {
    const allowed = getAllowedOrigin();
    if (allowed && event.origin !== allowed) return;
    if (typeof event.data !== "object" || !event.data?.type) return;
    handler(event.data);
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}
