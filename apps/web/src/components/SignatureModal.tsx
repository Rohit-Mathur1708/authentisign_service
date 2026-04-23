import { useState, useRef, useEffect, useCallback } from "react";
import { X, Pen, Type, Upload, Loader2 } from "lucide-react";
import { signingApi } from "@/lib/api";

// Fallback fonts used when API is unavailable
const FALLBACK_FONTS = [
  { name: "Great Vibes", family: "'Great Vibes', cursive", url: "Great+Vibes" },
  { name: "Alex Brush", family: "'Alex Brush', cursive", url: "Alex+Brush" },
  { name: "Italianno", family: "'Italianno', cursive", url: "Italianno" },
  {
    name: "Dancing Script",
    family: "'Dancing Script', cursive",
    url: "Dancing+Script",
  },
  {
    name: "Pinyon Script",
    family: "'Pinyon Script', cursive",
    url: "Pinyon+Script",
  },
  { name: "Parisienne", family: "'Parisienne', cursive", url: "Parisienne" },
  { name: "Tangerine", family: "'Tangerine', cursive", url: "Tangerine" },
  { name: "Allura", family: "'Allura', cursive", url: "Allura" },
  { name: "Satisfy", family: "'Satisfy', cursive", url: "Satisfy" },
  { name: "Bad Script", family: "'Bad Script', cursive", url: "Bad+Script" },
  { name: "Cookie", family: "'Cookie', cursive", url: "Cookie" },
  {
    name: "Petit Formal Script",
    family: "'Petit Formal Script', cursive",
    url: "Petit+Formal+Script",
  },
  { name: "Ruthie", family: "'Ruthie', cursive", url: "Ruthie" },
  {
    name: "Mrs Saint Delafield",
    family: "'Mrs Saint Delafield', cursive",
    url: "Mrs+Saint+Delafield",
  },
  {
    name: "Herr Von Muellerhoff",
    family: "'Herr Von Muellerhoff', cursive",
    url: "Herr+Von+Muellerhoff",
  },
  { name: "Yellowtail", family: "'Yellowtail', cursive", url: "Yellowtail" },
  { name: "Meie Script", family: "'Meie Script', cursive", url: "Meie+Script" },
  {
    name: "Clicker Script",
    family: "'Clicker Script', cursive",
    url: "Clicker+Script",
  },
  {
    name: "Euphoria Script",
    family: "'Euphoria Script', cursive",
    url: "Euphoria+Script",
  },
];

interface FontConfig {
  name: string;
  family: string;
  url: string;
}

interface SignatureConfig {
  signerName: string;
  signerEmail: string;
  methods: {
    typed: { enabled: boolean; fonts: FontConfig[] };
    drawn: { enabled: boolean };
    upload: { enabled: boolean; maxSizeKB: number; acceptedTypes: string[] };
  };
  branding: {
    primaryColor?: string;
    logoUrl?: string;
    companyName?: string;
  } | null;
}

// Load Google Fonts dynamically from a font list
let loadedFontUrls = new Set<string>();
function loadFontsFromConfig(fonts: FontConfig[]) {
  const newFonts = fonts.filter((f) => f.url && !loadedFontUrls.has(f.url));
  if (newFonts.length === 0) return;

  const families = newFonts.map((f) => `family=${f.url}`).join("&");
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
  newFonts.forEach((f) => loadedFontUrls.add(f.url));
}

type TabType = "type" | "draw" | "upload";

export interface SignatureResult {
  type: "TYPED" | "DRAWN" | "UPLOAD";
  /** Base64 PNG data URL */
  imageData: string;
  /** For typed signatures: the text typed */
  typedValue?: string;
  /** For typed signatures: the font family used */
  fontFamily?: string;
}

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddSignature: (result: SignatureResult) => void;
  /** 'SIGNATURE' or 'INITIALS' */
  fieldType?: string;
  /** Signing token — used to fetch signature config from the API */
  token?: string;
}

