import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { templatesApi, tenantsApi } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import * as pdfjsLib from "pdfjs-dist";
import {
  Type,
  PenTool,
  Calendar,
  User,
  Mail,
  Building2,
  Briefcase,
  CheckSquare,
  ChevronDown,
  Hash,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Save,
  Upload,
  Eye,
  GripVertical,
  Trash2,
  Edit3,
  Braces,
} from "lucide-react";
import {
  HEADER_PRESETS,
  FOOTER_PRESETS,
  HeaderConfig,
  FooterConfig,
  migrateHeaderConfig,
  migrateFooterConfig,
} from "./header-footer-presets";
import FooterBuilder from "./FooterBuilder";
import HeaderFooterPreview from "./HeaderFooterPreview";
import { sanitizeBuilderHtml } from "@/lib/sanitize-html";
import {
  paginateContent,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  resolveZoneHeights,
} from "@/lib/pagination-engine";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

// ===== Types =====
interface TemplateField {
  id?: string;
  localId: string;
  pageNumber: number;
  fieldType: string;
  label: string;
  recipientRole: string;
  required: boolean;
  normalizedX: number;
  normalizedY: number;
  normalizedWidth: number;
  normalizedHeight: number;
  defaultValue: string;
  placeholder: string;
  variableKey: string;
  validationRules: Record<string, unknown> | null;
  tabOrder: number;
}

interface PageMeta {
  pageNumber: number;
  width: number;
  height: number;
}

interface TemplateComponentDraft {
  localId: string;
  name: string;
  componentType: string;
  key: string;
  pageNumber: string;
  orderIndex: string;
  configText: string;
}

interface TemplateMergeFieldDraft {
  localId: string;
  key: string;
  label: string;
  scope: string;
  required: boolean;
  sampleValue: string;
  fallbackValue: string;
  configText: string;
}

const FIELD_TYPES = [
  {
    type: "SIGNATURE",
    label: "Signature",
    icon: <PenTool className="h-4 w-4" />,
  },
  { type: "INITIALS", label: "Initials", icon: <Edit3 className="h-4 w-4" /> },
  { type: "TEXT", label: "Text", icon: <Type className="h-4 w-4" /> },
  {
    type: "DATE_SIGNED",
    label: "Date",
    icon: <Calendar className="h-4 w-4" />,
  },
  { type: "FULL_NAME", label: "Name", icon: <User className="h-4 w-4" /> },
  { type: "EMAIL", label: "Email", icon: <Mail className="h-4 w-4" /> },
  {
    type: "COMPANY",
    label: "Company",
    icon: <Building2 className="h-4 w-4" />,
  },
  { type: "TITLE", label: "Title", icon: <Briefcase className="h-4 w-4" /> },
  {
    type: "CHECKBOX",
    label: "Checkbox",
    icon: <CheckSquare className="h-4 w-4" />,
  },
  {
    type: "DROPDOWN",
    label: "Dropdown",
    icon: <ChevronDown className="h-4 w-4" />,
  },
  { type: "NUMBER", label: "Number", icon: <Hash className="h-4 w-4" /> },
  {
    type: "VARIABLE",
    label: "Variable",
    icon: <Braces className="h-4 w-4" />,
  },
];

const DEFAULT_FIELD_SIZE: Record<string, { w: number; h: number }> = {
  SIGNATURE: { w: 0.2, h: 0.06 },
  INITIALS: { w: 0.1, h: 0.05 },
  TEXT: { w: 0.2, h: 0.035 },
  DATE_SIGNED: { w: 0.15, h: 0.035 },
  FULL_NAME: { w: 0.2, h: 0.035 },
  EMAIL: { w: 0.2, h: 0.035 },
  COMPANY: { w: 0.2, h: 0.035 },
  TITLE: { w: 0.15, h: 0.035 },
  CHECKBOX: { w: 0.025, h: 0.025 },
  DROPDOWN: { w: 0.2, h: 0.035 },
  NUMBER: { w: 0.12, h: 0.035 },
  VARIABLE: { w: 0.2, h: 0.035 },
};

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const BUILDER_PAGE_META: PageMeta = { pageNumber: 1, width: 595, height: 842 };

const SIGNER_ROLES = [
  {
    value: "signer_1",
    label: "Signer 1",
    border: "border-blue-400",
    bg: "bg-blue-500/10/70",
    badge: "bg-blue-500",
    text: "text-blue-400",
    abbr: "S1",
  },
  {
    value: "signer_2",
    label: "Signer 2",
    border: "border-green-400",
    bg: "bg-emerald-500/10/70",
    badge: "bg-emerald-500/100",
    text: "text-emerald-400",
    abbr: "S2",
  },
  {
    value: "signer_3",
    label: "Signer 3",
    border: "border-purple-400",
    bg: "bg-purple-500/10/70",
    badge: "bg-purple-500/100",
    text: "text-purple-400",
    abbr: "S3",
  },
  {
    value: "approver_1",
    label: "Approver 1",
    border: "border-orange-400",
    bg: "bg-orange-50/70",
    badge: "bg-orange-500",
    text: "text-orange-700",
    abbr: "A1",
  },
];

function getRoleStyle(role: string) {
  return (
    SIGNER_ROLES.find((r) => r.value === role) ?? {
      value: role,
      label: role,
      border: "border-gray-400",
      bg: "bg-[#13112a]/70",
      badge: "bg-[#13112a]0",
      text: "text-purple-200",
      abbr: role.slice(0, 2).toUpperCase(),
    }
  );
}

let localIdCounter = 0;
function nextLocalId() {
  return `local_${++localIdCounter}`;
}

let draftIdCounter = 0;
function nextDraftId() {
  return `draft_${++draftIdCounter}`;
}

