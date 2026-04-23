import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { templatesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import * as pdfjsLib from 'pdfjs-dist';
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
} from 'lucide-react';

// PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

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
  validationRules: Record<string, unknown> | null;
  tabOrder: number;
}

interface PageMeta {
  pageNumber: number;
  width: number;
  height: number;
}

const FIELD_TYPES = [
  { type: 'SIGNATURE', label: 'Signature', icon: <PenTool className="h-4 w-4" /> },
  { type: 'INITIALS', label: 'Initials', icon: <Edit3 className="h-4 w-4" /> },
  { type: 'TEXT', label: 'Text', icon: <Type className="h-4 w-4" /> },
  { type: 'DATE_SIGNED', label: 'Date', icon: <Calendar className="h-4 w-4" /> },
  { type: 'FULL_NAME', label: 'Name', icon: <User className="h-4 w-4" /> },
  { type: 'EMAIL', label: 'Email', icon: <Mail className="h-4 w-4" /> },
  { type: 'COMPANY', label: 'Company', icon: <Building2 className="h-4 w-4" /> },
  { type: 'TITLE', label: 'Title', icon: <Briefcase className="h-4 w-4" /> },
  { type: 'CHECKBOX', label: 'Checkbox', icon: <CheckSquare className="h-4 w-4" /> },
  { type: 'DROPDOWN', label: 'Dropdown', icon: <ChevronDown className="h-4 w-4" /> },
  { type: 'NUMBER', label: 'Number', icon: <Hash className="h-4 w-4" /> },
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
};

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2];

