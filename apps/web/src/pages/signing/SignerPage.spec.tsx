import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SignerPage, * as SignerPageModule from "./SignerPage";
import { signingApi } from "@/lib/api";
import * as pdfjsLib from "pdfjs-dist";

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "mock-worker-url",
}));

vi.mock("@/lib/api", () => ({
  signingApi: {
    getSession: vi.fn(),
    resolveRedirect: vi.fn(),
    startSession: vi.fn(),
    submitFields: vi.fn(),
    complete: vi.fn(),
  },
}));

vi.mock("pdfjs-dist", () => ({
  default: {},
  version: "4.0.379",
  GlobalWorkerOptions: {},
  getDocument: vi.fn(),
}));

describe("SignerPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as CanvasRenderingContext2D,
    );

    const renderPdfPage = vi.fn();
    const getPage = vi.fn().mockResolvedValue({
      getViewport: ({ scale }: { scale: number }) => ({
        width: 600 * scale,
        height: 800 * scale,
      }),
      render: renderPdfPage,
    });

    vi.mocked(pdfjsLib.getDocument).mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage,
      }),
    } as never);

    vi.mocked(signingApi.getSession).mockResolvedValue({
      recipient: { id: "recipient-1", name: "Jane Signer" },
      envelope: { id: "envelope-1", subject: "Offer Letter" },
      documents: [
        {
          id: "document-1",
          sourceAsset: { id: "asset-1" },
          fields: [
            {
              id: "field-1",
              fieldType: "TEXT",
              label: "Full Name",
              pageNumber: 1,
              normalizedX: 0.1,
              normalizedY: 0.1,
              normalizedWidth: 0.25,
              normalizedHeight: 0.05,
              required: true,
              placeholder: "Your name",
              defaultValue: "",
            },
          ],
        },
      ],
    });
    vi.mocked(signingApi.resolveRedirect).mockResolvedValue({
      cleanSigningUrl: "http://localhost:5173/sign/session/exchange-redirected",
    });
    vi.mocked(signingApi.startSession).mockResolvedValue({
      sessionId: "session-1",
    });
    vi.mocked(signingApi.submitFields).mockResolvedValue({ success: true });
    vi.mocked(signingApi.complete).mockResolvedValue({ success: true });
  });

  it("loads the signer document from the asset endpoint and submits backend-compatible values", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/sign/test-token"]}>
          <Routes>
            <Route path="/sign/:token" element={<SignerPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(pdfjsLib.getDocument).toHaveBeenCalledWith(
        "/api/v1/document-assets/asset-1/content?token=test-token",
      );
    });

    const input = await screen.findByPlaceholderText("Your name");
    fireEvent.change(input, { target: { value: "Jane Doe" } });
    fireEvent.click(screen.getByRole("button", { name: "Complete Signing" }));

    await waitFor(() => {
      expect(signingApi.submitFields).toHaveBeenCalledWith(
        "test-token",
        "session-1",
        {
          values: [{ fieldId: "field-1", value: "Jane Doe" }],
        },
      );
    });

    await waitFor(() => {
      expect(signingApi.complete).toHaveBeenCalledWith(
        "test-token",
        "session-1",
      );
    });
  });

  it("resolves redirect tokens before loading the signer session", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    const redirectSpy = vi
      .spyOn(SignerPageModule.hostedSigningNavigation, "replace")
      .mockImplementation(() => {});

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/sign/redir_123"]}>
          <Routes>
            <Route path="/sign/:token" element={<SignerPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(signingApi.resolveRedirect).toHaveBeenCalledWith("redir_123");
    });

    expect(signingApi.getSession).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(redirectSpy).toHaveBeenCalledWith(
        "http://localhost:5173/sign/session/exchange-redirected",
      );
    });

    redirectSpy.mockRestore();
  });
});
