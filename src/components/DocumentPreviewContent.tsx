import DOMPurify from 'dompurify';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ImageOff,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import mammoth from 'mammoth/mammoth.browser';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as XLSX from 'xlsx';
import type { StorageEntry } from '../types/storage';
import { getExtensionLabel, getFileExtension } from '../utils/fileUtils';
import { FileIcon } from './FileIcon';

function configurePdfWorker(useCdnFallback = false) {
  const cdnUrl = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  if (useCdnFallback) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = cdnUrl;
    return;
  }
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      pdfWorkerUrl ||
      new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString() ||
      cdnUrl;
  } catch {
    pdfjsLib.GlobalWorkerOptions.workerSrc = cdnUrl;
  }
}

configurePdfWorker(false);

interface DocumentPreviewContentProps {
  file: StorageEntry;
  publicUrl: string;
  downloadUrl: string;
}

function PreviewFallback({
  title,
  description,
  publicUrl,
  downloadUrl,
  filename,
  icon,
}: {
  title: string;
  description: string;
  publicUrl: string;
  downloadUrl: string;
  filename: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center space-y-4">
      <div className="mx-auto w-11 h-11 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600">
        {icon ?? <AlertCircle className="w-5 h-5 text-amber-600" />}
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {publicUrl && (
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka di Tab Baru</span>
          </a>
        )}
        {downloadUrl && (
          <a
            href={downloadUrl}
            download={filename}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh {filename}</span>
          </a>
        )}
      </div>
    </div>
  );
}

/* Safe recursive DOM-to-React converter for sanitized Mammoth HTML */
function renderSanitizedNode(node: ChildNode, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    renderSanitizedNode(child, `${key}-${idx}`)
  );

  switch (tag) {
    case 'h1':
      return (
        <h1 key={key} className="text-xl font-bold text-slate-900 mt-5 mb-2.5">
          {children}
        </h1>
      );
    case 'h2':
      return (
        <h2 key={key} className="text-lg font-bold text-slate-900 mt-4 mb-2">
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} className="text-base font-semibold text-slate-900 mt-3.5 mb-1.5">
          {children}
        </h3>
      );
    case 'h4':
    case 'h5':
    case 'h6':
      return (
        <h4 key={key} className="text-sm font-semibold text-slate-900 mt-3 mb-1">
          {children}
        </h4>
      );
    case 'p':
      return (
        <p key={key} className="text-sm text-slate-700 leading-relaxed mb-3">
          {children.length > 0 ? children : <br />}
        </p>
      );
    case 'ul':
      return (
        <ul key={key} className="list-disc pl-6 space-y-1 text-sm text-slate-700 mb-3">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="list-decimal pl-6 space-y-1 text-sm text-slate-700 mb-3">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} className="leading-relaxed">
          {children}
        </li>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="px-4 py-2 my-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 italic"
        >
          {children}
        </blockquote>
      );
    case 'table':
      return (
        <div key={key} className="overflow-x-auto my-4 border border-slate-200 rounded-lg">
          <table className="min-w-full border-collapse text-xs text-slate-700">
            {children}
          </table>
        </div>
      );
    case 'thead':
      return (
        <thead key={key} className="bg-slate-100 text-slate-900 font-semibold">
          {children}
        </thead>
      );
    case 'tbody':
      return <tbody key={key}>{children}</tbody>;
    case 'tr':
      return (
        <tr key={key} className="border-b border-slate-200 last:border-b-0">
          {children}
        </tr>
      );
    case 'th':
      return (
        <th
          key={key}
          className="px-3 py-2 text-left font-semibold border-r border-slate-200 last:border-r-0 bg-slate-50"
        >
          {children}
        </th>
      );
    case 'td':
      return (
        <td
          key={key}
          className="px-3 py-2 align-top border-r border-slate-200 last:border-r-0"
        >
          {children}
        </td>
      );
    case 'strong':
    case 'b':
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <span key={key} className="underline underline-offset-2">
          {children}
        </span>
      );
    case 's':
    case 'del':
      return (
        <del key={key} className="line-through text-slate-500">
          {children}
        </del>
      );
    case 'sup':
      return <sup key={key}>{children}</sup>;
    case 'sub':
      return <sub key={key}>{children}</sub>;
    case 'br':
      return <br key={key} />;
    case 'hr':
      return <hr key={key} className="my-4 border-slate-200" />;
    case 'a': {
      const href = el.getAttribute('href') ?? '';
      const isSafeHref =
        href.startsWith('https://') ||
        href.startsWith('http://') ||
        href.startsWith('mailto:');
      if (!isSafeHref) {
        return <Fragment key={key}>{children}</Fragment>;
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal-700 underline underline-offset-2 hover:text-teal-900"
        >
          {children}
        </a>
      );
    }
    case 'img': {
      const src = el.getAttribute('src') ?? '';
      const alt = el.getAttribute('alt') ?? 'Gambar dokumen';
      const isSafeImg =
        src.startsWith('data:image/') ||
        src.startsWith('https://') ||
        src.startsWith('http://');
      if (!isSafeImg) return null;
      return (
        <img
          key={key}
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className="max-w-full h-auto my-3 rounded border border-slate-200"
        />
      );
    }
    default:
      return <Fragment key={key}>{children}</Fragment>;
  }
}

