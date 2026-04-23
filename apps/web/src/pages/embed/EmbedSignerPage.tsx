import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { embedApi, signingApi } from "@/lib/api";
import {
  postToHost,
  setAllowedOrigin,
  listenFromHost,
} from "@/lib/embed-messaging";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import SignatureModal, {
  type SignatureResult,
} from "@/components/SignatureModal";
import * as pdfjsLib from "pdfjs-dist";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  XCircle,
  Clock,
  AlertTriangle,
  Ban,
} from "lucide-react";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import HeaderFooterPreview from "@/pages/templates/HeaderFooterPreview";
import {
  HeaderConfig,
  FooterConfig,
  migrateHeaderConfig,
  migrateFooterConfig,
} from "@/pages/templates/header-footer-presets";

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
  placeholder?: string;
  defaultValue?: string;
}

type SessionStatus =
  | "loading"
  | "ready"
  | "signing"
  | "complete"
  | "declined"
  | "voided"
  | "expired"
  | "error";

export default function EmbedSignerPage() {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();

  const [status, setStatus] = useState<SessionStatus>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pageWidth, setPageWidth] = useState(612);
  const [pageHeight, setPageHeight] = useState(792);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fields, setFields] = useState<SigningField[]>([]);
  const [recipientName, setRecipientName] = useState("");
  const [envelopeSubject, setEnvelopeSubject] = useState("");

  // Signature modal state
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [activeSignatureFieldId, setActiveSignatureFieldId] = useState<
    string | null
  >(null);
  const [activeSignatureFieldType, setActiveSignatureFieldType] =
    useState<string>("SIGNATURE");
  // Store signature image data per field for display and submission
  const [signatureImages, setSignatureImages] = useState<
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

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Set up host origin for postMessage
  useEffect(() => {
    const origin = searchParams.get("origin");
    if (origin) setAllowedOrigin(origin);

    const cleanup = listenFromHost((data) => {
      // Handle messages from host (e.g. close request)
      if (data.type === "signdoc:close") {
        postToHost("signdoc:completed", { reason: "host_requested_close" });
      }
    });

    return cleanup;
  }, [searchParams]);

  // Load embed session
  const sessionQuery = useQuery({
    queryKey: ["embed-session", token],
    queryFn: () => embedApi.getSession(token!),
    enabled: !!token,
    retry: false,
  });

  // Initialize from session data
  useEffect(() => {
    const data = sessionQuery.data;
    if (!data) return;

    if (data.status === "voided") {
      setStatus("voided");
      postToHost("signdoc:error", { reason: "voided" });
      return;
    }
    if (data.status === "completed") {
      setStatus("complete");
      postToHost("signdoc:completed");
      return;
    }
    if (data.status === "declined") {
      setStatus("declined");
      postToHost("signdoc:declined");
      return;
    }

    if (data.status !== "ready") {
      setStatus("error");
      setErrorMsg(data.message || "Unable to load session");
      postToHost("signdoc:error", { message: data.message });
      return;
    }

    setRecipientName(data.recipient?.name || "");
    setEnvelopeSubject(data.envelope?.subject || "");

    // Extract fields
    const allFields: SigningField[] = [];
    for (const doc of data.documents || []) {
      // Load header/footer config from template version
      if (doc.headerConfig)
        setHeaderConfig(migrateHeaderConfig(doc.headerConfig));
      if (doc.footerConfig)
        setFooterConfig(migrateFooterConfig(doc.footerConfig));

      for (const f of doc.fields || []) {
        allFields.push({
          id: f.id,
          fieldType: f.fieldType,
          label: f.label || f.fieldType,
          pageNumber: f.pageNumber,
          normalizedX: f.normalizedX,
          normalizedY: f.normalizedY,
          normalizedWidth: f.normalizedWidth,
          normalizedHeight: f.normalizedHeight,
          required: f.required !== false,
          placeholder: f.placeholder || "",
          defaultValue: f.defaultValue || "",
        });
      }

      // Load PDF
      if (doc.sourceAsset?.storagePath) {
        const pdfUrl = `/api/v1/document-assets/${doc.sourceAsset.id}/content?token=${encodeURIComponent(token!)}`;
        pdfjsLib
          .getDocument(pdfUrl)
          .promise.then((loadedDoc) => {
            setPdfDoc(loadedDoc);
            setTotalPages(loadedDoc.numPages);
            loadedDoc.getPage(1).then((page) => {
              const vp = page.getViewport({ scale: 1 });
              setPageWidth(vp.width);
              setPageHeight(vp.height);
            });
          })
          .catch(() => {
            setErrorMsg("Failed to load document");
            setStatus("error");
            postToHost("signdoc:error", { reason: "pdf_load_failed" });
          });
      }
    }

    setFields(allFields);

    // Set defaults
    const defaults: Record<string, string> = {};
    allFields.forEach((f) => {
      if (f.defaultValue) defaults[f.id] = f.defaultValue;
    });
    setFieldValues(defaults);

    postToHost("signdoc:sessionLoaded", {
      envelopeId: data.envelope?.id,
      recipientName: data.recipient?.name,
      fieldCount: allFields.length,
    });

    // Auto-start signing session via the existing signing API
    // (the embed token is the same format as the access token)
    signingApi
      .startSession(token!)
      .then((res) => {
        setSessionId(res.id || res.sessionId);
        setStatus("signing");
        postToHost("signdoc:ready");
      })
      .catch(() => {
        setStatus("error");
        setErrorMsg("Failed to initialize signing session");
        postToHost("signdoc:error", { reason: "session_start_failed" });
      });
  }, [sessionQuery.data, token]);

  // Handle session loading error
  useEffect(() => {
    if (sessionQuery.error) {
      const err = sessionQuery.error as {
        response?: { status?: number; data?: { message?: string } };
      };
      if (err.response?.status === 401) {
        setStatus("expired");
        postToHost("signdoc:sessionExpired");
      } else {
        setStatus("error");
        setErrorMsg(err.response?.data?.message || "Failed to load session");
        postToHost("signdoc:error", { message: err.response?.data?.message });
      }
    }
  }, [sessionQuery.error]);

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
        const sigData = signatureImages[fieldId];
        return {
          fieldId,
          value,
          ...(sigData
            ? {
                signatureData: sigData.imageData,
                signatureType: sigData.type,
                typedValue: sigData.typedValue,
                fontFamily: sigData.fontFamily,
              }
            : {}),
        };
      });
      return signingApi.submitFields(token!, sessionId!, { values });
    },
  });

  // Complete signing
  const completeMutation = useMutation({
    mutationFn: () => signingApi.complete(token!, sessionId!),
    onSuccess: () => {
      setStatus("complete");
      postToHost("signdoc:completed", { envelopeSubject });
      embedApi.reportEvent(token!, "completed").catch(() => {});
    },
    onError: () => {
      setErrorMsg("Failed to complete signing");
      postToHost("signdoc:error", { reason: "completion_failed" });
    },
  });

  const handleComplete = async () => {
    const missing = fields.filter((f) => f.required && !fieldValues[f.id]);
    if (missing.length > 0) {
      setErrorMsg(
        `Please fill all required fields (${missing.length} remaining)`,
      );
      return;
    }
    setErrorMsg("");
    postToHost("signdoc:completionStarted");
    await submitMutation.mutateAsync();
    completeMutation.mutate();
  };

  const updateFieldValue = useCallback((fieldId: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
    postToHost("signdoc:fieldChanged", { fieldId, hasValue: !!value });
  }, []);

  const openSignatureModal = useCallback(
    (fieldId: string, fieldType: string) => {
      setActiveSignatureFieldId(fieldId);
      setActiveSignatureFieldType(fieldType);
      setSignatureModalOpen(true);
    },
    [],
  );

  const handleSignatureAdded = useCallback(
    (result: SignatureResult) => {
      if (!activeSignatureFieldId) return;
      // Store the full signature result for submission
      setSignatureImages((prev) => ({
        ...prev,
        [activeSignatureFieldId]: result,
      }));
      // Store display value for the field
      const displayValue =
        result.type === "TYPED"
          ? result.typedValue || "[Signed]"
          : result.type === "DRAWN"
            ? "[Drawn Signature]"
            : "[Uploaded Signature]";
      updateFieldValue(activeSignatureFieldId, displayValue);
      setSignatureModalOpen(false);
      setActiveSignatureFieldId(null);
    },
    [activeSignatureFieldId, updateFieldValue],
  );

  const pageFields = fields.filter((f) => f.pageNumber === currentPage);

  // ===== State screens =====
  if (status === "loading")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="mt-4 text-sm text-purple-300/40">Loading document…</p>
        </div>
      </div>
    );

  if (status === "expired")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <Clock className="mx-auto h-12 w-12 text-amber-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">
            Session Expired
          </h2>
          <p className="mt-2 text-sm text-purple-300/40">
            This signing session has expired. Please request a new session from
            the sender.
          </p>
        </div>
      </div>
    );

  if (status === "voided")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <Ban className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">
            Envelope Voided
          </h2>
          <p className="mt-2 text-sm text-purple-300/40">
            This envelope has been voided by the sender.
          </p>
        </div>
      </div>
    );

  if (status === "declined")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <XCircle className="mx-auto h-12 w-12 text-orange-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">
            Signing Declined
          </h2>
          <p className="mt-2 text-sm text-purple-300/40">
            This document was declined.
          </p>
        </div>
      </div>
    );

  if (status === "error")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">Error</h2>
          <p className="mt-2 text-sm text-purple-300/40">
            {errorMsg || "Something went wrong"}
          </p>
        </div>
      </div>
    );

  if (status === "complete")
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0e22]">
        <div className="text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">
            Signing Complete!
          </h2>
          <p className="mt-2 text-sm text-purple-300/40">
            Thank you, {recipientName}. All parties will be notified.
          </p>
        </div>
      </div>
    );

  // ===== Active signing UI =====
  return (
    <div className="flex h-screen flex-col bg-[#13112a]">
      {/* Compact header for embed */}
      <header className="flex items-center justify-between border-b bg-[#0f0e22] px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-blue-400">Authentisign</span>
          <span className="hidden text-xs text-purple-300/40 sm:inline">|</span>
          <span className="hidden max-w-[200px] truncate text-xs text-purple-300/40 sm:inline">
            {envelopeSubject}
          </span>
        </div>
        <Button
          size="sm"
          onClick={handleComplete}
          loading={submitMutation.isPending || completeMutation.isPending}
        >
          Complete Signing
        </Button>
      </header>

      {errorMsg && (
        <div className="border-b border-red-200 bg-red-500/10 px-4 py-2 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Page nav + zoom */}
      <div className="flex items-center justify-center gap-3 border-b bg-[#0f0e22] py-1.5">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={currentPage <= 1}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="text-xs text-purple-300/50">
          {currentPage} / {totalPages}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={currentPage >= totalPages}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <div className="mx-1 h-3 w-px bg-gray-300" />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <span className="text-xs text-purple-300/50">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Document + field overlays */}
      <div className="flex-1 overflow-auto p-3">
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

          <div className="absolute inset-0">
            {pageFields.map((field) => {
              const left = field.normalizedX * pageWidth * zoom;
              const top = field.normalizedY * pageHeight * zoom;
              const w = field.normalizedWidth * pageWidth * zoom;
              const h = field.normalizedHeight * pageHeight * zoom;
              const value = fieldValues[field.id] ?? "";
              const sigImage = signatureImages[field.id];

              return (
                <div
                  key={field.id}
                  className={cn(
                    "absolute border-2 transition-colors",
                    value
                      ? "border-green-400 bg-emerald-500/10/60"
                      : field.required
                        ? "border-red-400 bg-red-500/10/60"
                        : "border-blue-400 bg-blue-500/10/60",
                  )}
                  style={{ left, top, width: w, height: h }}
                >
                  {renderField(
                    field,
                    value,
                    updateFieldValue,
                    openSignatureModal,
                    sigImage,
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Signature Modal */}
      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => {
          setSignatureModalOpen(false);
          setActiveSignatureFieldId(null);
        }}
        onAddSignature={handleSignatureAdded}
        fieldType={activeSignatureFieldType}
        token={token}
      />
    </div>
  );
}

function renderField(
  field: SigningField,
  value: string,
  onChange: (id: string, val: string) => void,
  openSignatureModal: (fieldId: string, fieldType: string) => void,
  sigImage?: SignatureResult,
) {
  switch (field.fieldType) {
    case "CHECKBOX":
      return (
        <input
          type="checkbox"
          checked={value === "true"}
          onChange={(e) => onChange(field.id, e.target.checked ? "true" : "")}
          className="h-full w-full cursor-pointer accent-blue-600"
          aria-label={field.label}
        />
      );

    case "RADIO":
      return (
        <input
          type="radio"
          checked={!!value}
          onChange={() => onChange(field.id, value ? "" : "selected")}
          className="h-full w-full cursor-pointer accent-blue-600"
          aria-label={field.label}
        />
      );

    case "DROPDOWN":
      return (
        <select
          value={value}
          onChange={(e) => onChange(field.id, e.target.value)}
          className="h-full w-full border-none bg-transparent p-0.5 text-[10px]"
          aria-label={field.label}
        >
          <option value="">{field.placeholder || "Select…"}</option>
          <option value="option1">Option 1</option>
          <option value="option2">Option 2</option>
        </select>
      );

    case "SIGNATURE":
    case "INITIALS":
      return (
        <button
          onClick={() => openSignatureModal(field.id, field.fieldType)}
          className={cn(
            "flex h-full w-full items-center justify-center overflow-hidden",
            value ? "cursor-pointer" : "text-purple-300/40",
          )}
        >
          {sigImage ? (
            <img
              src={sigImage.imageData}
              alt={field.fieldType === "SIGNATURE" ? "Signature" : "Initials"}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-[10px] font-medium">
              {`Click to ${field.fieldType === "SIGNATURE" ? "sign" : "initial"}`}
            </span>
          )}
        </button>
      );

    case "DATE_SIGNED":
      return (
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(field.id, e.target.value)}
          className="h-full w-full border-none bg-transparent p-0.5 text-[10px]"
          aria-label={field.label}
        />
      );

    case "NUMBER":
      return (
        <input
          type="number"
          value={value}
          placeholder={field.placeholder || field.label}
          onChange={(e) => onChange(field.id, e.target.value)}
          className="h-full w-full border-none bg-transparent p-0.5 text-[10px]"
          aria-label={field.label}
        />
      );

    default:
      // TEXT, FULL_NAME, EMAIL, COMPANY, TITLE, MULTILINE_TEXT, READONLY
      return (
        <Input
          className="h-full w-full border-none bg-transparent p-0.5 text-[10px] shadow-none focus:ring-0"
          value={value}
          placeholder={field.placeholder || field.label}
          onChange={(e) => onChange(field.id, e.target.value)}
          readOnly={field.fieldType === "READONLY"}
          aria-label={field.label}
        />
      );
  }
}