export default function TemplateEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // State
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageMetas, setPageMetas] = useState<PageMeta[]>([]);
  const [zoom, setZoom] = useState(1);
  const [fields, setFields] = useState<TemplateField[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [activeToolType, setActiveToolType] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [renderingMode, setRenderingMode] = useState("PDF_OVERLAY");
  const [documentTitle, setDocumentTitle] = useState("");
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>({
    enabled: false,
    mode: "preset",
  });
  const [footerConfig, setFooterConfig] = useState<FooterConfig>({
    enabled: false,
    mode: "preset",
  });
  const [components, setComponents] = useState<TemplateComponentDraft[]>([]);
  const [mergeFields, setMergeFields] = useState<TemplateMergeFieldDraft[]>([]);
  const [builderHtml, setBuilderHtml] = useState("");
  const [margins, setMargins] = useState({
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
  const [marginPreset, setMarginPreset] = useState<
    "normal" | "narrow" | "wide" | "custom"
  >("normal");
  const [activeSignerRole, setActiveSignerRole] = useState("signer_1");
  const [showAllSigners, setShowAllSigners] = useState(false);

  // Drag state
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Resize state
  const [resizing, setResizing] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const builderTextareaRef = useRef<HTMLTextAreaElement>(null);
  const builderContentRef = useRef<HTMLDivElement>(null);
  const builderMeasureRef = useRef<HTMLDivElement>(null);

  // ===== Formatting helpers =====
  const insertHtmlTag = useCallback(
    (tag: string, isList?: boolean) => {
      const ta = builderTextareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = builderHtml.substring(start, end);
      let replacement = "";

      if (tag === "hr") {
        replacement = "<hr />\n";
      } else if (tag === "img") {
        replacement = '<img src="" alt="' + (selected || "image") + '" />';
      } else if (tag === "a") {
        replacement = '<a href="#">' + (selected || "link text") + "</a>";
      } else if (tag === "table") {
        replacement =
          "<table>\n  <thead>\n    <tr>\n      <th>Header</th>\n      <th>Header</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Cell</td>\n      <td>Cell</td>\n    </tr>\n  </tbody>\n</table>";
      } else if (isList) {
        const items = selected
          ? selected
              .split("\n")
              .map((l) => `  <li>${l}</li>`)
              .join("\n")
          : "  <li>Item</li>";
        replacement = `<${tag}>\n${items}\n</${tag}>`;
      } else {
        replacement = `<${tag}>${selected || ""}</${tag}>`;
      }

      const newHtml =
        builderHtml.substring(0, start) +
        replacement +
        builderHtml.substring(end);
      setBuilderHtml(newHtml);
      setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(
          start + replacement.length,
          start + replacement.length,
        );
      }, 0);
    },
    [builderHtml],
  );

  const wrapWithDiv = useCallback(
    (style: string) => {
      const ta = builderTextareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = builderHtml.substring(start, end) || "content";
      const replacement = `<div style="${style}">${selected}</div>`;
      const newHtml =
        builderHtml.substring(0, start) +
        replacement +
        builderHtml.substring(end);
      setBuilderHtml(newHtml);
      setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(
          start + replacement.length,
          start + replacement.length,
        );
      }, 0);
    },
    [builderHtml],
  );

  const wrapWithSpanStyle = useCallback(
    (style: string) => {
      const ta = builderTextareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = builderHtml.substring(start, end);
      if (!selected) return;
      const replacement = `<span style="${style}">${selected}</span>`;
      const newHtml =
        builderHtml.substring(0, start) +
        replacement +
        builderHtml.substring(end);
      setBuilderHtml(newHtml);
      setTimeout(() => {
        ta.focus();
        ta.setSelectionRange(
          start + replacement.length,
          start + replacement.length,
        );
      }, 0);
    },
    [builderHtml],
  );

  // Queries
  const templateQuery = useQuery({
    queryKey: ["template", id],
    queryFn: () => templatesApi.getById(id!),
    enabled: !!id,
  });

  const tenantQuery = useQuery({
    queryKey: ["tenant", "current"],
    queryFn: () => tenantsApi.getCurrent(),
    staleTime: 5 * 60 * 1000,
  });
  const tenantLogoUrl =
    (tenantQuery.data?.branding?.logoUrl as string) || undefined;

  const template = templateQuery.data;
  const latestVersion = template?.versions?.[0];

  // Load version fields
  useEffect(() => {
    if (!latestVersion) return;
    setVersionId(latestVersion.id);
    setRenderingMode((latestVersion.renderingMode as string) || "PDF_OVERLAY");

    const headerConfig =
      (latestVersion.headerConfig as Record<string, unknown> | null) || null;
    const footerConfig =
      (latestVersion.footerConfig as Record<string, unknown> | null) || null;
    const layoutConfig =
      (latestVersion.layoutConfig as Record<string, unknown> | null) || null;

    setDocumentTitle(String(layoutConfig?.documentTitle ?? ""));
    // Load margins from layoutConfig, default to 32px all sides
    const savedMargins = layoutConfig?.margins as
      | Record<string, number>
      | undefined;
    if (savedMargins && typeof savedMargins.top === "number") {
      setMargins({
        top: savedMargins.top,
        right: savedMargins.right,
        bottom: savedMargins.bottom,
        left: savedMargins.left,
      });
      const preset = (layoutConfig?.marginPreset as string) || "custom";
      setMarginPreset(preset as "normal" | "narrow" | "wide" | "custom");
    } else {
      setMargins({ top: 20, right: 20, bottom: 20, left: 20 });
      setMarginPreset("normal");
    }
    setHeaderConfig(migrateHeaderConfig(headerConfig));
    setFooterConfig(migrateFooterConfig(footerConfig));
    setBuilderHtml(
      String((latestVersion as Record<string, unknown>).builderHtml ?? ""),
    );

    // Detect pre-paginated content (.page class divs).
    // When content has .page wrappers with their own padding, disable system
    // margins to avoid double padding.
    const rawHtml = String(
      (latestVersion as Record<string, unknown>).builderHtml ?? "",
    );
    if (/<div[^>]*class=["'][^"']*\bpage\b/i.test(rawHtml)) {
      setMargins({ top: 0, right: 0, bottom: 0, left: 0 });
    }

    setComponents(
      (
        (latestVersion.components as Record<string, unknown>[] | undefined) ??
        []
      ).map((component, index) => ({
        localId: nextDraftId(),
        name: String(component.name ?? ""),
        componentType: String(component.componentType ?? "TEXT_BLOCK"),
        key: String(component.key ?? ""),
        pageNumber:
          component.pageNumber == null ? "" : String(component.pageNumber),
        orderIndex: String(component.orderIndex ?? index),
        configText: JSON.stringify(component.config ?? {}, null, 2),
      })),
    );
    setMergeFields(
      (
        (latestVersion.mergeFields as Record<string, unknown>[] | undefined) ??
        []
      ).map((mergeField) => ({
        localId: nextDraftId(),
        key: String(mergeField.key ?? ""),
        label: String(mergeField.label ?? ""),
        scope: String(mergeField.scope ?? "CUSTOM"),
        required: Boolean(mergeField.required),
        sampleValue: String(mergeField.sampleValue ?? ""),
        fallbackValue: String(mergeField.fallbackValue ?? ""),
        configText: JSON.stringify(mergeField.config ?? {}, null, 2),
      })),
    );

    if (latestVersion.fields) {
      setFields(
        latestVersion.fields.map((f: Record<string, unknown>) => ({
          ...f,
          localId: (f.id as string) || nextLocalId(),
          label: (f.label as string) || "",
          recipientRole: (f.recipientRole as string) || "signer_1",
          required: f.required !== false,
          defaultValue: (f.defaultValue as string) || "",
          placeholder: (f.placeholder as string) || "",
          variableKey: (f.variableKey as string) || "",
          validationRules:
            (f.validationRules as Record<string, unknown>) || null,
          tabOrder: (f.tabOrder as number) || 0,
        })),
      );
    }
  }, [latestVersion]);

  // Load PDF
  useEffect(() => {
    if (!latestVersion?.documentAsset) return;
    const url = `/api/v1/document-assets/${latestVersion.documentAssetId}/download`;
    const token = localStorage.getItem("accessToken");
    pdfjsLib
      .getDocument({
        url,
        httpHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      .promise.then((doc) => {
        setPdfDoc(doc);
        setTotalPages(doc.numPages);

        // Get page dimensions
        const metas: PageMeta[] = [];
        const promises = [];
        for (let i = 1; i <= doc.numPages; i++) {
          promises.push(
            doc.getPage(i).then((page) => {
              const vp = page.getViewport({ scale: 1 });
              metas.push({ pageNumber: i, width: vp.width, height: vp.height });
            }),
          );
        }
        Promise.all(promises).then(() => {
          metas.sort((a, b) => a.pageNumber - b.pageNumber);
          setPageMetas(metas);
        });
      });
  }, [latestVersion]);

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
  useEffect(() => {
    if (renderingMode !== "BUILDER" || !builderHtml) return;
    setPdfDoc(null);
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

    // ── Step 2: Wait for stylesheet <link>s to load ──
    const stylesheetPromises = stylesheetLinks.map(
      (link) =>
        new Promise<void>((resolve) => {
          link.addEventListener("load", () => resolve(), { once: true });
          link.addEventListener("error", () => resolve(), { once: true });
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
          const el = builderMeasureRef.current || builderContentRef.current;
          if (!el) return;

          // Use shared pagination engine
          const { headerZone, footerZone } = resolveZoneHeights(
            headerConfig,
            footerConfig,
          );
          const result = paginateContent(el, {
            headerEnabled: headerConfig.enabled,
            footerEnabled: footerConfig.enabled,
            margins,
            headerZone,
            footerZone,
          });

          // For page-aware content, zero out margins (avoids double padding)
          if (result.hasPageDivs) {
            if (
              margins.top !== 0 ||
              margins.right !== 0 ||
              margins.bottom !== 0 ||
              margins.left !== 0
            ) {
              setMargins({ top: 0, right: 0, bottom: 0, left: 0 });
            }
          }

          setPageOffsets(result.offsets);
          setPageClips(result.clips);
          const numPages = result.pageCount;

          console.log(
            "[TemplateEditPage] %s: %d pages, offsets=%s",
            result.hasPageDivs ? "page-aware" : "element-level",
            numPages,
            JSON.stringify(result.offsets),
          );

          const metas: PageMeta[] = [];
          for (let i = 1; i <= numPages; i++) {
            metas.push({
              pageNumber: i,
              width: BUILDER_PAGE_META.width,
              height: PAGE_HEIGHT,
            });
          }

          setTotalPages(numPages);
          setPageMetas(metas);
          if (currentPage > numPages) setCurrentPage(numPages);
        }, 3);
      });
    });

    return () => {
      cancelled = true;
      injected.forEach((el) => el.remove());
    };
  }, [
    renderingMode,
    builderHtml,
    margins.top,
    margins.bottom,
    margins.left,
    margins.right,
    headerConfig.enabled,
    footerConfig.enabled,
    headerConfig.zoneHeight,
    footerConfig.zoneHeight,
  ]);

  // Render current page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale: zoom });
      const canvas = canvasRef.current!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d")!;
      page.render({ canvasContext: ctx, viewport });
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom]);

  const currentPageMeta =
    pageMetas[currentPage - 1] ||
    (renderingMode === "BUILDER" ? BUILDER_PAGE_META : undefined);

  // ===== Field placement =====
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      !activeToolType ||
      !overlayRef.current ||
      !currentPageMeta ||
      previewMode
    )
      return;

    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const displayWidth = currentPageMeta.width * zoom;
    const displayHeight = currentPageMeta.height * zoom;

    const normalizedX = x / displayWidth;
    const normalizedY = y / displayHeight;

    const defaults = DEFAULT_FIELD_SIZE[activeToolType] || { w: 0.2, h: 0.04 };

    const newField: TemplateField = {
      localId: nextLocalId(),
      pageNumber: currentPage,
      fieldType: activeToolType,
      label: activeToolType.replace(/_/g, " ").toLowerCase(),
      recipientRole: activeSignerRole,
      required: activeToolType === "VARIABLE" ? false : true,
      normalizedX: Math.max(0, Math.min(normalizedX, 1 - defaults.w)),
      normalizedY: Math.max(0, Math.min(normalizedY, 1 - defaults.h)),
      normalizedWidth: defaults.w,
      normalizedHeight: defaults.h,
      defaultValue: "",
      placeholder: "",
      variableKey: "",
      validationRules: null,
      tabOrder: fields.length,
    };

    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(newField.localId);
    setActiveToolType(null);
  };

  // ===== Drag handling =====
  const handleFieldMouseDown = (e: React.MouseEvent, fieldId: string) => {
    if (previewMode) return;
    e.stopPropagation();
    setSelectedFieldId(fieldId);

    const field = fields.find((f) => f.localId === fieldId);
    if (!field || !overlayRef.current || !currentPageMeta) return;

    const rect = overlayRef.current.getBoundingClientRect();
    const displayX = field.normalizedX * currentPageMeta.width * zoom;
    const displayY = field.normalizedY * currentPageMeta.height * zoom;

    setDragOffset({
      x: e.clientX - rect.left - displayX,
      y: e.clientY - rect.top - displayY,
    });
    setDragging(fieldId);
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!overlayRef.current || !currentPageMeta) return;
      const rect = overlayRef.current.getBoundingClientRect();

      if (dragging) {
        const x = e.clientX - rect.left - dragOffset.x;
        const y = e.clientY - rect.top - dragOffset.y;
        const displayWidth = currentPageMeta.width * zoom;
        const displayHeight = currentPageMeta.height * zoom;

        setFields((prev) =>
          prev.map((f) =>
            f.localId === dragging
              ? {
                  ...f,
                  normalizedX: Math.max(
                    0,
                    Math.min(x / displayWidth, 1 - f.normalizedWidth),
                  ),
                  normalizedY: Math.max(
                    0,
                    Math.min(y / displayHeight, 1 - f.normalizedHeight),
                  ),
                }
              : f,
          ),
        );
      }

      if (resizing) {
        const field = fields.find((f) => f.localId === resizing);
        if (!field) return;
        const displayWidth = currentPageMeta.width * zoom;
        const displayHeight = currentPageMeta.height * zoom;
        const fieldScreenX = field.normalizedX * displayWidth;
        const fieldScreenY = field.normalizedY * displayHeight;
        const newW = (e.clientX - rect.left - fieldScreenX) / displayWidth;
        const newH = (e.clientY - rect.top - fieldScreenY) / displayHeight;

        setFields((prev) =>
          prev.map((f) =>
            f.localId === resizing
              ? {
                  ...f,
                  normalizedWidth: Math.max(
                    0.02,
                    Math.min(newW, 1 - f.normalizedX),
                  ),
                  normalizedHeight: Math.max(
                    0.015,
                    Math.min(newH, 1 - f.normalizedY),
                  ),
                }
              : f,
          ),
        );
      }
    },
    [dragging, resizing, dragOffset, currentPageMeta, zoom, fields],
  );

  const handleMouseUp = () => {
    setDragging(null);
    setResizing(null);
  };

  // ===== Field updates =====
  const selectedField = fields.find((f) => f.localId === selectedFieldId);

  const updateField = (localId: string, updates: Partial<TemplateField>) => {
    setFields((prev) =>
      prev.map((f) => (f.localId === localId ? { ...f, ...updates } : f)),
    );
  };

  const deleteField = (localId: string) => {
    setFields((prev) => prev.filter((f) => f.localId !== localId));
    if (selectedFieldId === localId) setSelectedFieldId(null);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!selectedFieldId || previewMode) return;

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      const isTypingTarget =
        tagName === "input" ||
        tagName === "textarea" ||
        target?.isContentEditable;

      if (isTypingTarget) return;

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteField(selectedFieldId);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedFieldId, previewMode]);

  // ===== Save =====
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!versionId) throw new Error("No version");

      // For BUILDER mode, also save the builderHtml alongside fields
      if (renderingMode === "BUILDER" && builderHtml) {
        await templatesApi.updateVersionConfig(id!, versionId, {
          renderingMode,
          builderHtml,
          headerConfig: headerConfig as unknown as Record<string, unknown>,
          footerConfig: footerConfig as unknown as Record<string, unknown>,
          layoutConfig: {
            documentTitle: documentTitle.trim(),
            margins,
            marginPreset,
          },
        });
      }

      const payload = fields.map((f) => ({
        id: f.id,
        pageNumber: f.pageNumber,
        fieldType: f.fieldType,
        label: f.label,
        recipientRole: f.recipientRole,
        required: f.required,
        normalizedX: f.normalizedX,
        normalizedY: f.normalizedY,
        normalizedWidth: f.normalizedWidth,
        normalizedHeight: f.normalizedHeight,
        x: f.normalizedX * (currentPageMeta?.width ?? 612),
        y: f.normalizedY * (currentPageMeta?.height ?? 792),
        width: f.normalizedWidth * (currentPageMeta?.width ?? 612),
        height: f.normalizedHeight * (currentPageMeta?.height ?? 792),
        defaultValue: f.defaultValue || undefined,
        placeholder: f.placeholder || undefined,
        variableKey:
          f.fieldType === "VARIABLE" && f.variableKey
            ? f.variableKey
            : undefined,
        validationRules: f.validationRules,
        tabOrder: f.tabOrder,
      }));
      return templatesApi.updateFields(id!, versionId, payload);
    },
    onSuccess: () => {
      toast("Fields saved", "success");
      queryClient.invalidateQueries({ queryKey: ["template", id] });
    },
    onError: () => toast("Failed to save fields", "error"),
  });

  const configMutation = useMutation({
    mutationFn: () => {
      if (!versionId) throw new Error("No version");

      const parsedComponents = components
        .filter((component) => component.name.trim())
        .map((component, index) => ({
          name: component.name.trim(),
          componentType: component.componentType,
          key: component.key.trim() || undefined,
          pageNumber: component.pageNumber
            ? Number(component.pageNumber)
            : undefined,
          orderIndex: component.orderIndex
            ? Number(component.orderIndex)
            : index,
          config: component.configText.trim()
            ? JSON.parse(component.configText)
            : {},
        }));

      const parsedMergeFields = mergeFields
        .filter(
          (mergeField) => mergeField.key.trim() && mergeField.label.trim(),
        )
        .map((mergeField) => ({
          key: mergeField.key.trim(),
          label: mergeField.label.trim(),
          scope: mergeField.scope,
          required: mergeField.required,
          sampleValue: mergeField.sampleValue.trim() || undefined,
          fallbackValue: mergeField.fallbackValue.trim() || undefined,
          config: mergeField.configText.trim()
            ? JSON.parse(mergeField.configText)
            : {},
        }));

      return templatesApi.updateVersionConfig(id!, versionId, {
        renderingMode,
        headerConfig: headerConfig as unknown as Record<string, unknown>,
        footerConfig: footerConfig as unknown as Record<string, unknown>,
        layoutConfig: {
          documentTitle: documentTitle.trim(),
          margins,
          marginPreset,
        },
        components: parsedComponents,
        mergeFields: parsedMergeFields,
        builderHtml: renderingMode === "BUILDER" ? builderHtml : undefined,
      });
    },
    onSuccess: () => {
      toast("Layout configuration saved", "success");
      queryClient.invalidateQueries({ queryKey: ["template", id] });
    },
    onError: () => toast("Failed to save layout configuration", "error"),
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!versionId) throw new Error("No version");

      // Auto-save everything before publishing
      if (renderingMode === "BUILDER" && builderHtml) {
        await templatesApi.updateVersionConfig(id!, versionId, {
          renderingMode,
          builderHtml,
          headerConfig: headerConfig as unknown as Record<string, unknown>,
          footerConfig: footerConfig as unknown as Record<string, unknown>,
          layoutConfig: {
            documentTitle: documentTitle.trim(),
            margins,
            marginPreset,
          },
        });
      }

      // Save fields
      const payload = fields.map((f) => ({
        id: f.id,
        pageNumber: f.pageNumber,
        fieldType: f.fieldType,
        label: f.label,
        recipientRole: f.recipientRole,
        required: f.required,
        normalizedX: f.normalizedX,
        normalizedY: f.normalizedY,
        normalizedWidth: f.normalizedWidth,
        normalizedHeight: f.normalizedHeight,
        x: f.normalizedX * (currentPageMeta?.width ?? 612),
        y: f.normalizedY * (currentPageMeta?.height ?? 792),
        width: f.normalizedWidth * (currentPageMeta?.width ?? 612),
        height: f.normalizedHeight * (currentPageMeta?.height ?? 792),
        defaultValue: f.defaultValue || undefined,
        placeholder: f.placeholder || undefined,
        variableKey:
          f.fieldType === "VARIABLE" && f.variableKey
            ? f.variableKey
            : undefined,
        validationRules: f.validationRules,
        tabOrder: f.tabOrder,
      }));
      await templatesApi.updateFields(id!, versionId, payload);

      return templatesApi.publish(id!);
    },
    onSuccess: () => {
      toast("Template published", "success");
      navigate(`/templates/${id}`);
    },
    onError: () => toast("Failed to publish", "error"),
  });

  // ===== Zoom =====
  const zoomIn = () =>
    setZoom(
      (z) =>
        ZOOM_LEVELS[
          Math.min(ZOOM_LEVELS.indexOf(z) + 1, ZOOM_LEVELS.length - 1)
        ] ?? z,
    );
  const zoomOut = () =>
    setZoom((z) => ZOOM_LEVELS[Math.max(ZOOM_LEVELS.indexOf(z) - 1, 0)] ?? z);

  const addComponent = () => {
    setComponents((prev) => [
      ...prev,
      {
        localId: nextDraftId(),
        name: "",
        componentType: "TEXT_BLOCK",
        key: "",
        pageNumber: "",
        orderIndex: String(prev.length),
        configText: '{\n  "text": ""\n}',
      },
    ]);
  };

  const updateComponent = (
    localId: string,
    updates: Partial<TemplateComponentDraft>,
  ) => {
    setComponents((prev) =>
      prev.map((component) =>
        component.localId === localId
          ? { ...component, ...updates }
          : component,
      ),
    );
  };

  const removeComponent = (localId: string) => {
    setComponents((prev) =>
      prev.filter((component) => component.localId !== localId),
    );
  };

  const addMergeField = () => {
    setMergeFields((prev) => [
      ...prev,
      {
        localId: nextDraftId(),
        key: "",
        label: "",
        scope: "CUSTOM",
        required: false,
        sampleValue: "",
        fallbackValue: "",
        configText: "{}",
      },
    ]);
  };

  const updateMergeField = (
    localId: string,
    updates: Partial<TemplateMergeFieldDraft>,
  ) => {
    setMergeFields((prev) =>
      prev.map((mergeField) =>
        mergeField.localId === localId
          ? { ...mergeField, ...updates }
          : mergeField,
      ),
    );
  };

  const removeMergeField = (localId: string) => {
    setMergeFields((prev) =>
      prev.filter((mergeField) => mergeField.localId !== localId),
    );
  };

  // ===== Render =====
  if (templateQuery.isLoading) return <PageSpinner />;

  const pageFields = fields.filter(
    (f) =>
      f.pageNumber === currentPage &&
      (showAllSigners || f.recipientRole === activeSignerRole),
  );

  const renderFieldBox = (
    field: TemplateField,
    displayW: number,
    displayH: number,
  ) => {
    const left = field.normalizedX * displayW;
    const top = field.normalizedY * displayH;
    const width = field.normalizedWidth * displayW;
    const height = field.normalizedHeight * displayH;
    const isSelected = field.localId === selectedFieldId;
    const roleStyle = getRoleStyle(field.recipientRole);
    const isOtherSigner =
      showAllSigners && field.recipientRole !== activeSignerRole;

    return (
      <div
        key={field.localId}
        className={cn(
          "absolute flex items-center justify-center border text-xs transition-shadow",
          isSelected
            ? "border-primary-500 bg-purple-600/10/70 shadow-md ring-2 ring-[#7c3aed]/300"
            : `${roleStyle.border} ${roleStyle.bg} hover:opacity-90`,
          previewMode && "pointer-events-none",
          isOtherSigner && "pointer-events-none opacity-30",
        )}
        style={{ left, top, width, height }}
        onMouseDown={(e) => handleFieldMouseDown(e, field.localId)}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="truncate px-1 text-[10px] font-medium text-purple-200">
          {field.label || field.fieldType}
        </span>
        <span
          className={cn(
            "absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold text-white",
            isSelected ? "bg-purple-600/100" : roleStyle.badge,
          )}
        >
          {roleStyle.abbr}
        </span>

        {isSelected && !previewMode && (
          <>
            <button
              type="button"
              aria-label="Remove field"
              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow-sm hover:bg-red-600"
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                deleteField(field.localId);
              }}
            >
              <Trash2 className="h-3 w-3" />
            </button>

            <div
              className="absolute -bottom-1 -right-1 h-3 w-3 cursor-se-resize rounded-full bg-purple-600/100"
              onMouseDown={(e) => {
                e.stopPropagation();
                setResizing(field.localId);
              }}
            />
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      {/* Top toolbar */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-purple-500/10 bg-white dark:bg-[#0f0e22] px-4 py-2">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/templates/${id}`)}
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </Button>
          <span className="text-sm font-medium text-gray-700 dark:text-purple-200">
            {template?.name}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPreviewMode(!previewMode)}
          >
            <Eye className="h-4 w-4" /> {previewMode ? "Edit" : "Preview"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => configMutation.mutate()}
            loading={configMutation.isPending}
          >
            <Save className="h-4 w-4" /> Save Layout
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
          >
            <Save className="h-4 w-4" /> Save
          </Button>
          <Button
            size="sm"
            onClick={() => publishMutation.mutate()}
            loading={publishMutation.isPending}
          >
            <Upload className="h-4 w-4" /> Publish
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left toolbar — field types */}
        {!previewMode && (
          <div className="w-48 shrink-0 overflow-y-auto border-r border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0f0e22] p-2">
            {/* Active signer selector */}
            <div className="mb-3 px-1">
              <p className="mb-1 px-1 text-xs font-semibold uppercase text-gray-500 dark:text-purple-300/40">
                Placing fields for
              </p>
              <div className="space-y-1">
                {SIGNER_ROLES.map((role) => {
                  const count = fields.filter(
                    (f) => f.recipientRole === role.value,
                  ).length;
                  return (
                    <button
                      key={role.value}
                      type="button"
                      onClick={() => setActiveSignerRole(role.value)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                        activeSignerRole === role.value
                          ? `${role.bg} ${role.text} ring-1 ring-inset ${role.border}`
                          : "text-gray-600 dark:text-purple-300/40 hover:bg-gray-100 dark:hover:bg-[#13112a]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold text-white",
                          role.badge,
                        )}
                      >
                        {role.abbr}
                      </span>
                      {role.label}
                      {count > 0 && (
                        <span className="ml-auto rounded-full bg-[#0f0e22]/[0.08] px-1.5 text-[10px] text-purple-300/50">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <label className="mt-2 flex cursor-pointer items-center gap-1.5 px-1 text-[11px] text-gray-500 dark:text-purple-300/40">
                <input
                  type="checkbox"
                  checked={showAllSigners}
                  onChange={(e) => setShowAllSigners(e.target.checked)}
                  className="h-3 w-3 rounded border-purple-500/20 text-purple-400"
                />
                Show all signers
              </label>
            </div>
            <div className="mb-2 border-t border-gray-200 dark:border-purple-500/10" />
            <p className="mb-2 px-2 text-xs font-semibold uppercase text-gray-500 dark:text-purple-300/40">
              Fields
            </p>
            {FIELD_TYPES.map((ft) => (
              <button
                key={ft.type}
                onClick={() =>
                  setActiveToolType(activeToolType === ft.type ? null : ft.type)
                }
                className={cn(
                  "mb-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  activeToolType === ft.type
                    ? "bg-purple-100 dark:bg-purple-600/15 text-purple-600 dark:text-purple-400"
                    : "text-gray-600 dark:text-purple-300/50 hover:bg-gray-100 dark:hover:bg-[#13112a]",
                )}
              >
                {ft.icon}
                {ft.label}
              </button>
            ))}
          </div>
        )}

        {/* Center — PDF canvas + overlay */}
        <div className="flex flex-1 flex-col overflow-hidden bg-gray-100 dark:bg-purple-500/10">
          {/* Page nav + zoom */}
          <div className="flex items-center justify-center gap-4 border-b border-gray-200 dark:border-purple-500/10 bg-white dark:bg-[#0f0e22] px-4 py-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600 dark:text-purple-300/50">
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
            <div className="mx-4 h-4 w-px bg-gray-300" />
            <Button variant="ghost" size="sm" onClick={zoomOut}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600 dark:text-purple-300/50">
              {Math.round(zoom * 100)}%
            </span>
            <Button variant="ghost" size="sm" onClick={zoomIn}>
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>

          {/* Scrollable canvas / builder area */}
          <div className="flex-1 overflow-auto p-4">
            {renderingMode === "BUILDER" ? (
              /* ===== Builder HTML Editor ===== */
              <div className="mx-auto flex max-w-7xl flex-col gap-4">
                <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2 text-sm text-indigo-700 dark:text-indigo-300">
                  <PenTool className="h-4 w-4 flex-shrink-0" />
                  <span>
                    Builder Mode — select a field on the left, then click on the
                    document page to place it. Edit the HTML source below to
                    change the document content.
                  </span>
                </div>

                <div className="flex gap-4">
                  {/* Left: Live Preview */}
                  <div className="flex-1 min-w-0 overflow-auto rounded-lg border border-gray-200 dark:border-purple-500/10 bg-white dark:bg-[#0b0a1c] p-3">
                    <div className="mb-2 text-xs font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                      Preview
                    </div>
                    {/* Off-screen measurement div — mirrors page card content
                        layout exactly (same width, padding, font classes).
                        height:0 + overflow:hidden prevents it from expanding
                        the parent's scroll area while children still compute
                        offsetTop/offsetHeight for pagination measurement. */}
                    <div
                      aria-hidden
                      style={{
                        position: "relative",
                        width: PAGE_WIDTH,
                        height: 0,
                        overflow: "hidden",
                        pointerEvents: "none",
                      }}
                    >
                      <div
                        ref={builderMeasureRef}
                        className="w-full text-sm text-gray-800 dark:text-purple-100 builder-prose"
                        style={{
                          padding: `0px ${margins.right}px 0px ${margins.left}px`,
                        }}
                        dangerouslySetInnerHTML={{
                          __html: sanitizeBuilderHtml(builderHtml),
                        }}
                      />
                    </div>
                    <div
                      className="relative mx-auto shadow-lg"
                      style={{
                        width: currentPageMeta
                          ? currentPageMeta.width * zoom
                          : undefined,
                        height: currentPageMeta
                          ? currentPageMeta.height * zoom
                          : undefined,
                      }}
                    >
                      <div
                        className="absolute left-0 top-0 overflow-hidden rounded-sm bg-white dark:bg-[#0f0e22]"
                        style={{
                          width: currentPageMeta?.width,
                          height: currentPageMeta?.height,
                          transform: `scale(${zoom})`,
                          transformOrigin: "top left",
                        }}
                      >
                        {/* Content with clip area to enforce top/bottom reserve */}
                        {(() => {
                          const clip = pageClips[currentPage - 1] || {
                            top: margins.top,
                            bottom: margins.bottom,
                          };
                          const hasClip = clip.top > 0 || clip.bottom > 0;
                          let mt: number;
                          if (pageOffsets.length > 0) {
                            mt = -(pageOffsets[currentPage - 1] || 0);
                          } else {
                            const effH =
                              BUILDER_PAGE_META.height - clip.top - clip.bottom;
                            mt = -((currentPage - 1) * effH);
                          }
                          const contentEl = (
                            <div
                              ref={builderContentRef}
                              className="w-full text-sm text-gray-800 dark:text-purple-100 builder-prose"
                              style={{
                                padding: `0px ${margins.right}px 0px ${margins.left}px`,
                                marginTop: mt,
                              }}
                              dangerouslySetInnerHTML={{
                                __html: sanitizeBuilderHtml(builderHtml),
                              }}
                            />
                          );
                          return hasClip ? (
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
                              {contentEl}
                            </div>
                          ) : (
                            contentEl
                          );
                        })()}
                      </div>

                      {/* Header/Footer preview overlay (Builder mode) */}
                      {currentPageMeta && (
                        <HeaderFooterPreview
                          headerConfig={headerConfig}
                          footerConfig={footerConfig}
                          zoom={zoom}
                          pageWidth={currentPageMeta.width}
                          pageHeight={currentPageMeta.height}
                          currentPage={currentPage}
                          totalPages={totalPages}
                        />
                      )}

                      <div
                        ref={overlayRef}
                        className={cn(
                          "absolute inset-0",
                          activeToolType && !previewMode && "cursor-crosshair",
                        )}
                        onClick={(e) => {
                          if (activeToolType) {
                            handleOverlayClick(e);
                            return;
                          }
                          setSelectedFieldId(null);
                        }}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                      >
                        {currentPageMeta &&
                          pageFields.map((field) =>
                            renderFieldBox(
                              field,
                              currentPageMeta.width * zoom,
                              currentPageMeta.height * zoom,
                            ),
                          )}
                      </div>
                    </div>
                  </div>

                  {/* Right: HTML Editor with Formatting Toolbar */}
                  {!previewMode && (
                    <div className="flex-1 min-w-0 flex flex-col rounded-lg border border-gray-200 dark:border-purple-500/10 bg-white dark:bg-[#0b0a1c] overflow-hidden">
                      <div className="px-3 pt-3 pb-1 text-xs font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                        HTML Source
                      </div>
                      {/* Formatting Toolbar */}
                      <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 dark:border-purple-500/10 px-3 py-2">
                        {[
                          {
                            label: "B",
                            tag: "b",
                            title: "Bold",
                            cls: "font-bold",
                          },
                          {
                            label: "I",
                            tag: "i",
                            title: "Italic",
                            cls: "italic",
                          },
                          {
                            label: "U",
                            tag: "u",
                            title: "Underline",
                            cls: "underline",
                          },
                          {
                            label: "S",
                            tag: "s",
                            title: "Strikethrough",
                            cls: "line-through",
                          },
                        ].map((btn) => (
                          <button
                            key={btn.tag}
                            type="button"
                            title={btn.title}
                            onClick={() => insertHtmlTag(btn.tag)}
                            className={`rounded px-2 py-1 text-sm ${btn.cls} text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors`}
                          >
                            {btn.label}
                          </button>
                        ))}
                        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-purple-500/10" />
                        {[
                          { label: "H1", tag: "h1", title: "Heading 1" },
                          { label: "H2", tag: "h2", title: "Heading 2" },
                          { label: "H3", tag: "h3", title: "Heading 3" },
                          { label: "P", tag: "p", title: "Paragraph" },
                        ].map((btn) => (
                          <button
                            key={btn.tag}
                            type="button"
                            title={btn.title}
                            onClick={() => insertHtmlTag(btn.tag)}
                            className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                          >
                            {btn.label}
                          </button>
                        ))}
                        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-purple-500/10" />
                        {[
                          {
                            label: "UL",
                            tag: "ul",
                            title: "Unordered List",
                            wrap: true,
                          },
                          {
                            label: "OL",
                            tag: "ol",
                            title: "Ordered List",
                            wrap: true,
                          },
                        ].map((btn) => (
                          <button
                            key={btn.tag}
                            type="button"
                            title={btn.title}
                            onClick={() => insertHtmlTag(btn.tag, btn.wrap)}
                            className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                          >
                            {btn.label}
                          </button>
                        ))}
                        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-purple-500/10" />
                        {[
                          {
                            label: "⇐",
                            title: "Align Left",
                            style: "text-align: left",
                          },
                          {
                            label: "⇔",
                            title: "Align Center",
                            style: "text-align: center",
                          },
                          {
                            label: "⇒",
                            title: "Align Right",
                            style: "text-align: right",
                          },
                        ].map((btn) => (
                          <button
                            key={btn.style}
                            type="button"
                            title={btn.title}
                            onClick={() => wrapWithDiv(btn.style)}
                            className="rounded px-2 py-1 text-xs text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                          >
                            {btn.label}
                          </button>
                        ))}
                        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-purple-500/10" />
                        <button
                          type="button"
                          title="Insert Link"
                          onClick={() => insertHtmlTag("a")}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          Link
                        </button>
                        <button
                          type="button"
                          title="Insert Image"
                          onClick={() => insertHtmlTag("img")}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          Img
                        </button>
                        <button
                          type="button"
                          title="Insert Table"
                          onClick={() => insertHtmlTag("table")}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          Table
                        </button>
                        <button
                          type="button"
                          title="Horizontal Rule"
                          onClick={() => insertHtmlTag("hr")}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          HR
                        </button>
                        <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-purple-500/10" />
                        {/* Font Family */}
                        <select
                          title="Font Family"
                          onChange={(e) => {
                            if (e.target.value) {
                              wrapWithSpanStyle(
                                `font-family: ${e.target.value}`,
                              );
                              e.target.value = "";
                            }
                          }}
                          className="h-7 rounded border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] px-1 text-xs text-gray-700 dark:text-purple-200 focus:outline-none focus:ring-1 focus:ring-purple-500/50"
                          defaultValue=""
                        >
                          <option value="" disabled>
                            Font
                          </option>
                          {[
                            "Arial, sans-serif",
                            "'Times New Roman', serif",
                            "'Courier New', monospace",
                            "Georgia, serif",
                            "Verdana, sans-serif",
                            "'Trebuchet MS', sans-serif",
                            "Tahoma, sans-serif",
                            "'Lucida Console', monospace",
                            "Impact, sans-serif",
                            "'Comic Sans MS', cursive",
                          ].map((font) => (
                            <option
                              key={font}
                              value={font}
                              style={{ fontFamily: font }}
                            >
                              {font.split(",")[0].replace(/'/g, "")}
                            </option>
                          ))}
                        </select>
                        {/* Font Size */}
                        <select
                          title="Font Size"
                          onChange={(e) => {
                            if (e.target.value) {
                              wrapWithSpanStyle(`font-size: ${e.target.value}`);
                              e.target.value = "";
                            }
                          }}
                          className="h-7 rounded border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] px-1 text-xs text-gray-700 dark:text-purple-200 focus:outline-none focus:ring-1 focus:ring-purple-500/50"
                          defaultValue=""
                        >
                          <option value="" disabled>
                            Size
                          </option>
                          {[
                            "8px",
                            "9px",
                            "10px",
                            "11px",
                            "12px",
                            "14px",
                            "16px",
                            "18px",
                            "20px",
                            "24px",
                            "28px",
                            "32px",
                            "36px",
                            "48px",
                            "64px",
                            "72px",
                          ].map((size) => (
                            <option key={size} value={size}>
                              {size}
                            </option>
                          ))}
                        </select>
                        {/* Font Color */}
                        <label
                          title="Font Color"
                          className="relative flex h-7 cursor-pointer items-center gap-1 rounded border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] px-1.5 text-xs text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          <span className="text-[10px] font-bold">A</span>
                          <input
                            type="color"
                            defaultValue="#000000"
                            onChange={(e) => {
                              wrapWithSpanStyle(`color: ${e.target.value}`);
                            }}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                          <span
                            className="h-2 w-4 rounded-sm border border-gray-300 dark:border-purple-500/20"
                            style={{ backgroundColor: "#000000" }}
                            id="font-color-swatch"
                          />
                        </label>
                        {/* Background Color */}
                        <label
                          title="Background Color"
                          className="relative flex h-7 cursor-pointer items-center gap-1 rounded border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] px-1.5 text-xs text-gray-700 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          <span className="text-[10px] font-bold bg-yellow-200 px-0.5">
                            A
                          </span>
                          <input
                            type="color"
                            defaultValue="#FFFF00"
                            onChange={(e) => {
                              wrapWithSpanStyle(
                                `background-color: ${e.target.value}`,
                              );
                            }}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                          <span
                            className="h-2 w-4 rounded-sm border border-gray-300 dark:border-purple-500/20"
                            style={{ backgroundColor: "#FFFF00" }}
                          />
                        </label>
                      </div>
                      <textarea
                        ref={builderTextareaRef}
                        value={builderHtml}
                        onChange={(e) => setBuilderHtml(e.target.value)}
                        className="flex-1 min-h-[300px] w-full resize-none border-0 bg-transparent p-4 font-mono text-sm text-gray-800 dark:text-purple-100 placeholder:text-gray-400 dark:placeholder:text-purple-300/30 focus:outline-none focus:ring-0"
                        placeholder="<div>\n  <h1>My Document</h1>\n  <p>Start writing here...</p>\n</div>"
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* ===== PDF Overlay Canvas ===== */
              <div
                className="relative mx-auto shadow-lg"
                style={{
                  width: currentPageMeta
                    ? currentPageMeta.width * zoom
                    : undefined,
                  height: currentPageMeta
                    ? currentPageMeta.height * zoom
                    : undefined,
                }}
              >
                <canvas ref={canvasRef} className="block" />

                {/* Header/Footer preview overlay */}
                {currentPageMeta && (
                  <HeaderFooterPreview
                    headerConfig={headerConfig}
                    footerConfig={footerConfig}
                    zoom={zoom}
                    pageWidth={currentPageMeta.width}
                    pageHeight={currentPageMeta.height}
                    currentPage={currentPage}
                    totalPages={totalPages}
                  />
                )}

                {/* Field overlay */}
                <div
                  ref={overlayRef}
                  className={cn(
                    "absolute inset-0",
                    activeToolType && "cursor-crosshair",
                  )}
                  onClick={(e) => {
                    if (activeToolType) {
                      handleOverlayClick(e);
                      return;
                    }
                    setSelectedFieldId(null);
                  }}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                >
                  {currentPageMeta &&
                    pageFields.map((field) =>
                      renderFieldBox(
                        field,
                        currentPageMeta.width * zoom,
                        currentPageMeta.height * zoom,
                      ),
                    )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar — field properties */}
        {!previewMode && (
          <div className="w-72 shrink-0 overflow-y-auto border-l border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0f0e22] p-4">
            <div className="space-y-6">
              {selectedField ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                      Field Properties
                    </h3>
                    <button
                      onClick={() => deleteField(selectedField.localId)}
                      className="rounded p-1 text-red-400 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="rounded-md bg-gray-100 dark:bg-[#13112a] p-2 text-xs text-gray-500 dark:text-purple-300/40">
                    <GripVertical className="mb-1 inline h-3 w-3" />{" "}
                    {selectedField.fieldType}
                  </div>

                  <Input
                    label="Label"
                    value={selectedField.label}
                    onChange={(e) =>
                      updateField(selectedField.localId, {
                        label: e.target.value,
                      })
                    }
                  />

                  <Select
                    label="Recipient Role"
                    value={selectedField.recipientRole}
                    onChange={(e) =>
                      updateField(selectedField.localId, {
                        recipientRole: e.target.value,
                      })
                    }
                    options={[
                      { value: "signer_1", label: "Signer 1" },
                      { value: "signer_2", label: "Signer 2" },
                      { value: "signer_3", label: "Signer 3" },
                      { value: "approver_1", label: "Approver 1" },
                    ]}
                  />

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="field-required"
                      checked={selectedField.required}
                      onChange={(e) =>
                        updateField(selectedField.localId, {
                          required: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                    />
                    <label
                      htmlFor="field-required"
                      className="text-sm text-purple-200"
                    >
                      Required
                    </label>
                  </div>

                  <Input
                    label="Default Value"
                    value={selectedField.defaultValue}
                    onChange={(e) =>
                      updateField(selectedField.localId, {
                        defaultValue: e.target.value,
                      })
                    }
                  />

                  {selectedField.fieldType === "VARIABLE" && (
                    <div className="space-y-1">
                      <Input
                        label="Variable Key"
                        value={selectedField.variableKey}
                        placeholder="e.g. employee_name"
                        onChange={(e) =>
                          updateField(selectedField.localId, {
                            variableKey: e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9_]/g, ""),
                          })
                        }
                      />
                      <p className="text-[10px] text-purple-300/40">
                        snake_case key used in API prefill. Max 10 variable
                        fields per template.
                      </p>
                    </div>
                  )}

                  <Input
                    label="Placeholder"
                    value={selectedField.placeholder}
                    onChange={(e) =>
                      updateField(selectedField.localId, {
                        placeholder: e.target.value,
                      })
                    }
                  />

                  <Input
                    label="Tab Order"
                    type="number"
                    value={String(selectedField.tabOrder)}
                    onChange={(e) =>
                      updateField(selectedField.localId, {
                        tabOrder: parseInt(e.target.value) || 0,
                      })
                    }
                  />

                  {/* Position info */}
                  <div className="rounded-md border border-purple-500/10 p-2">
                    <p className="mb-1 text-xs font-medium text-purple-300/40">
                      Position (normalized)
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-purple-300/50">
                      <span>X: {selectedField.normalizedX.toFixed(4)}</span>
                      <span>Y: {selectedField.normalizedY.toFixed(4)}</span>
                      <span>W: {selectedField.normalizedWidth.toFixed(4)}</span>
                      <span>
                        H: {selectedField.normalizedHeight.toFixed(4)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-gray-300 dark:border-purple-500/10 p-4 text-sm text-gray-500 dark:text-purple-300/40">
                  Select a field to edit its placement and properties. Press
                  Delete or Backspace to remove it, or use the remove button on
                  the selected field.
                </div>
              )}

              <div className="space-y-4 border-t border-gray-200 dark:border-purple-500/10 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Document Layout
                  </h3>
                  <p className="mt-1 text-xs text-gray-500 dark:text-purple-300/40">
                    Phase one configures the active version’s reusable header,
                    footer, components, and merge field catalog.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-purple-200">
                    Rendering Mode
                  </label>
                  <select
                    value={renderingMode}
                    onChange={(e) => setRenderingMode(e.target.value)}
                    className="block w-full rounded-lg border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] text-gray-900 dark:text-purple-100 px-3 py-2 text-sm"
                  >
                    <option value="PDF_OVERLAY">PDF Overlay</option>
                    <option value="COMPOSITE_LAYOUT">Composite Layout</option>
                    <option value="BUILDER">Builder (Editable Document)</option>
                  </select>
                </div>

                <Input
                  label="Document Title"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                />

                {/* Page Margins — BUILDER mode only */}
                {renderingMode === "BUILDER" && (
                  <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 p-3 space-y-3">
                    <h4 className="text-xs font-semibold text-gray-700 dark:text-purple-200 uppercase tracking-wide">
                      Page Margins
                    </h4>
                    <div className="flex gap-1">
                      {[
                        {
                          key: "normal" as const,
                          label: "Normal",
                          m: { top: 20, right: 20, bottom: 20, left: 20 },
                        },
                        {
                          key: "narrow" as const,
                          label: "Narrow",
                          m: { top: 16, right: 16, bottom: 16, left: 16 },
                        },
                        {
                          key: "wide" as const,
                          label: "Wide",
                          m: { top: 48, right: 56, bottom: 48, left: 56 },
                        },
                        { key: "custom" as const, label: "Custom", m: null },
                      ].map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => {
                            setMarginPreset(p.key);
                            if (p.m) setMargins(p.m);
                          }}
                          className={`flex-1 rounded px-2 py-1 text-[10px] font-medium ${
                            marginPreset === p.key
                              ? "bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-200"
                              : "text-gray-500 dark:text-purple-300/40 hover:text-gray-700 dark:hover:text-purple-200"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    {marginPreset === "custom" && (
                      <div className="grid grid-cols-2 gap-2">
                        {(["top", "right", "bottom", "left"] as const).map(
                          (side) => (
                            <div key={side}>
                              <label className="mb-0.5 block text-[10px] font-medium text-gray-500 dark:text-purple-300/40 capitalize">
                                {side} (px)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={120}
                                value={margins[side]}
                                onChange={(e) => {
                                  const val = Math.max(
                                    0,
                                    Math.min(120, Number(e.target.value) || 0),
                                  );
                                  setMargins((prev) => ({
                                    ...prev,
                                    [side]: val,
                                  }));
                                }}
                                className="block w-full rounded border border-gray-300 dark:border-purple-500/20 bg-white dark:bg-[#0f0e22] text-gray-900 dark:text-purple-100 px-2 py-1 text-xs"
                              />
                            </div>
                          ),
                        )}
                      </div>
                    )}
                    <p className="text-[10px] text-gray-400 dark:text-purple-300/30">
                      Controls the content area padding. Header &amp; footer
                      spacing is independent.
                    </p>
                  </div>
                )}

                <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={headerConfig.enabled}
                        onChange={(e) =>
                          setHeaderConfig((prev) => ({
                            ...prev,
                            enabled: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-gray-300 dark:border-purple-500/20 text-purple-500 dark:text-purple-400"
                      />
                      <span className="text-sm font-medium text-gray-700 dark:text-purple-200">
                        Header
                      </span>
                    </div>
                    {headerConfig.enabled && (
                      <div className="flex gap-1">
                        {(["preset", "advanced"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setHeaderConfig((prev) => ({ ...prev, mode: m }))
                            }
                            className={`rounded px-2 py-0.5 text-[10px] ${headerConfig.mode === m ? "bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-200" : "text-gray-500 dark:text-purple-300/40 hover:text-gray-700 dark:hover:text-purple-200"}`}
                          >
                            {m === "preset" ? "Presets" : "Advanced"}
                          </button>
                        ))}
                      </div>
                    )}
                    {headerConfig.enabled && (
                      <div className="flex items-center gap-2 mt-1">
                        <label className="text-[10px] text-gray-500 dark:text-purple-300/60 whitespace-nowrap">
                          Zone height
                        </label>
                        <input
                          type="number"
                          min={20}
                          max={120}
                          value={headerConfig.zoneHeight ?? 36}
                          onChange={(e) =>
                            setHeaderConfig((prev) => ({
                              ...prev,
                              zoneHeight: Math.max(
                                20,
                                Math.min(120, Number(e.target.value) || 36),
                              ),
                            }))
                          }
                          className="w-14 rounded border border-gray-300 dark:border-purple-500/30 bg-white dark:bg-purple-900/20 px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-purple-200"
                        />
                        <span className="text-[10px] text-gray-400 dark:text-purple-300/40">
                          px
                        </span>
                      </div>
                    )}
                  </div>

                  {headerConfig.enabled && headerConfig.mode === "preset" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-1.5">
                        {HEADER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              const defaultValues: Record<
                                string,
                                string | boolean
                              > = {};
                              preset.fields.forEach((f) => {
                                defaultValues[f.key] =
                                  headerConfig.presetId === preset.id &&
                                  headerConfig.presetValues?.[f.key] !==
                                    undefined
                                    ? headerConfig.presetValues[f.key]
                                    : f.defaultValue;
                              });
                              const built = preset.buildConfig(defaultValues);
                              setHeaderConfig(built);
                            }}
                            className={`rounded-lg border p-2 text-left ${headerConfig.presetId === preset.id ? "border-purple-400 bg-purple-500/10" : "border-purple-500/10 hover:border-purple-500/30"}`}
                          >
                            <div className="text-lg leading-none">
                              {preset.thumbnail}
                            </div>
                            <div className="mt-1 text-[10px] font-medium text-purple-200 leading-tight">
                              {preset.name}
                            </div>
                          </button>
                        ))}
                      </div>
                      {headerConfig.presetId &&
                        (() => {
                          const preset = HEADER_PRESETS.find(
                            (p) => p.id === headerConfig.presetId,
                          );
                          if (!preset) return null;
                          return (
                            <div className="space-y-2 rounded border border-purple-500/10 p-2">
                              <p className="text-[10px] text-purple-300/40">
                                {preset.description}
                              </p>
                              {preset.fields.map((field) => (
                                <div key={field.key}>
                                  {field.type === "toggle" ? (
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(
                                          headerConfig.presetValues?.[
                                            field.key
                                          ] ?? field.defaultValue,
                                        )}
                                        onChange={(e) => {
                                          const values = {
                                            ...(headerConfig.presetValues ||
                                              {}),
                                            [field.key]: e.target.checked,
                                          };
                                          setHeaderConfig(
                                            preset.buildConfig(values),
                                          );
                                        }}
                                        className="h-3 w-3 rounded border-purple-500/20 text-purple-400"
                                      />
                                      <span className="text-xs text-purple-200">
                                        {field.label}
                                      </span>
                                    </div>
                                  ) : (
                                    <Input
                                      label={field.label}
                                      value={String(
                                        headerConfig.presetValues?.[
                                          field.key
                                        ] ?? field.defaultValue,
                                      )}
                                      placeholder={field.placeholder}
                                      onChange={(e) => {
                                        const values = {
                                          ...(headerConfig.presetValues || {}),
                                          [field.key]: e.target.value,
                                        };
                                        setHeaderConfig(
                                          preset.buildConfig(values),
                                        );
                                      }}
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                    </div>
                  )}

                  {headerConfig.enabled && headerConfig.mode === "advanced" && (
                    <div className="space-y-2">
                      <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 overflow-hidden">
                        <div className="flex border-b border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0b0a1c]">
                          <span className="px-3 py-1.5 text-[10px] font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                            HTML
                          </span>
                        </div>
                        <textarea
                          value={headerConfig.html ?? headerConfig.text ?? ""}
                          onChange={(e) =>
                            setHeaderConfig((prev) => ({
                              ...prev,
                              html: e.target.value,
                              text: e.target.value,
                              presetId: undefined,
                              blocks: undefined,
                            }))
                          }
                          rows={4}
                          className="block w-full border-0 bg-white dark:bg-[#0f0e22] px-3 py-2 font-mono text-xs text-gray-800 dark:text-purple-100 placeholder:text-gray-400 dark:placeholder:text-purple-300/30 focus:outline-none focus:ring-0 resize-none"
                          placeholder='<div class="header">\n  <span>Company Name</span>\n  <span>Document Title</span>\n</div>'
                        />
                      </div>
                      <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 overflow-hidden">
                        <div className="flex border-b border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0b0a1c]">
                          <span className="px-3 py-1.5 text-[10px] font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                            CSS
                          </span>
                        </div>
                        <textarea
                          value={headerConfig.css ?? ""}
                          onChange={(e) =>
                            setHeaderConfig((prev) => ({
                              ...prev,
                              css: e.target.value,
                            }))
                          }
                          rows={3}
                          className="block w-full border-0 bg-white dark:bg-[#0f0e22] px-3 py-2 font-mono text-xs text-gray-800 dark:text-purple-100 placeholder:text-gray-400 dark:placeholder:text-purple-300/30 focus:outline-none focus:ring-0 resize-none"
                          placeholder=".header { display: flex; justify-content: space-between; font-size: 10px; color: #333; }"
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 dark:text-purple-300/30">
                        Write custom HTML and CSS for full control over your
                        header layout. Use merge tokens like{" "}
                        <code className="bg-gray-100 dark:bg-purple-500/10 px-1 rounded">
                          {"{{tenant.name}}"}
                        </code>{" "}
                        and{" "}
                        <code className="bg-gray-100 dark:bg-purple-500/10 px-1 rounded">
                          {"{{recipient.name}}"}
                        </code>
                        .
                      </p>
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={footerConfig.enabled}
                        onChange={(e) =>
                          setFooterConfig((prev) => ({
                            ...prev,
                            enabled: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-gray-300 dark:border-purple-500/20 text-purple-500 dark:text-purple-400"
                      />
                      <span className="text-sm font-medium text-gray-700 dark:text-purple-200">
                        Footer
                      </span>
                    </div>
                    {footerConfig.enabled && (
                      <div className="flex gap-1">
                        {(["preset", "custom", "advanced"] as const).map(
                          (m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() =>
                                setFooterConfig((prev) => ({
                                  ...prev,
                                  mode: m,
                                }))
                              }
                              className={`rounded px-2 py-0.5 text-[10px] ${footerConfig.mode === m ? "bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-200" : "text-gray-500 dark:text-purple-300/40 hover:text-gray-700 dark:hover:text-purple-200"}`}
                            >
                              {m === "preset"
                                ? "Presets"
                                : m === "custom"
                                  ? "Build"
                                  : "Advanced"}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                    {footerConfig.enabled && (
                      <div className="flex items-center gap-2 mt-1">
                        <label className="text-[10px] text-gray-500 dark:text-purple-300/60 whitespace-nowrap">
                          Zone height
                        </label>
                        <input
                          type="number"
                          min={20}
                          max={120}
                          value={footerConfig.zoneHeight ?? 44}
                          onChange={(e) =>
                            setFooterConfig((prev) => ({
                              ...prev,
                              zoneHeight: Math.max(
                                20,
                                Math.min(120, Number(e.target.value) || 44),
                              ),
                            }))
                          }
                          className="w-14 rounded border border-gray-300 dark:border-purple-500/30 bg-white dark:bg-purple-900/20 px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-purple-200"
                        />
                        <span className="text-[10px] text-gray-400 dark:text-purple-300/40">
                          px
                        </span>
                      </div>
                    )}
                  </div>

                  {footerConfig.enabled && footerConfig.mode === "preset" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-1.5">
                        {FOOTER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              const defaultValues: Record<
                                string,
                                string | boolean
                              > = {};
                              preset.fields.forEach((f) => {
                                defaultValues[f.key] =
                                  footerConfig.presetId === preset.id &&
                                  footerConfig.presetValues?.[f.key] !==
                                    undefined
                                    ? footerConfig.presetValues[f.key]
                                    : f.defaultValue;
                              });
                              const built = preset.buildConfig(defaultValues);
                              setFooterConfig(built);
                            }}
                            className={`rounded-lg border p-2 text-left ${footerConfig.presetId === preset.id ? "border-purple-400 bg-purple-500/10" : "border-purple-500/10 hover:border-purple-500/30"}`}
                          >
                            <div className="text-lg leading-none">
                              {preset.thumbnail}
                            </div>
                            <div className="mt-1 text-[10px] font-medium text-purple-200 leading-tight">
                              {preset.name}
                            </div>
                          </button>
                        ))}
                      </div>
                      {footerConfig.presetId &&
                        (() => {
                          const preset = FOOTER_PRESETS.find(
                            (p) => p.id === footerConfig.presetId,
                          );
                          if (!preset) return null;
                          return (
                            <div className="space-y-2 rounded border border-purple-500/10 p-2">
                              <p className="text-[10px] text-purple-300/40">
                                {preset.description}
                              </p>
                              {preset.fields.map((field) => (
                                <div key={field.key}>
                                  {field.type === "toggle" ? (
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(
                                          footerConfig.presetValues?.[
                                            field.key
                                          ] ?? field.defaultValue,
                                        )}
                                        onChange={(e) => {
                                          const values = {
                                            ...(footerConfig.presetValues ||
                                              {}),
                                            [field.key]: e.target.checked,
                                          };
                                          setFooterConfig(
                                            preset.buildConfig(values),
                                          );
                                        }}
                                        className="h-3 w-3 rounded border-purple-500/20 text-purple-400"
                                      />
                                      <span className="text-xs text-purple-200">
                                        {field.label}
                                      </span>
                                    </div>
                                  ) : field.type === "select" ? (
                                    <div>
                                      <label className="mb-1 block text-xs font-medium text-purple-200">
                                        {field.label}
                                      </label>
                                      <select
                                        value={String(
                                          footerConfig.presetValues?.[
                                            field.key
                                          ] ?? field.defaultValue,
                                        )}
                                        onChange={(e) => {
                                          const values = {
                                            ...(footerConfig.presetValues ||
                                              {}),
                                            [field.key]: e.target.value,
                                          };
                                          setFooterConfig(
                                            preset.buildConfig(values),
                                          );
                                        }}
                                        className="block w-full rounded border border-purple-500/20 bg-[#0f0e22] px-2 py-1 text-xs text-purple-200"
                                      >
                                        {field.options?.map((opt) => (
                                          <option
                                            key={opt.value}
                                            value={opt.value}
                                          >
                                            {opt.label}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  ) : (
                                    <Input
                                      label={field.label}
                                      value={String(
                                        footerConfig.presetValues?.[
                                          field.key
                                        ] ?? field.defaultValue,
                                      )}
                                      placeholder={field.placeholder}
                                      onChange={(e) => {
                                        const values = {
                                          ...(footerConfig.presetValues || {}),
                                          [field.key]: e.target.value,
                                        };
                                        setFooterConfig(
                                          preset.buildConfig(values),
                                        );
                                      }}
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                    </div>
                  )}

                  {footerConfig.enabled && footerConfig.mode === "custom" && (
                    <div className="space-y-2">
                      <p className="text-[10px] text-purple-300/40">
                        Build your footer from blocks — no code required.
                      </p>
                      <FooterBuilder
                        blocks={footerConfig.blocks ?? []}
                        onChange={(blocks) =>
                          setFooterConfig((prev) => ({
                            ...prev,
                            blocks,
                            presetId: undefined,
                            presetValues: undefined,
                          }))
                        }
                        tenantLogoUrl={tenantLogoUrl}
                      />
                    </div>
                  )}

                  {footerConfig.enabled && footerConfig.mode === "advanced" && (
                    <div className="space-y-2">
                      <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 overflow-hidden">
                        <div className="flex border-b border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0b0a1c]">
                          <span className="px-3 py-1.5 text-[10px] font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                            HTML
                          </span>
                        </div>
                        <textarea
                          value={footerConfig.html ?? footerConfig.text ?? ""}
                          onChange={(e) =>
                            setFooterConfig((prev) => ({
                              ...prev,
                              html: e.target.value,
                              text: e.target.value,
                              presetId: undefined,
                              blocks: undefined,
                            }))
                          }
                          rows={4}
                          className="block w-full border-0 bg-white dark:bg-[#0f0e22] px-3 py-2 font-mono text-xs text-gray-800 dark:text-purple-100 placeholder:text-gray-400 dark:placeholder:text-purple-300/30 focus:outline-none focus:ring-0 resize-none"
                          placeholder='<div class="footer">\n  <span>Page {{page}} of {{pages}}</span>\n  <span>Powered by Authentisign</span>\n</div>'
                        />
                      </div>
                      <div className="rounded-lg border border-gray-200 dark:border-purple-500/10 overflow-hidden">
                        <div className="flex border-b border-gray-200 dark:border-purple-500/10 bg-gray-50 dark:bg-[#0b0a1c]">
                          <span className="px-3 py-1.5 text-[10px] font-medium text-gray-500 dark:text-purple-300/40 uppercase tracking-wide">
                            CSS
                          </span>
                        </div>
                        <textarea
                          value={footerConfig.css ?? ""}
                          onChange={(e) =>
                            setFooterConfig((prev) => ({
                              ...prev,
                              css: e.target.value,
                            }))
                          }
                          rows={3}
                          className="block w-full border-0 bg-white dark:bg-[#0f0e22] px-3 py-2 font-mono text-xs text-gray-800 dark:text-purple-100 placeholder:text-gray-400 dark:placeholder:text-purple-300/30 focus:outline-none focus:ring-0 resize-none"
                          placeholder=".footer { display: flex; justify-content: space-between; font-size: 9px; color: #666; border-top: 1px solid #ddd; padding-top: 4px; }"
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 dark:text-purple-300/30">
                        Write custom HTML and CSS for full control over your
                        footer layout. Use{" "}
                        <code className="bg-gray-100 dark:bg-purple-500/10 px-1 rounded">
                          {"{{page}}"}
                        </code>
                        ,{" "}
                        <code className="bg-gray-100 dark:bg-purple-500/10 px-1 rounded">
                          {"{{pages}}"}
                        </code>
                        , and other merge tokens.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 border-t border-gray-200 dark:border-purple-500/10 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Merge Fields
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={addMergeField}
                  >
                    Add
                  </Button>
                </div>
                {mergeFields.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-purple-300/40">
                    No merge fields defined yet.
                  </p>
                ) : null}
                {mergeFields.map((mergeField) => (
                  <div
                    key={mergeField.localId}
                    className="space-y-2 rounded-lg border border-gray-200 dark:border-purple-500/10 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-purple-300/40">
                        Merge Field
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMergeField(mergeField.localId)}
                        className="rounded p-1 text-red-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <Input
                      label="Key"
                      value={mergeField.key}
                      onChange={(e) =>
                        updateMergeField(mergeField.localId, {
                          key: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Label"
                      value={mergeField.label}
                      onChange={(e) =>
                        updateMergeField(mergeField.localId, {
                          label: e.target.value,
                        })
                      }
                    />
                    <div>
                      <label className="mb-1 block text-sm font-medium text-purple-200">
                        Scope
                      </label>
                      <select
                        value={mergeField.scope}
                        onChange={(e) =>
                          updateMergeField(mergeField.localId, {
                            scope: e.target.value,
                          })
                        }
                        className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm"
                      >
                        <option value="TENANT">Tenant</option>
                        <option value="SENDER">Sender</option>
                        <option value="RECIPIENT">Recipient</option>
                        <option value="ENVELOPE">Envelope</option>
                        <option value="SYSTEM">System</option>
                        <option value="CUSTOM">Custom</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={mergeField.required}
                        onChange={(e) =>
                          updateMergeField(mergeField.localId, {
                            required: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-purple-500/20 text-purple-400"
                      />
                      <span className="text-sm text-purple-200">Required</span>
                    </div>
                    <Input
                      label="Sample Value"
                      value={mergeField.sampleValue}
                      onChange={(e) =>
                        updateMergeField(mergeField.localId, {
                          sampleValue: e.target.value,
                        })
                      }
                    />
                    <Input
                      label="Fallback Value"
                      value={mergeField.fallbackValue}
                      onChange={(e) =>
                        updateMergeField(mergeField.localId, {
                          fallbackValue: e.target.value,
                        })
                      }
                    />
                    <div>
                      <label className="mb-1 block text-sm font-medium text-purple-200">
                        Config JSON
                      </label>
                      <textarea
                        value={mergeField.configText}
                        onChange={(e) =>
                          updateMergeField(mergeField.localId, {
                            configText: e.target.value,
                          })
                        }
                        rows={4}
                        className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 font-mono text-xs shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-purple-500/10 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Reusable Components
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={addComponent}
                  >
                    Add
                  </Button>
                </div>
                {components.length === 0 ? (
                  <p className="text-xs text-purple-300/40">
                    No reusable components defined yet.
                  </p>
                ) : null}
                {components.map((component) => (
                  <div
                    key={component.localId}
                    className="space-y-2 rounded-lg border border-purple-500/10 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wide text-purple-300/40">
                        Component
                      </span>
                      <button
                        type="button"
                        onClick={() => removeComponent(component.localId)}
                        className="rounded p-1 text-red-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <Input
                      label="Name"
                      value={component.name}
                      onChange={(e) =>
                        updateComponent(component.localId, {
                          name: e.target.value,
                        })
                      }
                    />
                    <div>
                      <label className="mb-1 block text-sm font-medium text-purple-200">
                        Component Type
                      </label>
                      <select
                        value={component.componentType}
                        onChange={(e) =>
                          updateComponent(component.localId, {
                            componentType: e.target.value,
                          })
                        }
                        className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm"
                      >
                        <option value="HEADER">Header</option>
                        <option value="FOOTER">Footer</option>
                        <option value="TEXT_BLOCK">Text Block</option>
                        <option value="IMAGE_BLOCK">Image Block</option>
                        <option value="RECIPIENT_BLOCK">Recipient Block</option>
                        <option value="MERGE_FIELD_GROUP">
                          Merge Field Group
                        </option>
                        <option value="LEGAL_BLOCK">Legal Block</option>
                      </select>
                    </div>
                    <Input
                      label="Key"
                      value={component.key}
                      onChange={(e) =>
                        updateComponent(component.localId, {
                          key: e.target.value,
                        })
                      }
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        label="Page #"
                        value={component.pageNumber}
                        onChange={(e) =>
                          updateComponent(component.localId, {
                            pageNumber: e.target.value,
                          })
                        }
                      />
                      <Input
                        label="Order"
                        value={component.orderIndex}
                        onChange={(e) =>
                          updateComponent(component.localId, {
                            orderIndex: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-purple-200">
                        Config JSON
                      </label>
                      <textarea
                        value={component.configText}
                        onChange={(e) =>
                          updateComponent(component.localId, {
                            configText: e.target.value,
                          })
                        }
                        rows={4}
                        className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 font-mono text-xs shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