/* 1. PDF Previewer via pdfjs-dist (<canvas>) */
function PdfPreview({
  publicUrl,
  downloadUrl,
  filename,
}: {
  publicUrl: string;
  downloadUrl: string;
  filename: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [containerWidth, setContainerWidth] = useState(720);

  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track modal viewport container width for responsive fit-to-width scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      updateWidth();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pdfDoc]);

  // Fetch PDF bytes & open document via pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function loadPdf() {
      if (!publicUrl) {
        setError('URL publik dokumen PDF tidak tersedia.');
        setIsLoadingDoc(false);
        return;
      }

      setIsLoadingDoc(true);
      setError(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setZoomLevel(1);

      try {
        const response = await fetch(publicUrl);
        if (!response.ok) {
          throw new Error(`Server mengembalikan status ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);

        let doc: pdfjsLib.PDFDocumentProxy;
        try {
          configurePdfWorker(false);
          activeTask = pdfjsLib.getDocument({ data: bytes.slice() });
          doc = await activeTask.promise;
        } catch {
          // Retry once using CDN worker if local worker failed to load
          configurePdfWorker(true);
          activeTask = pdfjsLib.getDocument({ data: bytes.slice() });
          doc = await activeTask.promise;
        }

        if (cancelled) {
          await activeTask.destroy();
          return;
        }

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Gagal memuat atau merender dokumen PDF (${err.message}).`
              : 'Gagal memuat pratinjau dokumen PDF.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingDoc(false);
        }
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (activeTask) {
        activeTask.destroy().catch(() => {});
      }
    };
  }, [publicUrl]);

  // Render active page onto <canvas>
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    setIsRenderingPage(true);
    try {
      const page = await pdfDoc.getPage(currentPage);
      const unscaledViewport = page.getViewport({ scale: 1 });
      const availableWidth = Math.max(280, containerWidth - 36);
      const fitScale = Math.min(
        Math.max(availableWidth / unscaledViewport.width, 0.5),
        2.0
      );
      const effectiveScale = fitScale * zoomLevel;
      const viewport = page.getViewport({ scale: effectiveScale });

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const renderTask = page.render({
        canvasContext: context,
        canvas,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      });

      renderTaskRef.current = renderTask;
      await renderTask.promise;
    } catch (err) {
      const isCancelled =
        err instanceof Error &&
        (err.name === 'RenderingCancelledException' ||
          err.message.toLowerCase().includes('cancel'));
      if (!isCancelled) {
        setError(
          err instanceof Error
            ? `Gagal merender halaman PDF (${err.message}).`
            : 'Gagal merender halaman PDF.'
        );
      }
    } finally {
      setIsRenderingPage(false);
    }
  }, [pdfDoc, currentPage, zoomLevel, containerWidth]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  if (isLoadingDoc) {
    return (
      <div className="h-[55vh] min-h-[360px] rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        <p className="text-xs font-medium">
          Mengunduh dan menyiapkan pratinjau PDF...
        </p>
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <PreviewFallback
        title="Gagal menampilkan pratinjau PDF"
        description={
          error ||
          'Dokumen PDF tidak dapat dirender. Gunakan tombol Buka di Tab Baru atau Unduh untuk melihat dokumen.'
        }
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={filename}
        icon={<FileText className="w-5 h-5 text-rose-600" />}
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* PDF Page Navigation & Zoom Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            aria-label="Halaman Sebelumnya"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Halaman Sebelumnya</span>
          </button>

          <span className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
            Halaman {currentPage} dari {numPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages}
            aria-label="Halaman Berikutnya"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="hidden sm:inline">Halaman Berikutnya</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setZoomLevel((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
            }
            disabled={zoomLevel <= 0.5}
            aria-label="Perkecil zoom"
            title="Perkecil"
            className="p-1.5 text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setZoomLevel(1)}
            title="Reset zoom ke 100%"
            className="px-2.5 py-1 text-xs font-mono tabular-nums font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>{Math.round(zoomLevel * 100)}%</span>
            {zoomLevel !== 1 && <RotateCcw className="w-3 h-3 text-slate-500" />}
          </button>

          <button
            type="button"
            onClick={() =>
              setZoomLevel((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
            }
            disabled={zoomLevel >= 2.5}
            aria-label="Perbesar zoom"
            title="Perbesar"
            className="p-1.5 text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative rounded-lg border border-slate-200 bg-slate-200/70 p-4 max-h-[65vh] min-h-[420px] overflow-auto flex justify-center items-start"
      >
        {isRenderingPage && (
          <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/95 border border-slate-200 shadow-xs text-[11px] font-medium text-slate-700 pointer-events-none">
            <Loader2 className="w-3 h-3 animate-spin text-teal-600" />
            <span>Merender...</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          aria-label={`Halaman ${currentPage} dari ${filename}`}
          className="bg-white shadow-sm rounded-xs block mx-auto"
        />
      </div>
    </div>
  );
}

/* 2. DOCX Previewer via Mammoth */
function DocxPreview({
  publicUrl,
  downloadUrl,
  filename,
}: {
  publicUrl: string;
  downloadUrl: string;
  filename: string;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [htmlContent, setHtmlContent] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadDocx() {
      if (!publicUrl) {
        setError('URL publik dokumen tidak tersedia.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setHtmlContent('');

      try {
        const response = await fetch(publicUrl);
        if (!response.ok) {
          throw new Error(`Server mengembalikan status ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const result = await mammoth.convertToHtml({ arrayBuffer });
        const cleanHtml = DOMPurify.sanitize(result.value, {
          USE_PROFILES: { html: true },
        });

        if (!cancelled) {
          setHtmlContent(cleanHtml);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Gagal membaca atau mengonversi file Word (${err.message}).`
              : 'Gagal memuat pratinjau dokumen Word (.docx).'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDocx();
    return () => {
      cancelled = true;
    };
  }, [publicUrl]);

  const renderedNodes = useMemo(() => {
    if (!htmlContent) return null;
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    return Array.from(doc.body.childNodes).map((child, idx) =>
      renderSanitizedNode(child, `docx-${idx}`)
    );
  }, [htmlContent]);

  if (loading) {
    return (
      <div className="h-[50vh] min-h-[320px] rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        <p className="text-xs font-medium">
          Memuat dan mengonversi dokumen Word (.docx)...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <PreviewFallback
        title="Gagal menampilkan pratinjau dokumen Word"
        description={error}
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={filename}
        icon={<FileText className="w-5 h-5 text-sky-600" />}
      />
    );
  }

  if (!htmlContent.trim()) {
    return (
      <PreviewFallback
        title="Dokumen Word kosong atau tidak memiliki teks"
        description="File .docx ini tidak menghasilkan konten teks yang dapat ditampilkan. Anda tetap dapat mengunduh file aslinya."
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={filename}
        icon={<FileText className="w-5 h-5 text-sky-600" />}
      />
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-100/70 p-3 sm:p-5 max-h-[65vh] overflow-y-auto">
      <article className="max-w-3xl mx-auto bg-white rounded-lg border border-slate-200 p-6 sm:p-8 shadow-xs">
        {renderedNodes}
      </article>
    </div>
  );
}

/* 3. XLSX Previewer via SheetJS */
function XlsxPreview({
  publicUrl,
  downloadUrl,
  filename,
}: {
  publicUrl: string;
  downloadUrl: string;
  filename: string;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheets, setSheets] = useState<Record<string, string[][]>>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');

  useEffect(() => {
    let cancelled = false;

    async function loadWorkbook() {
      if (!publicUrl) {
        setError('URL publik spreadsheet tidak tersedia.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setSheets({});
      setSheetNames([]);
      setActiveSheet('');

      try {
        const response = await fetch(publicUrl);
        if (!response.ok) {
          throw new Error(`Server mengembalikan status ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('Workbook tidak memiliki sheet.');
        }

        const parsedSheets: Record<string, string[][]> = {};
        for (const name of workbook.SheetNames) {
          const worksheet = workbook.Sheets[name];
          const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
            header: 1,
            defval: '',
            blankrows: false,
          });
          parsedSheets[name] = rawRows.map((row) =>
            Array.isArray(row)
              ? row.map((cell) =>
                  cell === null || cell === undefined ? '' : String(cell)
                )
              : []
          );
        }

        if (!cancelled) {
          setSheets(parsedSheets);
          setSheetNames(workbook.SheetNames);
          setActiveSheet(workbook.SheetNames[0]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Gagal membaca atau mem-parsing file Excel (${err.message}).`
              : 'Gagal memuat pratinjau spreadsheet Excel (.xlsx).'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadWorkbook();
    return () => {
      cancelled = true;
    };
  }, [publicUrl]);

  if (loading) {
    return (
      <div className="h-[50vh] min-h-[320px] rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
        <p className="text-xs font-medium">
          Memuat dan mem-parsing spreadsheet Excel (.xlsx)...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <PreviewFallback
        title="Gagal menampilkan pratinjau Excel"
        description={error}
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={filename}
        icon={<FileSpreadsheet className="w-5 h-5 text-emerald-700" />}
      />
    );
  }

  const activeRows = sheets[activeSheet] ?? [];
  const maxCols = activeRows.reduce(
    (max, row) => Math.max(max, row.length),
    0
  );
  const headerRow = activeRows[0] ?? [];
  const bodyRows = activeRows.slice(1);

  return (
    <div className="space-y-3">
      {sheetNames.length > 1 && (
        <div
          role="tablist"
          aria-label="Pemilih sheet Excel"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {sheetNames.map((name) => {
            const isSelected = name === activeSheet;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveSheet(name)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}

      {activeRows.length === 0 || maxCols === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
          Sheet <span className="font-semibold text-slate-700">{activeSheet}</span>{' '}
          kosong.
        </div>
      ) : (
        <div className="overflow-auto max-h-[65vh] rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full border-collapse text-xs text-slate-800">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300">
              <tr>
                <th className="w-10 px-2.5 py-2 text-center font-mono tabular-nums text-[11px] font-semibold text-slate-500 border-r border-slate-200 bg-slate-100">
                  #
                </th>
                {Array.from({ length: maxCols }).map((_, colIdx) => (
                  <th
                    key={`h-${colIdx}`}
                    className="px-3 py-2 text-left font-semibold text-slate-900 border-r border-slate-200 last:border-r-0 whitespace-nowrap"
                  >
                    {headerRow[colIdx] || `Kolom ${colIdx + 1}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {bodyRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={maxCols + 1}
                    className="px-4 py-6 text-center text-slate-500"
                  >
                    Hanya terdapat baris header pada sheet ini.
                  </td>
                </tr>
              ) : (
                bodyRows.map((row, rowIdx) => (
                  <tr
                    key={`r-${rowIdx}`}
                    className="hover:bg-teal-50/35 transition-colors"
                  >
                    <td className="px-2.5 py-2 text-center font-mono tabular-nums text-[11px] text-slate-400 border-r border-slate-200 bg-slate-50/60">
                      {rowIdx + 2}
                    </td>
                    {Array.from({ length: maxCols }).map((_, colIdx) => {
                      const val = row[colIdx] ?? '';
                      const isNumeric =
                        val !== '' && !Number.isNaN(Number(val));
                      return (
                        <td
                          key={`c-${rowIdx}-${colIdx}`}
                          className={`px-3 py-2 border-r border-slate-200 last:border-r-0 whitespace-nowrap ${
                            isNumeric ? 'font-mono tabular-nums text-right' : ''
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* 4. Image Previewer (JPG / JPEG) */
function ImagePreview({
  publicUrl,
  downloadUrl,
  filename,
}: {
  publicUrl: string;
  downloadUrl: string;
  filename: string;
}) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [publicUrl]);

  if (!publicUrl || imageError) {
    return (
      <PreviewFallback
        title="Gambar gagal dimuat"
        description="File gambar tidak dapat ditampilkan dari URL publik. Pastikan bucket bersifat publik atau coba unduh file langsung."
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={filename}
        icon={<ImageOff className="w-5 h-5 text-amber-600" />}
      />
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center p-4 max-h-[65vh] overflow-auto">
      <img
        src={publicUrl}
        alt={filename}
        referrerPolicy="no-referrer"
        onError={() => setImageError(true)}
        className="max-w-full max-h-[58vh] object-contain rounded shadow-xs"
      />
    </div>
  );
}

export function DocumentPreviewContent({
  file,
  publicUrl,
  downloadUrl,
}: DocumentPreviewContentProps) {
  const ext = getFileExtension(file.name);

  if (ext === '.pdf') {
    return (
      <PdfPreview
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={file.name}
      />
    );
  }

  if (ext === '.docx') {
    return (
      <DocxPreview
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={file.name}
      />
    );
  }

  if (ext === '.xlsx') {
    return (
      <XlsxPreview
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={file.name}
      />
    );
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    return (
      <ImagePreview
        publicUrl={publicUrl}
        downloadUrl={downloadUrl}
        filename={file.name}
      />
    );
  }

  return (
    <PreviewFallback
      title={`Pratinjau tidak tersedia untuk format ${getExtensionLabel(file.name)}`}
      description="Silakan unduh dokumen atau buka URL publiknya di tab baru."
      publicUrl={publicUrl}
      downloadUrl={downloadUrl}
      filename={file.name}
      icon={<FileIcon type="file" filename={file.name} size="sm" />}
    />
  );
}