export default function SignatureModal({
  isOpen,
  onClose,
  onAddSignature,
  fieldType = "SIGNATURE",
  token,
}: SignatureModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>("type");
  const [typedText, setTypedText] = useState("");
  const [selectedFont, setSelectedFont] = useState<FontConfig>(
    FALLBACK_FONTS[0],
  );
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadFileName, setUploadFileName] = useState("");

  // API-driven state
  const [signatureConfig, setSignatureConfig] =
    useState<SignatureConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(false);

  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch signature config from API when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (token) {
      setConfigLoading(true);
      signingApi
        .getSignatureConfig(token)
        .then((config: SignatureConfig) => {
          setSignatureConfig(config);
          if (config.methods?.typed?.fonts?.length > 0) {
            loadFontsFromConfig(config.methods.typed.fonts);
            setSelectedFont(config.methods.typed.fonts[0]);
          }
          if (config.signerName) {
            setTypedText(config.signerName);
          }
        })
        .catch(() => {
          // Fall back to defaults
          loadFontsFromConfig(FALLBACK_FONTS);
          setSelectedFont(FALLBACK_FONTS[0]);
        })
        .finally(() => setConfigLoading(false));
    } else {
      loadFontsFromConfig(FALLBACK_FONTS);
      setSelectedFont(FALLBACK_FONTS[0]);
    }
  }, [isOpen, token]);

  // Initialize draw canvas
  useEffect(() => {
    if (activeTab === "draw" && drawCanvasRef.current) {
      const canvas = drawCanvasRef.current;
      const ctx = canvas.getContext("2d")!;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#1a1a1a";
    }
  }, [activeTab]);

  // Render typed signature preview
  useEffect(() => {
    if (activeTab !== "type" || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!typedText.trim()) return;

    ctx.fillStyle = "#1a1a1a";
    ctx.font = `48px ${selectedFont.family}`;
    ctx.textBaseline = "middle";

    const measured = ctx.measureText(typedText);
    const x = (canvas.width - measured.width) / 2;
    const y = canvas.height / 2;
    ctx.fillText(typedText, Math.max(10, x), y);
  }, [typedText, selectedFont, activeTab]);

  // Draw handlers
  const getCanvasPoint = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = drawCanvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      if ("touches" in e) {
        return {
          x: (e.touches[0].clientX - rect.left) * scaleX,
          y: (e.touches[0].clientY - rect.top) * scaleY,
        };
      }
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    },
    [],
  );

  const startDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      isDrawing.current = true;
      lastPoint.current = getCanvasPoint(e);
    },
    [getCanvasPoint],
  );

  const draw = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      if (!isDrawing.current || !drawCanvasRef.current) return;
      const ctx = drawCanvasRef.current.getContext("2d")!;
      const point = getCanvasPoint(e);
      if (lastPoint.current) {
        ctx.beginPath();
        ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      lastPoint.current = point;
    },
    [getCanvasPoint],
  );

  const stopDrawing = useCallback(() => {
    isDrawing.current = false;
    lastPoint.current = null;
  }, []);

  const clearCanvas = useCallback(() => {
    if (drawCanvasRef.current) {
      const ctx = drawCanvasRef.current.getContext("2d")!;
      ctx.clearRect(
        0,
        0,
        drawCanvasRef.current.width,
        drawCanvasRef.current.height,
      );
    }
  }, []);

  // Handle file upload
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validate file size (200KB max)
      if (file.size > 200 * 1024) {
        alert("File size must be under 200 KB");
        return;
      }

      // Validate file type
      if (!file.type.startsWith("image/")) {
        alert("Please upload an image file (PNG, JPG, etc.)");
        return;
      }

      setUploadFileName(file.name);
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    },
    [],
  );

  // Get signature data
  const getSignatureData = useCallback((): SignatureResult | null => {
    if (activeTab === "type") {
      if (!typedText.trim()) return null;
      // Render typed text into a canvas and export as PNG
      const canvas = document.createElement("canvas");
      canvas.width = 500;
      canvas.height = 120;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#1a1a1a";
      ctx.font = `48px ${selectedFont.family}`;
      ctx.textBaseline = "middle";
      const measured = ctx.measureText(typedText);
      const x = (canvas.width - measured.width) / 2;
      ctx.fillText(typedText, Math.max(10, x), canvas.height / 2);
      return {
        type: "TYPED",
        imageData: canvas.toDataURL("image/png"),
        typedValue: typedText,
        fontFamily: selectedFont.name,
      };
    }

    if (activeTab === "draw") {
      if (!drawCanvasRef.current) return null;
      const canvas = drawCanvasRef.current;
      // Check if canvas has any drawn content
      const ctx = canvas.getContext("2d")!;
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let hasContent = false;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 0) {
          hasContent = true;
          break;
        }
      }
      if (!hasContent) return null;
      return {
        type: "DRAWN",
        imageData: canvas.toDataURL("image/png"),
      };
    }

    if (activeTab === "upload") {
      if (!uploadedImage) return null;
      return {
        type: "UPLOAD",
        imageData: uploadedImage,
      };
    }

    return null;
  }, [activeTab, typedText, selectedFont, uploadedImage]);

  const handleAddSignature = useCallback(() => {
    const result = getSignatureData();
    if (result) {
      onAddSignature(result);
      onClose();
    }
  }, [getSignatureData, onAddSignature, onClose]);

  const handleClear = useCallback(() => {
    if (activeTab === "type") {
      setTypedText("");
    } else if (activeTab === "draw") {
      clearCanvas();
    } else {
      setUploadedImage(null);
      setUploadFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [activeTab, clearCanvas]);

  if (!isOpen) return null;

  const title =
    fieldType === "INITIALS"
      ? "Provide your initials below"
      : "Provide a signature below";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-2xl rounded-lg bg-[#0f0e22] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-purple-300/40 hover:bg-purple-500/10 hover:text-purple-300/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b px-6">
          <button
            onClick={() => setActiveTab("type")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "type"
                ? "border-blue-600 text-blue-400"
                : "border-transparent text-purple-300/40 hover:text-purple-200"
            }`}
          >
            <Type className="h-4 w-4" />
            Type Signature
          </button>
          <button
            onClick={() => setActiveTab("draw")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "draw"
                ? "border-blue-600 text-blue-400"
                : "border-transparent text-purple-300/40 hover:text-purple-200"
            }`}
          >
            <Pen className="h-4 w-4" />
            Draw Signature
          </button>
          <button
            onClick={() => setActiveTab("upload")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "upload"
                ? "border-blue-600 text-blue-400"
                : "border-transparent text-purple-300/40 hover:text-purple-200"
            }`}
          >
            <Upload className="h-4 w-4" />
            Upload Signature
          </button>
        </div>

        {/* Tab Content */}
        <div className="px-6 py-4">
          {/* Loading state while fetching config from API */}
          {configLoading && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <p className="mt-3 text-sm text-purple-300/50">
                Loading signature options…
              </p>
            </div>
          )}
          {/* ===== TYPE TAB ===== */}
          {!configLoading && activeTab === "type" && (
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">
                Signature Style
              </label>
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder={
                  fieldType === "INITIALS"
                    ? "Type your initials"
                    : "Type your signature"
                }
                className="w-full rounded-md border border-purple-500/20 px-4 py-2.5 text-base focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />

              <div className="mt-1 text-xs text-red-500">
                Required <span className="text-red-400">*</span>:
              </div>

              <label className="mb-2 mt-3 block text-sm font-medium text-purple-200">
                Signature Style
              </label>
              <div className="flex flex-wrap gap-2">
                {(signatureConfig?.methods?.typed?.fonts || FALLBACK_FONTS).map(
                  (font) => (
                    <button
                      key={font.name}
                      onClick={() => setSelectedFont(font)}
                      className={`rounded-md border px-3 py-1.5 text-base transition-colors ${
                        selectedFont.name === font.name
                          ? "border-blue-600 bg-blue-500/10 text-blue-400"
                          : "border-purple-500/20 text-purple-200 hover:border-gray-400"
                      }`}
                      style={{ fontFamily: font.family }}
                    >
                      {font.name}
                    </button>
                  ),
                )}
              </div>

              <label className="mb-2 mt-4 block text-sm font-medium text-purple-200">
                Signature Preview
              </label>
              <div className="rounded-md border border-purple-500/10 bg-[#13112a] p-2">
                <canvas
                  ref={previewCanvasRef}
                  width={500}
                  height={100}
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* ===== DRAW TAB ===== */}
          {!configLoading && activeTab === "draw" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-purple-200">
                Draw Signature
              </label>
              <canvas
                ref={drawCanvasRef}
                width={500}
                height={150}
                className="w-full cursor-crosshair rounded-md border border-purple-500/20 bg-[#0f0e22]"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />

              <label className="mb-2 mt-4 block text-sm font-medium text-purple-200">
                Preview Signature
              </label>
              <div className="rounded-md border border-purple-500/10 bg-amber-50/30 p-2">
                <div className="flex h-24 items-center justify-center text-sm text-purple-300/40">
                  Draw above to see preview
                </div>
              </div>
            </div>
          )}

          {/* ===== UPLOAD TAB ===== */}
          {!configLoading && activeTab === "upload" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-purple-200">
                Signature Style
              </label>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Add File
                <Upload className="h-4 w-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/svg+xml"
                onChange={handleFileUpload}
                className="hidden"
              />

              <p className="mt-2 text-xs text-purple-300/40">
                Max file Size is 200 KB
              </p>
              {uploadFileName && (
                <p className="mt-1 text-xs text-purple-300/50">
                  {uploadFileName}
                </p>
              )}

              <label className="mb-2 mt-4 block text-sm font-medium text-purple-200">
                Preview Signature
              </label>
              <div className="rounded-md border border-purple-500/10 bg-[#13112a] p-4">
                {uploadedImage ? (
                  <img
                    src={uploadedImage}
                    alt="Uploaded signature"
                    className="mx-auto max-h-24 object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-purple-300/40">
                    <div className="mb-1 flex items-center gap-1 rounded border border-purple-500/20 px-2 py-0.5 text-xs font-medium text-purple-300/40">
                      NO PREVIEW AVAILABLE
                    </div>
                    <p className="text-sm">
                      Please add a file to see the preview
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer buttons */}
        <div className="flex justify-center gap-4 border-t px-6 py-4">
          <button
            onClick={handleClear}
            className="rounded-md border border-gray-900 bg-[#0f0e22] px-8 py-2.5 text-sm font-medium text-white hover:bg-[#13112a]"
          >
            Clear
          </button>
          <button
            onClick={handleAddSignature}
            className="rounded-md bg-blue-600 px-8 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Add Signature
          </button>
        </div>
      </div>
    </div>
  );
}
