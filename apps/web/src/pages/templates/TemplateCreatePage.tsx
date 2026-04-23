import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { templatesApi, documentAssetsApi } from "@/lib/api";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useState, useCallback, useRef, useEffect } from "react";
import { STARTER_TEMPLATES, DEFAULT_STARTER } from "./template-starters";
import {
  Upload,
  FileText,
  PenTool,
  ArrowLeft,
  FileUp,
  X,
  CheckCircle2,
  FileType,
  Layers,
  ArrowRight,
  Shield,
  Sparkles,
  Clock,
  Zap,
} from "lucide-react";

// ===== Types =====
type CreationMode = null | "import" | "scratch";

const ACCEPTED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/rtf",
  "application/rtf",
  "text/html",
];

const ACCEPTED_EXTENSIONS = ".pdf,.docx,.txt,.rtf,.html,.htm";

const FORMAT_INFO: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  "application/pdf": {
    label: "PDF",
    color: "text-red-400 bg-red-500/10 border-red-500/20",
    icon: "📄",
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    label: "DOCX",
    color: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    icon: "📝",
  },
  "text/plain": {
    label: "TXT",
    color: "text-gray-400 bg-gray-500/10 border-gray-500/20",
    icon: "📃",
  },
  "text/rtf": {
    label: "RTF",
    color: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    icon: "📋",
  },
  "application/rtf": {
    label: "RTF",
    color: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    icon: "📋",
  },
  "text/html": {
    label: "HTML",
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    icon: "🌐",
  },
};

const TEMPLATE_CATEGORIES = [
  {
    id: "contract",
    label: "Contract",
    icon: "📋",
    desc: "Service agreements, employment contracts",
  },
  {
    id: "nda",
    label: "NDA",
    icon: "🔒",
    desc: "Non-disclosure & confidentiality agreements",
  },
  {
    id: "proposal",
    label: "Proposal",
    icon: "💡",
    desc: "Business proposals & quotes",
  },
  {
    id: "invoice",
    label: "Invoice",
    icon: "💰",
    desc: "Billing & payment documents",
  },
  {
    id: "letter",
    label: "Letter",
    icon: "✉️",
    desc: "Official correspondence & memos",
  },
  {
    id: "custom",
    label: "Custom",
    icon: "✨",
    desc: "Start with a blank canvas",
  },
];

