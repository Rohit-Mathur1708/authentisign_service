import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { signingApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageSpinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';
import * as pdfjsLib from 'pdfjs-dist';
import { CheckCircle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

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
}

type Step = 'loading' | 'signing' | 'complete' | 'error';

export default function SignerPage() {
  const { token } = useParams<{ token: string }>();

  const [step, setStep] = useState<Step>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pageWidth, setPageWidth] = useState(612);
  const [pageHeight, setPageHeight] = useState(792);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fields, setFields] = useState<SigningField[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Validate token and get session
  const sessionQuery = useQuery({
    queryKey: ['signing-session', token],
    queryFn: () => signingApi.getSession(token!),
    enabled: !!token,
  });

  // Start session
  const startMutation = useMutation({
    mutationFn: () => signingApi.startSession(token!),
    onSuccess: (res) => {
      setSessionId(res.sessionId || res.id);
      setStep('signing');
    },
    onError: () => {
      setErrorMsg('Failed to start signing session');
      setStep('error');
    },
  });

  // Initialize from session data
  useEffect(() => {
    const data = sessionQuery.data;
    if (!data) return;

    if (data.error || data.statusCode) {
      setErrorMsg(data.message || 'Invalid or expired link');
      setStep('error');
      return;
    }

    // Extract fields
    const signingFields: SigningField[] = (data.fields ?? data.templateFields ?? []).map(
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
        placeholder: (f.placeholder as string) || '',
        defaultValue: (f.defaultValue as string) || '',
      }),
    );
    setFields(signingFields);

    // Set default values
    const defaults: Record<string, string> = {};
    signingFields.forEach((f) => {
      if (f.defaultValue) defaults[f.id] = f.defaultValue;
    });
    setFieldValues(defaults);

    // Load PDF
    const pdfUrl = data.documentUrl || data.pdfUrl;
    if (pdfUrl) {
      pdfjsLib.getDocument(pdfUrl).promise.then((doc) => {
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        doc.getPage(1).then((page) => {
          const vp = page.getViewport({ scale: 1 });
          setPageWidth(vp.width);
          setPageHeight(vp.height);
        });
      });
    }

    // Auto-start session
    startMutation.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionQuery.data]);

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
      page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp });
    });
    return () => { cancelled = true; };
  }, [pdfDoc, currentPage, zoom]);

  // Submit fields
  const submitMutation = useMutation({
    mutationFn: () => {
      const values = Object.entries(fieldValues).map(([fieldId, value]) => ({
        templateFieldId: fieldId,
        value,
      }));
      return signingApi.submitFields(token!, sessionId!, { fieldValues: values });
    },
  });

  // Complete signing
  const completeMutation = useMutation({
    mutationFn: () => signingApi.complete(token!, sessionId!),
    onSuccess: () => setStep('complete'),
    onError: () => setErrorMsg('Failed to complete signing'),
  });

  const handleComplete = async () => {
    // Validate required fields
    const missing = fields.filter((f) => f.required && !fieldValues[f.id]);
    if (missing.length > 0) {
      setErrorMsg(`Please fill all required fields (${missing.length} remaining)`);
      return;
    }
    setErrorMsg('');
    await submitMutation.mutateAsync();
    completeMutation.mutate();
  };

  const updateFieldValue = useCallback((fieldId: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
  }, []);

  const pageFields = fields.filter((f) => f.pageNumber === currentPage);

  // ===== Render States =====
  if (sessionQuery.isLoading || step === 'loading') return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <PageSpinner />
        <p className="mt-4 text-gray-500">Loading signing session…</p>
      </div>
    </div>
  );

  if (step === 'error') return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <p className="text-lg font-medium text-red-600">{errorMsg}</p>
        <p className="mt-2 text-sm text-gray-500">Please contact the sender for a new signing link.</p>
      </div>
    </div>
  );

  if (step === 'complete') return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
        <h1 className="mt-4 text-2xl font-bold text-gray-900">Signing Complete!</h1>
        <p className="mt-2 text-gray-500">Thank you. All parties will be notified when the document is fully executed.</p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-gray-100">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
        <span className="text-lg font-bold text-primary-600">SignDoc</span>
        <Button onClick={handleComplete} loading={submitMutation.isPending || completeMutation.isPending}>
          Complete Signing
        </Button>
      </header>

      {errorMsg && (
        <div className="mx-auto mt-2 max-w-xl rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>
      )}

      {/* Page nav + zoom */}
      <div className="flex items-center justify-center gap-4 bg-white py-2 shadow-sm">
        <Button variant="ghost" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm text-gray-600">Page {currentPage} / {totalPages}</span>
        <Button variant="ghost" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <div className="mx-2 h-4 w-px bg-gray-300" />
        <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-sm text-gray-600">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.min(2, z + 0.25))}>
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>

      {/* PDF + fields */}
      <div className="flex-1 overflow-auto p-4">
        <div
          className="relative mx-auto shadow-lg"
          style={{ width: pageWidth * zoom, height: pageHeight * zoom }}
        >
          <canvas ref={canvasRef} className="block" />

          {/* Field overlays */}
          <div className="absolute inset-0">
            {pageFields.map((field) => {
              const left = field.normalizedX * pageWidth * zoom;
              const top = field.normalizedY * pageHeight * zoom;
              const w = field.normalizedWidth * pageWidth * zoom;
              const h = field.normalizedHeight * pageHeight * zoom;
              const value = fieldValues[field.id] ?? '';

              return (
                <div
                  key={field.id}
                  className={cn(
                    'absolute border-2',
                    value ? 'border-green-400 bg-green-50/50' : field.required ? 'border-red-400 bg-red-50/50' : 'border-blue-400 bg-blue-50/50',
                  )}
                  style={{ left, top, width: w, height: h }}
                >
                  {field.fieldType === 'CHECKBOX' ? (
                    <input
                      type="checkbox"
                      checked={value === 'true'}
                      onChange={(e) => updateFieldValue(field.id, e.target.checked ? 'true' : '')}
                      className="h-full w-full cursor-pointer"
                    />
                  ) : field.fieldType === 'SIGNATURE' || field.fieldType === 'INITIALS' ? (
                    <button
                      onClick={() => updateFieldValue(field.id, value ? '' : field.fieldType === 'SIGNATURE' ? '[Signed]' : '[Initialed]')}
                      className={cn(
                        'flex h-full w-full items-center justify-center text-xs font-medium',
                        value ? 'text-green-700' : 'text-gray-400',
                      )}
                    >
                      {value || `Click to ${field.fieldType === 'SIGNATURE' ? 'sign' : 'initial'}`}
                    </button>
                  ) : (
                    <Input
                      className="h-full w-full border-none bg-transparent p-1 text-xs shadow-none focus:ring-0"
                      value={value}
                      placeholder={field.placeholder || field.label}
                      onChange={(e) => updateFieldValue(field.id, e.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
