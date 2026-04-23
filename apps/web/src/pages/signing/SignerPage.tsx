import { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { signingApi } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PageSpinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import SignatureModal, { SignatureResult } from "@/components/SignatureModal";
import * as pdfjsLib from "pdfjs-dist";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import HeaderFooterPreview from "@/pages/templates/HeaderFooterPreview";
import {
  HeaderConfig,
  FooterConfig,
  migrateHeaderConfig,
  migrateFooterConfig,
} from "@/pages/templates/header-footer-presets";
import { sanitizeBuilderHtml } from "@/lib/sanitize-html";
import {
  paginateContent,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  resolveZoneHeights,
} from "@/lib/pagination-engine";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface SigningField {
  id: string;
  fieldType: string;
  label: string;
  pageNumber: number;
  normalizedX: number;
  normalizedY: number;
  normalizedWidth: number;
  normalizedHeight: number;
  required: boolean;
  placeholder: string;
  defaultValue: string;
  readOnly?: boolean;
}

interface SigningDocument {
  id: string;
  sourceAsset?: {
    id: string;
  } | null;
  renderingMode?: string | null;
  builderHtml?: string | null;
  headerConfig?: Record<string, unknown> | null;
  footerConfig?: Record<string, unknown> | null;
  layoutConfig?: Record<string, unknown> | null;
  fields?: Array<Record<string, unknown>>;
}

interface SigningSessionResponse {
  error?: string;
  statusCode?: number;
  message?: string;
  documents?: SigningDocument[];
}

interface SigningRedirectResponse {
  error?: string;
  statusCode?: number;
  message?: string;
  cleanSigningUrl?: string;
  hostedSigningUrl?: string;
}

type Step = "loading" | "signing" | "complete" | "error";

export const hostedSigningNavigation = {
  replace(url: string) {
    window.location.replace(url);
  },
};

export default function SignerPage() {
  const { token } = useParams<{ token: string }>();
  const isRedirectToken = token?.startsWith("redir_") ?? false;

  const [step, setStep] = useState<Step>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pageWidth, setPageWidth] = useState(595);
  const [pageHeight, setPageHeight] = useState(842);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fields, setFields] = useState<SigningField[]>([]);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [activeSigningFieldId, setActiveSigningFieldId] = useState<
    string | null
  >(null);
  const [signatureImages, setSignatureImages] = useState<
    Record<string, string>
  >({});
  const [signatureResults, setSignatureResults] = useState<
    Record<string, SignatureResult>
  >({});
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>({
    enabled: false,
    mode: "preset",
  });
  const [footerConfig, setFooterConfig] = useState<FooterConfig>({
    enabled: false,
    mode: "preset",
  });
  const [builderHtml, setBuilderHtml] = useState<string | null>(null);
  const [contentMargins, setContentMargins] = useState({
    top: 20,
    right: 20,
    bottom: 20,
    left: 20,
  });
  /** Per-page Y offsets for page-aware pagination (.page divs) */
  const [pageOffsets, setPageOffsets] = useState<number[]>([]);
  /** Per-page clip boundaries {top,bottom} for content clipping */
  const [pageClips, setPageClips] = useState<{ top: number; bottom: number }[]>(
    [],
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const builderContentRef = useRef<HTMLDivElement>(null);
  const hasInitializedRef = useRef(false);
  const hasResolvedRedirectRef = useRef(false);

  const redirectQuery = useQuery({
    queryKey: ["signing-redirect", token],
    queryFn: () => signingApi.resolveRedirect(token!),
    enabled: !!token && isRedirectToken,
    retry: false,
  });

  // Validate token and get session
  const sessionQuery = useQuery({
    queryKey: ["signing-session", token],
    queryFn: () => signingApi.getSession(token!),
    enabled: !!token && !isRedirectToken,
    retry: false,
  });

  // Start session
  const startMutation = useMutation({
    mutationFn: () => signingApi.startSession(token!),
    onSuccess: (res) => {
      setSessionId(res.sessionId || res.id);
      setStep("signing");
    },
    onError: () => {
      setErrorMsg("Failed to start signing session");
      setStep("error");
    },
  });

  useEffect(() => {
    const data = redirectQuery.data as SigningRedirectResponse | undefined;
    if (!data || hasResolvedRedirectRef.current) return;
    hasResolvedRedirectRef.current = true;

    const redirectUrl = data.cleanSigningUrl || data.hostedSigningUrl;

    if (data.error || data.statusCode || !redirectUrl) {
      setErrorMsg(data.message || "Invalid or expired link");
      setStep("error");
      return;
    }

    hostedSigningNavigation.replace(redirectUrl);
  }, [redirectQuery.data]);

  useEffect(() => {
    if (!redirectQuery.error) return;
    setErrorMsg("Invalid or expired link");
    setStep("error");
  }, [redirectQuery.error]);

  // Initialize from session data
  useEffect(() => {
    const data = sessionQuery.data as SigningSessionResponse | undefined;
    if (!data || hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    if (data.error || data.statusCode) {
      setErrorMsg(data.message || "Invalid or expired link");
      setStep("error");
      return;
    }

    const activeDocument = data.documents?.[0];
    const isBuilderMode =
      activeDocument?.renderingMode === "BUILDER" &&
      !!activeDocument?.builderHtml;
    if (
      !activeDocument ||
      (!activeDocument?.sourceAsset?.id && !isBuilderMode)
    ) {
      setErrorMsg("Document is not available for signing");
      setStep("error");
      return;
    }

    // Extract fields
    const signingFields: SigningField[] = (activeDocument.fields ?? []).map(
      (f: Record<string, unknown>) => ({
        id: f.id as string,
        fieldType: f.fieldType as string,
        label: (f.label as string) || (f.fieldType as string),
        pageNumber: f.pageNumber as number,
        normalizedX: f.normalizedX as number,
        normalizedY: f.normalizedY as number,
        normalizedWidth: f.normalizedWidth as number,
        normalizedHeight: f.normalizedHeight as number,
        required: f.required !== false,
        placeholder: (f.placeholder as string) || "",
        defaultValue: (f.defaultValue as string) || "",
        readOnly: (f.readOnly as boolean) || f.fieldType === "VARIABLE",
      }),
    );
    setFields(signingFields);

    // Load header/footer config from template version
    const hc = activeDocument.headerConfig as Record<string, unknown> | null;
    const fc = activeDocument.footerConfig as Record<string, unknown> | null;
    if (hc) setHeaderConfig(migrateHeaderConfig(hc));
    if (fc) setFooterConfig(migrateFooterConfig(fc));

    // Load margins from layoutConfig
    const lc = activeDocument.layoutConfig as Record<string, unknown> | null;
    const savedMargins = lc?.margins as Record<string, number> | undefined;
    if (savedMargins && typeof savedMargins.top === "number") {
      setContentMargins({
        top: savedMargins.top,
        right: savedMargins.right,
        bottom: savedMargins.bottom,
        left: savedMargins.left,
      });
    }

    // Detect pre-paginated content (.page class divs).
    // When content has .page wrappers with their own padding, disable system
    // margins to avoid double padding.
    const hasPageDivs = /<div[^>]*class=["'][^"']*\bpage\b/i.test(
      activeDocument.builderHtml || "",
    );
    if (hasPageDivs) {
      setContentMargins({ top: 0, right: 0, bottom: 0, left: 0 });
    }

    // Set default values
    const defaults: Record<string, string> = {};
    signingFields.forEach((f) => {
      if (f.defaultValue) defaults[f.id] = f.defaultValue;
    });
    setFieldValues(defaults);

    if (isBuilderMode) {
      // BUILDER mode: render HTML instead of loading a PDF
      setBuilderHtml(activeDocument.builderHtml!);
      // Initial page estimate from fields; will be refined after content renders
      setTotalPages(Math.max(1, ...signingFields.map((f) => f.pageNumber)));
      // Auto-start session
      startMutation.mutate();
    } else {
      // PDF_OVERLAY mode: load the PDF
      const pdfUrl = `/api/v1/document-assets/${activeDocument.sourceAsset!.id}/content?token=${encodeURIComponent(token!)}`;
      pdfjsLib
        .getDocument(pdfUrl)
        .promise.then((doc) => {
          setPdfDoc(doc);
          setTotalPages(doc.numPages);
          doc.getPage(1).then((page) => {
            const vp = page.getViewport({ scale: 1 });
            setPageWidth(vp.width);
            setPageHeight(vp.height);
          });
        })
        .catch(() => {
          setErrorMsg("Failed to load document");
          setStep("error");
        });

      // Auto-start session
      startMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionQuery.data]);

  // Inject builder HTML's <link> tags (Google Fonts, preconnect) into document.head,
  // wait for the fonts to actually load, THEN measure content height for pagination.
  //
  // This MUST be a single useEffect because font injection and measurement have a
  // strict ordering dependency:
  //   1. Create <link> elements → browser starts fetching Google Fonts CSS
  //   2. Wait for the stylesheet to load → @font-face rules are parsed
  //   3. Wait for document.fonts.ready → actual font files are loaded
  //   4. Wait 3 rAF cycles → browser has committed the font-updated layout
  //   5. Measure scrollHeight → correct page count
  //
  // If these were separate useEffects, the measurement's document.fonts.ready could
  // resolve BEFORE the font CSS is fetched (because no fonts are queued yet),
  // causing measurement with fallback fonts → wrong page boundaries → content shift.
  useEffect(() => {
    if (!builderHtml) return;
    let cancelled = false;
    const injected: HTMLLinkElement[] = [];

    // ── Step 1: Inject <link> tags from builderHtml into document.head ──
    const linkRegex = /<link\s[^>]*>/gi;
    let match: RegExpExecArray | null;
    const stylesheetLinks: HTMLLinkElement[] = [];
    while ((match = linkRegex.exec(builderHtml)) !== null) {
      const tag = match[0];
      const hrefMatch = tag.match(/href=["']([^"']+)["']/);
      const relMatch = tag.match(/rel=["']([^"']+)["']/);
      if (!hrefMatch) continue;
      const rel = relMatch?.[1] || "";
      if (rel !== "stylesheet" && rel !== "preconnect") continue;
      // Avoid duplicates
      const exists = document.querySelector(
        `link[href="${CSS.escape(hrefMatch[1])}"]`,
      );
      if (exists) continue;
      const link = document.createElement("link");
      link.rel = rel;
      link.href = hrefMatch[1];
      if (tag.includes("crossorigin")) link.crossOrigin = "anonymous";
      document.head.appendChild(link);
      injected.push(link);
      if (rel === "stylesheet") stylesheetLinks.push(link);
    }

    // ── Step 2: Wait for stylesheet <link>s to load (so @font-face rules are parsed) ──
    const stylesheetPromises = stylesheetLinks.map(
      (link) =>
        new Promise<void>((resolve) => {
          link.addEventListener("load", () => resolve(), { once: true });
          link.addEventListener("error", () => resolve(), { once: true });
          // Safety timeout — don't block forever if font CDN is unreachable
          setTimeout(resolve, 5000);
        }),
    );

    // ── Step 3-5: After stylesheets load, wait for fonts.ready + 3 rAFs, then measure ──
    const afterPaint = (fn: () => void, n: number) => {
      if (n <= 0) {
        fn();
        return;
      }
      requestAnimationFrame(() => afterPaint(fn, n - 1));
    };

    Promise.all(stylesheetPromises).then(() => {
      if (cancelled) return;
      const fontsReady =
        document.fonts && document.fonts.ready
          ? document.fonts.ready
          : Promise.resolve();
      fontsReady.then(() => {
        if (cancelled) return;
        afterPaint(() => {
          if (cancelled) return;
          const el = builderContentRef.current;
          if (!el) return;

          // Use shared pagination engine
          const { headerZone, footerZone } = resolveZoneHeights(
            headerConfig,
            footerConfig,
          );
          const result = paginateContent(el, {
            headerEnabled: headerConfig.enabled,
            footerEnabled: footerConfig.enabled,
            margins: contentMargins,
            headerZone,
            footerZone,
          });

          setPageOffsets(result.offsets);
          setPageClips(result.clips);
          setTotalPages(result.pageCount);

          console.log(
            "[SignerPage] %s: %d pages, offsets=%s",
            result.hasPageDivs ? "page-aware" : "element-level",
            result.pageCount,
            JSON.stringify(result.offsets),
          );
        }, 3);
      });
    });

    return () => {
      cancelled = true;
      injected.forEach((el) => el.remove());
    };
  }, [
    builderHtml,
    contentMargins,
    headerConfig.enabled,
    footerConfig.enabled,
    headerConfig.zoneHeight,
    footerConfig.zoneHeight,
  ]);

  // Render PDF page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled) return;
      const vp = page.getViewport({ scale: zoom });
      const canvas = canvasRef.current!;
      canvas.width = vp.width;
      canvas.height = vp.height;
      setPageWidth(vp.width / zoom);
      setPageHeight(vp.height / zoom);
      page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp });
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom]);

  // Submit fields
  const submitMutation = useMutation({
    mutationFn: () => {
      const values = Object.entries(fieldValues).map(([fieldId, value]) => {
        const sigResult = signatureResults[fieldId];
        return {
          fieldId,
          value,
          ...(sigResult && {
            signatureData: sigResult.imageData,
            signatureType: sigResult.type,
            typedValue: sigResult.typedValue,
            fontFamily: sigResult.fontFamily,
          }),
        };
      });
      return signingApi.submitFields(token!, sessionId!, { values });
    },
  });

  // Complete signing
  const completeMutation = useMutation({
    mutationFn: () => signingApi.complete(token!, sessionId!),
    onSuccess: () => setStep("complete"),
    onError: () => setErrorMsg("Failed to complete signing"),
  });

  const handleComplete = async () => {
    // Validate required fields
    const missing = fields.filter((f) => f.required && !fieldValues[f.id]);
    if (missing.length > 0) {
      setErrorMsg(
        `Please fill all required fields (${missing.length} remaining)`,
      );
      return;
    }
    setErrorMsg("");
    await submitMutation.mutateAsync();
    completeMutation.mutate();
  };

  const updateFieldValue = useCallback((fieldId: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
  }, []);

  const openSignatureModal = useCallback((fieldId: string) => {
    setActiveSigningFieldId(fieldId);
    setSignatureModalOpen(true);
  }, []);

  const handleSignatureResult = useCallback(
    (result: SignatureResult) => {
      if (!activeSigningFieldId) return;
      const field = fields.find((f) => f.id === activeSigningFieldId);
      const label =
        field?.fieldType === "INITIALS" ? "[Initialed]" : "[Signed]";
      setFieldValues((prev) => ({ ...prev, [activeSigningFieldId]: label }));
      setSignatureImages((prev) => ({
        ...prev,
        [activeSigningFieldId]: result.imageData,
      }));
      setSignatureResults((prev) => ({
        ...prev,
        [activeSigningFieldId]: result,
      }));
      setSignatureModalOpen(false);
      setActiveSigningFieldId(null);
    },
    [activeSigningFieldId, fields],
  );

  const pageFields = fields.filter((f) => f.pageNumber === currentPage);

  // ===== Render States =====
  if (redirectQuery.isLoading || sessionQuery.isLoading || step === "loading")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#13112a]">
        <div className="text-center">
          <PageSpinner />
          <p className="mt-4 text-purple-300/40">
            {isRedirectToken
              ? "Resolving signing link…"
              : "Loading signing session…"}
          </p>
        </div>
      </div>
    );

  if (step === "error")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#13112a]">
        <div className="text-center">
          <p className="text-lg font-medium text-red-400">{errorMsg}</p>
          <p className="mt-2 text-sm text-purple-300/40">
            Please contact the sender for a new signing link.
          </p>
        </div>
      </div>
    );

  if (step === "complete")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#13112a]">
        <div className="text-center">
          <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
          <h1 className="mt-4 text-2xl font-bold text-white">
            Signing Complete!
          </h1>
          <p className="mt-2 text-purple-300/40">
            Thank you. All parties will be notified when the document is fully
            executed.
          </p>
        </div>
      </div>
    );

  return (
    <div className="flex min-h-screen flex-col bg-purple-500/10">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-purple-500/10 bg-[#0f0e22] px-6 py-3">
        <span className="text-lg font-bold text-purple-400">Authentisign</span>
        <Button
          onClick={handleComplete}
          loading={submitMutation.isPending || completeMutation.isPending}
        >
          Complete Signing
        </Button>
      </header>

      {errorMsg && (
        <div className="mx-auto mt-2 max-w-xl rounded-md bg-red-500/10 p-3 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Page nav + zoom */}
      {!builderHtml && totalPages > 0 && (
        <div className="flex items-center justify-center gap-4 bg-[#0f0e22] py-2 shadow-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-purple-300/50">
            Page {currentPage} / {totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <div className="mx-2 h-4 w-px bg-gray-300" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm text-purple-300/50">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Document content + fields */}
      <div className="flex-1 overflow-auto p-4">
        {builderHtml ? (
          /* ===== BUILDER mode: render HTML as page cards (A4: PAGE_WIDTH×PAGE_HEIGHT each) ===== */
          <div
            className="relative mx-auto flex flex-col items-center gap-6"
            style={{ width: PAGE_WIDTH }}
          >
            {/* Off-screen measurement div — MUST mirror the page card content
                div exactly (same width, padding, font-size, line-height, classes).
                position:absolute takes it out of flow so it doesn't affect layout
                or add flex gap.  visibility:hidden prevents paint but the element
                is still laid out, so scrollHeight is accurate. */}
            <div
              aria-hidden
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: PAGE_WIDTH,
                visibility: "hidden",
                pointerEvents: "none",
                zIndex: -1,
              }}
            >
              <div
                ref={builderContentRef}
                className="w-full text-sm text-gray-800 builder-prose"
                style={{
                  padding: `0px ${contentMargins.right}px 0px ${contentMargins.left}px`,
                }}
                dangerouslySetInnerHTML={{
                  __html: sanitizeBuilderHtml(builderHtml),
                }}
              />
            </div>

            {Array.from({ length: totalPages }, (_, pageIdx) => {
              const pageNum = pageIdx + 1;
              const pgFields = fields.filter((f) => f.pageNumber === pageNum);

              // Determine clip region for this page
              const clip = pageClips[pageIdx] || {
                top: contentMargins.top,
                bottom: contentMargins.bottom,
              };
              const hasClip = clip.top > 0 || clip.bottom > 0;

              // Compute marginTop for content positioning
              let contentMarginTop: number;
              if (pageOffsets.length > 0) {
                contentMarginTop = -(pageOffsets[pageIdx] || 0);
              } else {
                const effH = PAGE_HEIGHT - clip.top - clip.bottom;
                contentMarginTop = -(pageIdx * effH);
              }

              return (
                <div key={pageIdx} className="relative">
                  {/* Page label */}
                  <div className="mb-1 text-center text-xs text-purple-300/50">
                    Page {pageNum} of {totalPages}
                  </div>

                  {/* Page card — clips to A4 */}
                  <div
                    className="relative overflow-hidden bg-white shadow-lg"
                    style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT }}
                  >
                    {/* Content with clip area to enforce top/bottom reserve */}
                    {hasClip ? (
                      <div
                        style={{
                          position: "absolute",
                          top: clip.top,
                          left: 0,
                          right: 0,
                          bottom: clip.bottom,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          className="w-full text-sm text-gray-800 builder-prose"
                          style={{
                            padding: `0px ${contentMargins.right}px 0px ${contentMargins.left}px`,
                            marginTop: contentMarginTop,
                          }}
                          dangerouslySetInnerHTML={{
                            __html: sanitizeBuilderHtml(builderHtml),
                          }}
                        />
                      </div>
                    ) : (
                      <div
                        className="w-full text-sm text-gray-800 builder-prose"
                        style={{
                          padding: `0px ${contentMargins.right}px 0px ${contentMargins.left}px`,
                          marginTop: contentMarginTop,
                        }}
                        dangerouslySetInnerHTML={{
                          __html: sanitizeBuilderHtml(builderHtml),
                        }}
                      />
                    )}

                    {/* Field overlays for this page */}
                    {pgFields.length > 0 && (
                      <div
                        className="absolute inset-0"
                        style={{ pointerEvents: "none" }}
                      >
                        {pgFields.map((field) => {
                          const left = field.normalizedX * PAGE_WIDTH;
                          const top = field.normalizedY * PAGE_HEIGHT;
                          const w = field.normalizedWidth * PAGE_WIDTH;
                          const h = field.normalizedHeight * PAGE_HEIGHT;
                          const value = fieldValues[field.id] ?? "";

                          return (
                            <div
                              key={field.id}
                              className={cn(
                                "absolute border-2",
                                field.readOnly
                                  ? "border-purple-400/50 bg-purple-500/10"
                                  : value
                                    ? "border-green-400 bg-emerald-500/10"
                                    : field.required
                                      ? "border-red-400 bg-red-500/10"
                                      : "border-blue-400 bg-blue-500/10",
                              )}
                              style={{
                                left,
                                top,
                                width: w,
                                height: h,
                                pointerEvents: "auto",
                              }}
                            >
                              {field.fieldType === "SIGNATURE" ||
                              field.fieldType === "INITIALS" ? (
                                <button
                                  onClick={() => {
                                    if (value) {
                                      updateFieldValue(field.id, "");
                                      setSignatureImages((prev) => {
                                        const next = { ...prev };
                                        delete next[field.id];
                                        return next;
                                      });
                                      setSignatureResults((prev) => {
                                        const next = { ...prev };
                                        delete next[field.id];
                                        return next;
                                      });
                                    } else {
                                      openSignatureModal(field.id);
                                    }
                                  }}
                                  className={cn(
                                    "flex h-full w-full items-center justify-center overflow-hidden text-xs font-medium",
                                    value
                                      ? "text-emerald-400"
                                      : "text-purple-300/40",
                                  )}
                                >
                                  {signatureImages[field.id] ? (
                                    <img
                                      src={signatureImages[field.id]}
                                      alt={
                                        field.fieldType === "INITIALS"
                                          ? "Initials"
                                          : "Signature"
                                      }
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    value ||
                                    `Click to ${field.fieldType === "SIGNATURE" ? "sign" : "initial"}`
                                  )}
                                </button>
                              ) : (
                                <Input
                                  className="h-full w-full border-none bg-transparent p-1 text-xs shadow-none focus:ring-0"
                                  value={value}
                                  placeholder={field.placeholder || field.label}
                                  onChange={(e) =>
                                    updateFieldValue(field.id, e.target.value)
                                  }
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Header/Footer preview for BUILDER mode */}
                    <HeaderFooterPreview
                      headerConfig={headerConfig}
                      footerConfig={footerConfig}
                      zoom={1}
                      pageWidth={PAGE_WIDTH}
                      pageHeight={PAGE_HEIGHT}
                      currentPage={pageNum}
                      totalPages={totalPages}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ===== PDF_OVERLAY mode: render PDF canvas ===== */
          <div
            className="relative mx-auto shadow-lg"
            style={{ width: pageWidth * zoom, height: pageHeight * zoom }}
          >
            <canvas ref={canvasRef} className="block" />

            {/* Header/Footer preview */}
            <HeaderFooterPreview
              headerConfig={headerConfig}
              footerConfig={footerConfig}
              zoom={zoom}
              pageWidth={pageWidth}
              pageHeight={pageHeight}
              currentPage={currentPage}
              totalPages={totalPages}
            />

            {/* Field overlays */}
            <div className="absolute inset-0">
              {pageFields.map((field) => {
                const left = field.normalizedX * pageWidth * zoom;
                const top = field.normalizedY * pageHeight * zoom;
                const w = field.normalizedWidth * pageWidth * zoom;
                const h = field.normalizedHeight * pageHeight * zoom;
                const value = fieldValues[field.id] ?? "";

                return (
                  <div
                    key={field.id}
                    className={cn(
                      "absolute border-2",
                      field.readOnly
                        ? "border-purple-400/50 bg-purple-500/10"
                        : value
                          ? "border-green-400 bg-emerald-500/10/50"
                          : field.required
                            ? "border-red-400 bg-red-500/10/50"
                            : "border-blue-400 bg-blue-500/10/50",
                    )}
                    style={{ left, top, width: w, height: h }}
                  >
                    {field.readOnly ? (
                      <div
                        className="flex h-full w-full items-center p-1 text-xs text-purple-200"
                        title={`Variable: ${field.label}`}
                      >
                        {value || field.defaultValue || (
                          <span className="italic text-purple-300/30">
                            {field.label}
                          </span>
                        )}
                      </div>
                    ) : field.fieldType === "CHECKBOX" ? (
                      <input
                        type="checkbox"
                        checked={value === "true"}
                        onChange={(e) =>
                          updateFieldValue(
                            field.id,
                            e.target.checked ? "true" : "",
                          )
                        }
                        className="h-full w-full cursor-pointer"
                      />
                    ) : field.fieldType === "SIGNATURE" ||
                      field.fieldType === "INITIALS" ? (
                      <button
                        onClick={() => {
                          if (value) {
                            updateFieldValue(field.id, "");
                            setSignatureImages((prev) => {
                              const next = { ...prev };
                              delete next[field.id];
                              return next;
                            });
                            setSignatureResults((prev) => {
                              const next = { ...prev };
                              delete next[field.id];
                              return next;
                            });
                          } else {
                            openSignatureModal(field.id);
                          }
                        }}
                        className={cn(
                          "flex h-full w-full items-center justify-center overflow-hidden text-xs font-medium",
                          value ? "text-emerald-400" : "text-purple-300/40",
                        )}
                      >
                        {signatureImages[field.id] ? (
                          <img
                            src={signatureImages[field.id]}
                            alt={
                              field.fieldType === "INITIALS"
                                ? "Initials"
                                : "Signature"
                            }
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          value ||
                          `Click to ${field.fieldType === "SIGNATURE" ? "sign" : "initial"}`
                        )}
                      </button>
                    ) : (
                      <Input
                        className="h-full w-full border-none bg-transparent p-1 text-xs shadow-none focus:ring-0"
                        value={value}
                        placeholder={field.placeholder || field.label}
                        onChange={(e) =>
                          updateFieldValue(field.id, e.target.value)
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Signature Modal */}
      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => {
          setSignatureModalOpen(false);
          setActiveSigningFieldId(null);
        }}
        onAddSignature={handleSignatureResult}
        fieldType={
          fields.find((f) => f.id === activeSigningFieldId)?.fieldType ??
          "SIGNATURE"
        }
        token={token}
      />
    </div>
  );
}