const schema = z.object({
  name: z.string().min(1, "Template name is required"),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

// ===== Step Indicator Component =====
function StepIndicator({
  steps,
  current,
}: {
  steps: string[];
  current: number;
}) {
  return (
    <div className="flex items-center justify-center gap-1 mb-8">
      {steps.map((label, i) => {
        const stepNum = i + 1;
        const isActive = stepNum === current;
        const isCompleted = stepNum < current;
        return (
          <div key={label} className="flex items-center gap-1">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                  isCompleted
                    ? "bg-purple-500 text-white"
                    : isActive
                      ? "bg-purple-500/20 text-purple-300 ring-2 ring-purple-500/40"
                      : "bg-purple-500/5 text-purple-300/30"
                }`}
              >
                {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : stepNum}
              </div>
              <span
                className={`text-xs font-medium transition-colors ${
                  isActive
                    ? "text-purple-200"
                    : isCompleted
                      ? "text-purple-300/60"
                      : "text-purple-300/25"
                }`}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`mx-2 h-px w-8 transition-colors ${
                  isCompleted ? "bg-purple-500/40" : "bg-purple-500/10"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ===== PDF Thumbnail Component =====
function PdfThumbnail({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const renderThumbnail = async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        const workerModule =
          await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        if (cancelled) return;
        setPageCount(pdf.numPages);
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 0.4 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setLoaded(true);
      } catch {
        // Silently fail - thumbnail is optional
      }
    };
    renderThumbnail();
    return () => {
      cancelled = true;
    };
  }, [file]);

  return (
    <div className="relative">
      <div
        className={`overflow-hidden rounded-lg border border-purple-500/10 bg-white shadow-lg transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      >
        <canvas
          ref={canvasRef}
          className="block max-h-[180px] w-auto mx-auto"
        />
      </div>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg border border-purple-500/10 bg-[#0b0a1c]">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-purple-500/20 border-t-purple-400" />
        </div>
      )}
      {pageCount > 0 && (
        <div className="absolute -bottom-2 -right-2 rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-lg">
          {pageCount} {pageCount === 1 ? "page" : "pages"}
        </div>
      )}
    </div>
  );
}

export default function TemplateCreatePage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [creationMode, setCreationMode] = useState<CreationMode>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("custom");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset: resetForm,
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  // ===== Import Document Flow =====
  const importMutation = useMutation({
    mutationFn: async (data: FormData) => {
      if (!file) throw new Error("File is required");
      const importResult = await documentAssetsApi.importDocument(file);
      return templatesApi.create({
        name: data.name,
        description: data.description,
        documentAssetId: importResult.asset.id,
        renderingMode: importResult.detectedMode,
        builderHtml: importResult.builderHtml,
        sourceFormat: importResult.sourceFormat,
      });
    },
    onSuccess: (template: any) => {
      toast("Template created successfully!", "success");
      navigate(`/templates/${template.id}/edit`);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to import document";
      toast(msg, "error");
    },
  });

  // ===== Create from Scratch Flow =====
  const scratchMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const starterHtml =
        STARTER_TEMPLATES[selectedCategory] || DEFAULT_STARTER;
      return templatesApi.create({
        name: data.name,
        description: data.description,
        renderingMode: "BUILDER",
        builderHtml: starterHtml,
      });
    },
    onSuccess: (template: any) => {
      toast("Template created successfully!", "success");
      navigate(`/templates/${template.id}/edit`);
    },
    onError: () => toast("Failed to create template", "error"),
  });

  const validateAndSetFile = useCallback((f: File) => {
    if (!ACCEPTED_MIME_TYPES.includes(f.type)) {
      setFileError(
        "Unsupported file type. Accepted: PDF, DOCX, TXT, RTF, HTML",
      );
      return;
    }
    if (f.size > 25 * 1024 * 1024) {
      setFileError("File must be under 25 MB");
      return;
    }
    setFile(f);
    setFileError("");
  }, []);

  const onSubmitImport = (data: FormData) => {
    if (!file) {
      setFileError("Please select a file to import");
      return;
    }
    setFileError("");
    importMutation.mutate(data);
  };

  const onSubmitScratch = (data: FormData) => {
    scratchMutation.mutate(data);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) validateAndSetFile(f);
  };

  // ===== Drag-and-drop handlers =====
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items?.length) setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      dragCounter.current = 0;
      const f = e.dataTransfer.files?.[0];
      if (f) validateAndSetFile(f);
    },
    [validateAndSetFile],
  );

  const removeFile = () => {
    setFile(null);
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleBack = () => {
    setCreationMode(null);
    setFile(null);
    setFileError("");
    setSelectedCategory("custom");
    resetForm();
  };

  const isPdf = file?.type === "application/pdf";
  const fileFormat = file ? FORMAT_INFO[file.type] : null;

  const currentStep = creationMode === null ? 1 : 2;
  const steps =
    creationMode === "import"
      ? ["Choose Method", "Upload & Configure", "Edit Template"]
      : ["Choose Method", "Configure Details", "Edit Template"];

  // ===== Mode Choice Screen =====
  if (creationMode === null) {
    return (
      <div className="mx-auto max-w-4xl animate-in fade-in duration-300">
        <StepIndicator
          steps={["Choose Method", "Configure", "Edit"]}
          current={1}
        />

        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Create a New Template
          </h1>
          <p className="mt-2 text-base text-purple-300/50 max-w-lg mx-auto">
            Templates define the structure and signing fields for your
            documents. Choose how you'd like to get started.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 max-w-3xl mx-auto">
          {/* Import Document Card */}
          <button
            type="button"
            onClick={() => setCreationMode("import")}
            className="group relative flex flex-col rounded-2xl border border-purple-500/10 bg-gradient-to-b from-[#12112a] to-[#0f0e22] p-8 text-left shadow-sm transition-all duration-200 hover:border-purple-500/30 hover:shadow-xl hover:shadow-purple-500/5 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:ring-offset-2 focus:ring-offset-[#070714]"
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
            <div className="relative">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-500/10 ring-1 ring-blue-500/20 transition-all group-hover:bg-blue-500/15 group-hover:ring-blue-500/30 group-hover:shadow-lg group-hover:shadow-blue-500/10">
                <FileUp className="h-7 w-7 text-blue-400" />
              </div>
              <h2 className="text-lg font-semibold text-white mb-1.5">
                Import Document
              </h2>
              <p className="text-sm text-purple-300/40 leading-relaxed mb-5">
                Upload an existing document and add signing fields on top.
                Perfect for contracts, agreements, and forms you already have.
              </p>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {["PDF", "DOCX", "TXT", "RTF", "HTML"].map((fmt) => (
                  <span
                    key={fmt}
                    className="rounded-md bg-purple-500/8 border border-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-300/50 uppercase tracking-wider"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-purple-400/60">
                <Shield className="h-3 w-3" />
                <span>Max 25 MB per file</span>
              </div>
            </div>
            <div className="mt-auto pt-5 border-t border-purple-500/5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 group-hover:text-blue-300 transition-colors">
                Import document
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          {/* Create from Scratch Card */}
          <button
            type="button"
            onClick={() => setCreationMode("scratch")}
            className="group relative flex flex-col rounded-2xl border border-purple-500/10 bg-gradient-to-b from-[#12112a] to-[#0f0e22] p-8 text-left shadow-sm transition-all duration-200 hover:border-purple-500/30 hover:shadow-xl hover:shadow-purple-500/5 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:ring-offset-2 focus:ring-offset-[#070714]"
          >
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
            <div className="relative">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/20 transition-all group-hover:bg-indigo-500/15 group-hover:ring-indigo-500/30 group-hover:shadow-lg group-hover:shadow-indigo-500/10">
                <PenTool className="h-7 w-7 text-indigo-400" />
              </div>
              <h2 className="text-lg font-semibold text-white mb-1.5">
                Create from Scratch
              </h2>
              <p className="text-sm text-purple-300/40 leading-relaxed mb-5">
                Design your template with our visual builder. Full control over
                layout, content, headers, footers, and signing fields.
              </p>
              <div className="flex flex-col gap-1.5">
                {[
                  { icon: Layers, text: "Visual document builder" },
                  { icon: Sparkles, text: "Header & footer presets" },
                  { icon: Zap, text: "Drag-and-drop fields" },
                ].map(({ icon: Icon, text }) => (
                  <div
                    key={text}
                    className="flex items-center gap-2 text-xs text-purple-300/40"
                  >
                    <Icon className="h-3 w-3 text-indigo-400/60" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-auto pt-5 border-t border-purple-500/5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 group-hover:text-indigo-300 transition-colors">
                Start building
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        </div>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => navigate("/templates")}
            className="text-sm text-purple-300/30 hover:text-purple-300/60 transition-colors"
          >
            Cancel and return to templates
          </button>
        </div>
      </div>
    );
  }

  // ===== Import Document Form =====
  if (creationMode === "import") {
    return (
      <div className="mx-auto max-w-3xl animate-in fade-in duration-300">
        <StepIndicator steps={steps} current={currentStep} />

        <button
          type="button"
          onClick={handleBack}
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-purple-300/40 hover:text-purple-200 transition-colors group"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back to creation options
        </button>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Import Document
          </h1>
          <p className="mt-1.5 text-sm text-purple-300/40 leading-relaxed">
            Upload your document and we'll automatically detect the best editing
            mode. PDFs open in overlay mode; other formats are converted for the
            visual builder.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmitImport)} className="space-y-8">
          {/* Upload Section — always shown first */}
          <div className="rounded-2xl border border-purple-500/10 bg-[#0f0e22] overflow-hidden">
            <div className="border-b border-purple-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10">
                  <Upload className="h-4 w-4 text-blue-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Upload Document
                  </h2>
                  <p className="text-xs text-purple-300/30">
                    Drag and drop or click to browse
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              {!file ? (
                <div
                  className={`relative rounded-xl border-2 border-dashed transition-all duration-200 ${
                    isDragging
                      ? "border-purple-400 bg-purple-500/10 scale-[1.01]"
                      : fileError
                        ? "border-red-500/30 bg-red-500/5"
                        : "border-purple-500/15 hover:border-purple-500/30 hover:bg-purple-500/5"
                  }`}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <label className="flex cursor-pointer flex-col items-center gap-4 px-8 py-12">
                    <div
                      className={`rounded-2xl p-4 transition-colors ${isDragging ? "bg-purple-500/15" : "bg-purple-500/5"}`}
                    >
                      <FileUp
                        className={`h-10 w-10 transition-colors ${isDragging ? "text-purple-300" : "text-purple-300/30"}`}
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-purple-200">
                        {isDragging
                          ? "Drop your file here"
                          : "Drop a file here, or click to browse"}
                      </p>
                      <p className="mt-1.5 text-xs text-purple-300/30">
                        Supports PDF, DOCX, TXT, RTF, and HTML — up to 25 MB
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ACCEPTED_EXTENSIONS}
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
              ) : (
                <div className="flex gap-5">
                  {/* Thumbnail */}
                  <div className="shrink-0">
                    {isPdf ? (
                      <PdfThumbnail file={file} />
                    ) : (
                      <div className="flex h-[120px] w-[90px] items-center justify-center rounded-lg border border-purple-500/10 bg-[#0b0a1c]">
                        <span className="text-3xl">
                          {fileFormat?.icon ?? "📄"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* File info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {file.name}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          {fileFormat && (
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${fileFormat.color}`}
                            >
                              {fileFormat.label}
                            </span>
                          )}
                          <span className="text-xs text-purple-300/30">
                            {formatFileSize(file.size)}
                          </span>
                          <span className="text-purple-500/20">·</span>
                          <span className="text-xs text-purple-300/30">
                            <Clock className="inline h-3 w-3 mr-0.5 -mt-px" />
                            {new Date(file.lastModified).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={removeFile}
                        className="shrink-0 rounded-lg p-1.5 text-purple-300/30 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                        title="Remove file"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Mode detection badge */}
                    <div
                      className={`mt-4 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        isPdf
                          ? "border-blue-500/20 bg-blue-500/5 text-blue-300"
                          : "border-indigo-500/20 bg-indigo-500/5 text-indigo-300"
                      }`}
                    >
                      {isPdf ? (
                        <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                      ) : (
                        <PenTool className="h-3.5 w-3.5 flex-shrink-0" />
                      )}
                      <span>
                        Opens in{" "}
                        <strong>
                          {isPdf ? "PDF Overlay" : "Visual Builder"}
                        </strong>{" "}
                        mode
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-3 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                    >
                      Replace with different file
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ACCEPTED_EXTENSIONS}
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                </div>
              )}

              {fileError && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-sm text-red-400">
                  <X className="h-4 w-4 flex-shrink-0" />
                  {fileError}
                </div>
              )}
            </div>
          </div>

          {/* Template Details */}
          <div className="rounded-2xl border border-purple-500/10 bg-[#0f0e22] overflow-hidden">
            <div className="border-b border-purple-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10">
                  <FileType className="h-4 w-4 text-purple-400" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Template Details
                  </h2>
                  <p className="text-xs text-purple-300/30">
                    Name and describe your template
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <Input
                label="Template Name"
                placeholder="e.g. Master Services Agreement v2"
                error={errors.name?.message}
                {...register("name")}
              />
              <div>
                <label className="mb-1.5 block text-sm font-medium text-purple-200">
                  Description{" "}
                  <span className="font-normal text-purple-300/30">
                    (optional)
                  </span>
                </label>
                <textarea
                  className="block w-full rounded-xl border border-purple-500/20 bg-transparent px-4 py-3 text-sm text-purple-100 shadow-sm placeholder:text-purple-300/25 focus:border-purple-500/40 focus:outline-none focus:ring-1 focus:ring-purple-500/30 transition-colors"
                  rows={3}
                  placeholder="Describe the purpose of this template..."
                  {...register("description")}
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" type="button" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              type="submit"
              loading={importMutation.isPending}
              disabled={!file}
              className="min-w-[180px]"
            >
              {importMutation.isPending ? "Importing..." : "Import & Continue"}
              {!importMutation.isPending && <ArrowRight className="h-4 w-4" />}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  // ===== Create from Scratch Form =====
  return (
    <div className="mx-auto max-w-3xl animate-in fade-in duration-300">
      <StepIndicator steps={steps} current={currentStep} />

      <button
        type="button"
        onClick={handleBack}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-purple-300/40 hover:text-purple-200 transition-colors group"
      >
        <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
        Back to creation options
      </button>

      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Create from Scratch
        </h1>
        <p className="mt-1.5 text-sm text-purple-300/40 leading-relaxed">
          Choose a starting point, name your template, and jump into the visual
          builder.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmitScratch)} className="space-y-8">
        {/* Category Selection */}
        <div className="rounded-2xl border border-purple-500/10 bg-[#0f0e22] overflow-hidden">
          <div className="border-b border-purple-500/10 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10">
                <Layers className="h-4 w-4 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Template Type
                </h2>
                <p className="text-xs text-purple-300/30">
                  Select a category to get started
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-3 gap-2.5">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition-all duration-150 ${
                    selectedCategory === cat.id
                      ? "border-purple-500/40 bg-purple-500/10 ring-1 ring-purple-500/20"
                      : "border-purple-500/10 hover:border-purple-500/20 hover:bg-purple-500/5"
                  }`}
                >
                  <span className="text-2xl">{cat.icon}</span>
                  <span
                    className={`text-xs font-semibold ${selectedCategory === cat.id ? "text-purple-200" : "text-purple-300/50"}`}
                  >
                    {cat.label}
                  </span>
                  <span className="text-[10px] leading-tight text-purple-300/25 line-clamp-2">
                    {cat.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Template Details */}
        <div className="rounded-2xl border border-purple-500/10 bg-[#0f0e22] overflow-hidden">
          <div className="border-b border-purple-500/10 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10">
                <FileType className="h-4 w-4 text-purple-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Template Details
                </h2>
                <p className="text-xs text-purple-300/30">
                  Name and describe your template
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <Input
              label="Template Name"
              placeholder="e.g. Non-Disclosure Agreement"
              error={errors.name?.message}
              {...register("name")}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-purple-200">
                Description{" "}
                <span className="font-normal text-purple-300/30">
                  (optional)
                </span>
              </label>
              <textarea
                className="block w-full rounded-xl border border-purple-500/20 bg-transparent px-4 py-3 text-sm text-purple-100 shadow-sm placeholder:text-purple-300/25 focus:border-purple-500/40 focus:outline-none focus:ring-1 focus:ring-purple-500/30 transition-colors"
                rows={3}
                placeholder="Describe the purpose of this template..."
                {...register("description")}
              />
            </div>
          </div>
        </div>

        {/* Builder Mode Info */}
        <div className="flex items-start gap-3 rounded-xl border border-indigo-500/15 bg-indigo-500/5 px-5 py-4">
          <PenTool className="h-5 w-5 mt-0.5 text-indigo-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-indigo-300">
              Visual Builder Mode
            </p>
            <p className="mt-0.5 text-xs text-indigo-300/50 leading-relaxed">
              Your template will open in the visual builder where you can design
              content, add headers and footers, drag-and-drop signing fields,
              and configure recipients.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" type="button" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <Button
            type="submit"
            loading={scratchMutation.isPending}
            className="min-w-[180px]"
          >
            {scratchMutation.isPending
              ? "Creating..."
              : "Create & Open Builder"}
            {!scratchMutation.isPending && <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      </form>
    </div>
  );
}