let localIdCounter = 0;
function nextLocalId() {
  return `local_${++localIdCounter}`;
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

  // Drag state
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Resize state
  const [resizing, setResizing] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Queries
  const templateQuery = useQuery({
    queryKey: ['template', id],
    queryFn: () => templatesApi.getById(id!),
    enabled: !!id,
  });

  const template = templateQuery.data;
  const latestVersion = template?.versions?.[0];

  // Load version fields
  useEffect(() => {
    if (!latestVersion) return;
    setVersionId(latestVersion.id);
    if (latestVersion.fields) {
      setFields(
        latestVersion.fields.map((f: Record<string, unknown>) => ({
          ...f,
          localId: (f.id as string) || nextLocalId(),
          label: (f.label as string) || '',
          recipientRole: (f.recipientRole as string) || 'signer_1',
          required: f.required !== false,
          defaultValue: (f.defaultValue as string) || '',
          placeholder: (f.placeholder as string) || '',
          validationRules: (f.validationRules as Record<string, unknown>) || null,
          tabOrder: (f.tabOrder as number) || 0,
        })),
      );
    }
  }, [latestVersion]);

  // Load PDF
  useEffect(() => {
    if (!latestVersion?.documentAsset) return;
    const url = `/api/v1/document-assets/${latestVersion.documentAssetId}/download`;
    pdfjsLib.getDocument(url).promise.then((doc) => {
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
      const ctx = canvas.getContext('2d')!;
      page.render({ canvasContext: ctx, viewport });
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom]);

  const currentPageMeta = pageMetas[currentPage - 1];

  // ===== Field placement =====
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeToolType || !overlayRef.current || !currentPageMeta || previewMode) return;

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
      label: activeToolType.replace(/_/g, ' ').toLowerCase(),
      recipientRole: 'signer_1',
      required: true,
      normalizedX: Math.max(0, Math.min(normalizedX, 1 - defaults.w)),
      normalizedY: Math.max(0, Math.min(normalizedY, 1 - defaults.h)),
      normalizedWidth: defaults.w,
      normalizedHeight: defaults.h,
      defaultValue: '',
      placeholder: '',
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

    setDragOffset({ x: e.clientX - rect.left - displayX, y: e.clientY - rect.top - displayY });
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
                  normalizedX: Math.max(0, Math.min(x / displayWidth, 1 - f.normalizedWidth)),
                  normalizedY: Math.max(0, Math.min(y / displayHeight, 1 - f.normalizedHeight)),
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
                  normalizedWidth: Math.max(0.02, Math.min(newW, 1 - f.normalizedX)),
                  normalizedHeight: Math.max(0.015, Math.min(newH, 1 - f.normalizedY)),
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
    setFields((prev) => prev.map((f) => (f.localId === localId ? { ...f, ...updates } : f)));
  };

  const deleteField = (localId: string) => {
    setFields((prev) => prev.filter((f) => f.localId !== localId));
    if (selectedFieldId === localId) setSelectedFieldId(null);
  };

  // ===== Save =====
  const saveMutation = useMutation({
    mutationFn: () => {
      if (!versionId) throw new Error('No version');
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
        validationRules: f.validationRules,
        tabOrder: f.tabOrder,
      }));
      return templatesApi.updateFields(id!, versionId, payload);
    },
    onSuccess: () => {
      toast('Fields saved', 'success');
      queryClient.invalidateQueries({ queryKey: ['template', id] });
    },
    onError: () => toast('Failed to save fields', 'error'),
  });

  const publishMutation = useMutation({
    mutationFn: () => templatesApi.publish(id!),
    onSuccess: () => {
      toast('Template published', 'success');
      navigate(`/templates/${id}`);
    },
    onError: () => toast('Failed to publish', 'error'),
  });

  // ===== Zoom =====
  const zoomIn = () => setZoom((z) => ZOOM_LEVELS[Math.min(ZOOM_LEVELS.indexOf(z) + 1, ZOOM_LEVELS.length - 1)] ?? z);
  const zoomOut = () => setZoom((z) => ZOOM_LEVELS[Math.max(ZOOM_LEVELS.indexOf(z) - 1, 0)] ?? z);

  // ===== Render =====
  if (templateQuery.isLoading) return <PageSpinner />;

  const pageFields = fields.filter((f) => f.pageNumber === currentPage);

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      {/* Top toolbar */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/templates/${id}`)}>
            <ChevronLeft className="h-4 w-4" /> Back
          </Button>
          <span className="text-sm font-medium text-gray-700">{template?.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setPreviewMode(!previewMode)}>
            <Eye className="h-4 w-4" /> {previewMode ? 'Edit' : 'Preview'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
            <Save className="h-4 w-4" /> Save
          </Button>
          <Button size="sm" onClick={() => publishMutation.mutate()} loading={publishMutation.isPending}>
            <Upload className="h-4 w-4" /> Publish
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left toolbar — field types */}
        {!previewMode && (
          <div className="w-48 shrink-0 overflow-y-auto border-r border-gray-200 bg-white p-2">
            <p className="mb-2 px-2 text-xs font-semibold uppercase text-gray-500">Fields</p>
            {FIELD_TYPES.map((ft) => (
              <button
                key={ft.type}
                onClick={() => setActiveToolType(activeToolType === ft.type ? null : ft.type)}
                className={cn(
                  'mb-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                  activeToolType === ft.type
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-50',
                )}
              >
                {ft.icon}
                {ft.label}
              </button>
            ))}
          </div>
        )}

        {/* Center — PDF canvas + overlay */}
        <div className="flex flex-1 flex-col overflow-hidden bg-gray-100">
          {/* Page nav + zoom */}
          <div className="flex items-center justify-center gap-4 border-b border-gray-200 bg-white px-4 py-2">
            <Button variant="ghost" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600">
              Page {currentPage} / {totalPages}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <div className="mx-4 h-4 w-px bg-gray-300" />
            <Button variant="ghost" size="sm" onClick={zoomOut}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600">{Math.round(zoom * 100)}%</span>
            <Button variant="ghost" size="sm" onClick={zoomIn}>
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>

          {/* Scrollable canvas area */}
          <div className="flex-1 overflow-auto p-4">
            <div
              className="relative mx-auto shadow-lg"
              style={{
                width: currentPageMeta ? currentPageMeta.width * zoom : undefined,
                height: currentPageMeta ? currentPageMeta.height * zoom : undefined,
              }}
            >
              <canvas ref={canvasRef} className="block" />

              {/* Field overlay */}
              <div
                ref={overlayRef}
                className={cn('absolute inset-0', activeToolType && 'cursor-crosshair')}
                onClick={handleOverlayClick}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              >
                {currentPageMeta &&
                  pageFields.map((field) => {
                    const displayW = currentPageMeta.width * zoom;
                    const displayH = currentPageMeta.height * zoom;
                    const left = field.normalizedX * displayW;
                    const top = field.normalizedY * displayH;
                    const width = field.normalizedWidth * displayW;
                    const height = field.normalizedHeight * displayH;
                    const isSelected = field.localId === selectedFieldId;

                    return (
                      <div
                        key={field.localId}
                        className={cn(
                          'absolute flex items-center justify-center border text-xs transition-shadow',
                          isSelected
                            ? 'border-primary-500 bg-primary-50/70 shadow-md ring-2 ring-primary-300'
                            : 'border-blue-400 bg-blue-50/60 hover:border-blue-500',
                          previewMode && 'pointer-events-none',
                        )}
                        style={{ left, top, width, height }}
                        onMouseDown={(e) => handleFieldMouseDown(e, field.localId)}
                      >
                        <span className="truncate px-1 text-[10px] font-medium text-gray-700">
                          {field.label || field.fieldType}
                        </span>

                        {/* Resize handle */}
                        {isSelected && !previewMode && (
                          <div
                            className="absolute -bottom-1 -right-1 h-3 w-3 cursor-se-resize rounded-full bg-primary-500"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setResizing(field.localId);
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>

        {/* Right sidebar — field properties */}
        {!previewMode && (
          <div className="w-72 shrink-0 overflow-y-auto border-l border-gray-200 bg-white p-4">
            {selectedField ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-900">Field Properties</h3>
                  <button
                    onClick={() => deleteField(selectedField.localId)}
                    className="rounded p-1 text-red-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="rounded-md bg-gray-50 p-2 text-xs text-gray-500">
                  <GripVertical className="mb-1 inline h-3 w-3" /> {selectedField.fieldType}
                </div>

                <Input
                  label="Label"
                  value={selectedField.label}
                  onChange={(e) => updateField(selectedField.localId, { label: e.target.value })}
                />

                <Select
                  label="Recipient Role"
                  value={selectedField.recipientRole}
                  onChange={(e) => updateField(selectedField.localId, { recipientRole: e.target.value })}
                  options={[
                    { value: 'signer_1', label: 'Signer 1' },
                    { value: 'signer_2', label: 'Signer 2' },
                    { value: 'signer_3', label: 'Signer 3' },
                    { value: 'approver_1', label: 'Approver 1' },
                  ]}
                />

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="field-required"
                    checked={selectedField.required}
                    onChange={(e) => updateField(selectedField.localId, { required: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300 text-primary-600"
                  />
                  <label htmlFor="field-required" className="text-sm text-gray-700">
                    Required
                  </label>
                </div>

                <Input
                  label="Default Value"
                  value={selectedField.defaultValue}
                  onChange={(e) => updateField(selectedField.localId, { defaultValue: e.target.value })}
                />

                <Input
                  label="Placeholder"
                  value={selectedField.placeholder}
                  onChange={(e) => updateField(selectedField.localId, { placeholder: e.target.value })}
                />

                <Input
                  label="Tab Order"
                  type="number"
                  value={String(selectedField.tabOrder)}
                  onChange={(e) =>
                    updateField(selectedField.localId, { tabOrder: parseInt(e.target.value) || 0 })
                  }
                />

                {/* Position info */}
                <div className="rounded-md border border-gray-200 p-2">
                  <p className="mb-1 text-xs font-medium text-gray-500">Position (normalized)</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                    <span>X: {selectedField.normalizedX.toFixed(4)}</span>
                    <span>Y: {selectedField.normalizedY.toFixed(4)}</span>
                    <span>W: {selectedField.normalizedWidth.toFixed(4)}</span>
                    <span>H: {selectedField.normalizedHeight.toFixed(4)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-gray-400">Select a field to edit its properties</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
