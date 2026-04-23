import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  postToHost,
  listenFromHost,
  setAllowedOrigin,
} from "./embed-messaging";

describe("embed-messaging", () => {
  let originalParent: Window;
  let mockPostMessage: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    originalParent = window.parent;

    mockPostMessage = vi.fn();
    Object.defineProperty(window, "parent", {
      value: { postMessage: mockPostMessage },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "parent", {
      value: originalParent,
      writable: true,
      configurable: true,
    });
  });

  describe("postToHost", () => {
    it("does NOT send event when no origin is configured (security fix)", () => {
      postToHost("signdoc:ready");

      expect(mockPostMessage).not.toHaveBeenCalled();
    });

    it("sends event to parent with specific origin when set", () => {
      setAllowedOrigin("https://partner.example.com");

      postToHost("signdoc:completed", { envelopeId: "env-1" });

      expect(mockPostMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "signdoc:completed",
          payload: { envelopeId: "env-1" },
        }),
        "https://partner.example.com",
      );
    });

    it("does not send when parent === window", () => {
      Object.defineProperty(window, "parent", {
        value: window,
        writable: true,
        configurable: true,
      });

      postToHost("signdoc:ready");
      expect(mockPostMessage).not.toHaveBeenCalled();
    });
  });

  describe("listenFromHost", () => {
    it("calls handler for valid messages", () => {
      const handler = vi.fn();
      const cleanup = listenFromHost(handler);

      const event = new MessageEvent("message", {
        data: { type: "host:resize", width: 800 },
        origin: "http://localhost:5173",
      });
      window.dispatchEvent(event);

      expect(handler).toHaveBeenCalledWith({ type: "host:resize", width: 800 });
      cleanup();
    });

    it("rejects messages from disallowed origins", () => {
      setAllowedOrigin("https://trusted.example.com");

      const handler = vi.fn();
      const cleanup = listenFromHost(handler);

      const event = new MessageEvent("message", {
        data: { type: "evil:hack" },
        origin: "https://evil.example.com",
      });
      window.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();
      cleanup();
    });

    it("ignores non-object messages", () => {
      const handler = vi.fn();
      const cleanup = listenFromHost(handler);

      const event = new MessageEvent("message", {
        data: "not an object",
        origin: "http://localhost:5173",
      });
      window.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();
      cleanup();
    });

    it("ignores objects without type field", () => {
      const handler = vi.fn();
      const cleanup = listenFromHost(handler);

      const event = new MessageEvent("message", {
        data: { payload: "no type" },
        origin: "http://localhost:5173",
      });
      window.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();
      cleanup();
    });

    it("cleans up listener on returned function call", () => {
      const handler = vi.fn();
      const cleanup = listenFromHost(handler);
      cleanup();

      const event = new MessageEvent("message", {
        data: { type: "host:test" },
        origin: "http://localhost:5173",
      });
      window.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("setAllowedOrigin", () => {
    it("stores origin in sessionStorage", () => {
      setAllowedOrigin("https://app.example.com");
      expect(sessionStorage.getItem("signdoc_embed_origin")).toBe(
        "https://app.example.com",
      );
    });
  });
});
