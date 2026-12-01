import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileText,
  FolderTree,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  convertPdfBatchToImages,
  convertSinglePdfPageToBlob,
  loadPdfDocumentFromFile,
  parsePageRangeExpression,
  PdfPasswordRequiredError,
  renderPdfPageToCanvas,
  renderPdfThumbnailDataUrl,
  type BulkConversionProgress,
  type BulkPdfConversionItem,
  type BulkZipStructure,
  type PDFDocumentProxy,
  type RasterBackgroundMode,
  type RasterDpiPreset,
  type RasterImageFormat,
  type TargetFileSizePreset,
} from "../../lib/pdf-to-image/pdf-engine";
import { createSamplePdfFile } from "../../lib/pdf-to-image/sample-pdf";
import { cn } from "../../lib/utils";
import { ThemeToggle } from "../ThemeToggle";
import { RasterSeoGuide } from "./RasterSeoGuide";

interface PdfThumbnail {
  dataUrl: string;
  width: number;
  height: number;
}

interface PdfQueueItem {
  id: string;
  file: File;
  fileName: string;
  fileBytes: number;
  status: "loading" | "ready" | "password" | "error";
  errorMessage?: string;
  isWrongPassword?: boolean;
  doc: PDFDocumentProxy | null;
  pageCount: number;
  selectedPages: Set<number>;
  thumbnails: Record<number, PdfThumbnail>;
  rangeInput: string;
}

interface LightboxState {
  pdfId: string;
  pageNumber: number;
}

const FORMAT_OPTIONS: Array<{ id: RasterImageFormat; label: string; plural: string }> = [
  { id: "jpeg", label: "JPG", plural: "JPGs" },
  { id: "png", label: "PNG", plural: "PNGs" },
  { id: "webp", label: "WebP", plural: "WebPs" },
];

const DPI_OPTIONS: Array<{ value: RasterDpiPreset; label: string; hint: string }> = [
  { value: 150, label: "150 DPI", hint: "Web" },
  { value: 200, label: "200 DPI", hint: "Standard" },
  { value: 300, label: "300 DPI", hint: "Print" },
];

const SIZE_PRESET_OPTIONS: Array<{ id: TargetFileSizePreset; label: string }> = [
  { id: "best", label: "Best" },
  { id: "100kb", label: "< 100 KB" },
  { id: "200kb", label: "< 200 KB" },
  { id: "300kb", label: "< 300 KB" },
  { id: "500kb", label: "< 500 KB" },
];

function createQueueId(): string {
  return `pdf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function padPage(pageNumber: number, totalPages: number): string {
  const width = Math.max(2, String(totalPages).length);
  return String(pageNumber).padStart(width, "0");
}

function stripPdfExtension(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "").trim() || fileName;
}

function formatByteLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function createAllPagesSet(pageCount: number): Set<number> {
  const set = new Set<number>();
  for (let i = 1; i <= pageCount; i++) {
    set.add(i);
  }
  return set;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === "AbortError"
    : Boolean(err && typeof err === "object" && "name" in err && err.name === "AbortError");
}

function RasterLogoMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Back stacked frame */}
      <path
        d="M5.75 5.25V4C5.75 3.58579 6.08579 3.25 6.5 3.25H16C16.4142 3.25 16.75 3.58579 16.75 4V13.5C16.75 13.9142 16.4142 14.25 16 14.25H14.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.52"
      />
      {/* Front primary image frame */}
      <rect
        x="3.25"
        y="5.75"
        width="11"
        height="11"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.55"
      />
      {/* Crisp minimal horizon/frame lines inside */}
      <path
        d="M5.75 13.75L8.25 11.1L10.1 12.85L11.75 11.45"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.82"
      />
      {/* Emerald status corner dot (sibling of Rectify) */}
      <circle cx="16.25" cy="3.75" r="1.5" fill="#10b981" />
    </svg>
  );
}

interface LightboxModalProps {
  item: PdfQueueItem;
  pageNumber: number;
  format: RasterImageFormat;
  background: RasterBackgroundMode;
  isDownloading: boolean;
  onClose: () => void;
  onChangePage: (nextPage: number) => void;
  onDownloadPage: () => void;
}

function PageLightboxModal({
  item,
  pageNumber,
  format,
  background,
  isDownloading,
  onClose,
  onChangePage,
  onDownloadPage,
}: LightboxModalProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [isRendering, setIsRendering] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const effectiveBackground: RasterBackgroundMode = format === "jpeg" ? "white" : background;
  const canGoPrev = pageNumber > 1;
  const canGoNext = pageNumber < item.pageCount;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft" && canGoPrev) {
        event.preventDefault();
        onChangePage(pageNumber - 1);
      } else if (event.key === "ArrowRight" && canGoNext) {
        event.preventDefault();
        onChangePage(pageNumber + 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, onChangePage, pageNumber, canGoPrev, canGoNext]);

  useEffect(() => {
    const doc = item.doc;
    const host = canvasHostRef.current;
    if (!doc || !host) return;

    let cancelled = false;
    let renderedCanvas: HTMLCanvasElement | null = null;
    setIsRendering(true);
    setRenderError(null);
    setDimensions(null);
    host.innerHTML = "";

    void (async () => {
      try {
        const canvas = await renderPdfPageToCanvas(doc, pageNumber, {
          dpi: 180,
          background: effectiveBackground,
          maxEdgePx: 2600,
        });

        if (cancelled) {
          canvas.width = 0;
          canvas.height = 0;
          return;
        }

        renderedCanvas = canvas;
        canvas.className = "block max-h-[72dvh] max-w-full h-auto w-auto object-contain";
        host.innerHTML = "";
        host.appendChild(canvas);
        setDimensions({ width: canvas.width, height: canvas.height });
      } catch (err: unknown) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : "Could not render page preview.");
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderedCanvas) {
        renderedCanvas.width = 0;
        renderedCanvas.height = 0;
      }
      if (host) {
        host.innerHTML = "";
      }
    };
  }, [item.doc, pageNumber, effectiveBackground]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview page ${pageNumber} of ${item.fileName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e2e6ee] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#111318]"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#e2e6ee] px-4 py-3 dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#111318] sm:text-sm dark:text-[#f4f5f7]">
              {item.fileName}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#5c6370] dark:text-[#9098a6]">
              Page {padPage(pageNumber, item.pageCount)} / {padPage(item.pageCount, item.pageCount)}
              {dimensions ? ` · ${dimensions.width} × ${dimensions.height} px (180 DPI)` : ""}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {item.pageCount > 1 ? (
              <div className="mr-1 inline-flex items-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]">
                <button
                  type="button"
                  onClick={() => onChangePage(pageNumber - 1)}
                  disabled={!canGoPrev}
                  aria-label="Previous page"
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#111318] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#f4f5f7] dark:hover:bg-white/[0.08]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangePage(pageNumber + 1)}
                  disabled={!canGoNext}
                  aria-label="Next page"
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#111318] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#f4f5f7] dark:hover:bg-white/[0.08]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={onDownloadPage}
              disabled={isDownloading}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#111318] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
            >
              {isDownloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Download Page</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] transition-colors hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Canvas viewport */}
        <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-auto bg-[#eaedf2] p-4 sm:p-6 dark:bg-[#0b0d12]">
          {isRendering ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#e2e6ee] bg-white px-4 py-2.5 text-xs font-medium text-[#111318] shadow-sm dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]">
              <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
              <span>Rendering high-resolution preview…</span>
            </div>
          ) : null}

          {renderError ? (
            <div className="flex max-w-sm flex-col items-center gap-2 rounded-xl border border-red-500/20 bg-white p-5 text-center dark:bg-[#171a21]">
              <AlertCircle className="h-5 w-5 text-red-500" />
              <p className="text-xs text-[#5c6370] dark:text-[#9098a6]">{renderError}</p>
            </div>
          ) : null}

          <div
            ref={canvasHostRef}
            className={cn(
              "overflow-hidden rounded-lg border border-black/10 shadow-md dark:border-white/10",
              effectiveBackground === "transparent"
                ? "bg-[length:16px_16px] bg-[linear-gradient(45deg,#d8dde6_25%,transparent_25%),linear-gradient(-45deg,#d8dde6_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#d8dde6_75%),linear-gradient(-45deg,transparent_75%,#d8dde6_75%)] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-white dark:bg-[linear-gradient(45deg,#1d222c_25%,transparent_25%),linear-gradient(-45deg,#1d222c_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1d222c_75%),linear-gradient(-45deg,transparent_75%,#1d222c_75%)] dark:bg-[#12151c]"
                : "bg-white",
              (isRendering || renderError) && "hidden",
            )}
          />
        </div>
      </div>
    </div>
  );
}

export function RasterStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const docsRef = useRef<Set<PDFDocumentProxy>>(new Set());
  const liveIdsRef = useRef<Set<string>>(new Set());
  const itemsRef = useRef<PdfQueueItem[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [pdfItems, setPdfItems] = useState<PdfQueueItem[]>([]);
  const [activePdfId, setActivePdfId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  // Password unlock form state (scoped to currently active locked PDF)
  const [passwordInput, setPasswordInput] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Export configuration
  const [format, setFormat] = useState<RasterImageFormat>("jpeg");
  const [dpi, setDpi] = useState<RasterDpiPreset>(200);
  const [background, setBackground] = useState<RasterBackgroundMode>("white");
  const [targetSize, setTargetSize] = useState<TargetFileSizePreset>("best");
  const [zipStructure, setZipStructure] = useState<BulkZipStructure>("folders");
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);

  // Conversion & download state
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<BulkConversionProgress | null>(null);
  const [downloadingPageKey, setDownloadingPageKey] = useState<string | null>(null);

  // Lightbox preview modal
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  // Keep refs synced with state for async tasks
  itemsRef.current = pdfItems;

  // Release all PDF.js documents and abort active tasks on unmount
  useEffect(() => {
    const trackedDocs = docsRef.current;
    return () => {
      abortControllerRef.current?.abort();
      for (const doc of trackedDocs) {
        void doc.destroy().catch(() => {});
      }
      trackedDocs.clear();
    };
  }, []);

  // Reset local password field when switching active PDF
  useEffect(() => {
    setPasswordInput("");
    setIsUnlocking(false);
  }, [activePdfId]);

  const activePdf = useMemo(() => {
    if (pdfItems.length === 0) return null;
    return pdfItems.find((item) => item.id === activePdfId) ?? pdfItems[0];
  }, [pdfItems, activePdfId]);

  const lightboxItem = useMemo(() => {
    if (!lightbox) return null;
    const found = pdfItems.find((item) => item.id === lightbox.pdfId);
    if (!found || found.status !== "ready" || !found.doc) return null;
    return found;
  }, [lightbox, pdfItems]);

  const hasFiles = pdfItems.length > 0;

  const readyItems = useMemo(
    () => pdfItems.filter((item) => item.status === "ready" && item.doc !== null),
    [pdfItems],
  );

  const unlockedPdfCount = readyItems.length;

  const totalSelectedPages = useMemo(
    () => readyItems.reduce((sum, item) => sum + item.selectedPages.size, 0),
    [readyItems],
  );

  const activeFormatMeta = useMemo(
    () => FORMAT_OPTIONS.find((opt) => opt.id === format) ?? FORMAT_OPTIONS[0],
    [format],
  );

  // Progressive sequential thumbnail rendering for the currently active PDF
  const activeReadyId = activePdf?.status === "ready" ? activePdf.id : null;
  const activeReadyDoc = activePdf?.status === "ready" ? activePdf.doc : null;
  const activeReadyPageCount = activePdf?.status === "ready" ? activePdf.pageCount : 0;

  useEffect(() => {
    if (!activeReadyId || !activeReadyDoc || activeReadyPageCount < 1) {
      return;
    }

    let cancelled = false;

    const run = async () => {
      for (let pageNum = 1; pageNum <= activeReadyPageCount; pageNum++) {
        if (cancelled) return;

        const current = itemsRef.current.find((item) => item.id === activeReadyId);
        if (!current || current.doc !== activeReadyDoc) {
          return;
        }
        if (current.thumbnails[pageNum]) {
          continue;
        }

        try {
          const thumb = await renderPdfThumbnailDataUrl(activeReadyDoc, pageNum, 240);
          if (cancelled) return;

          setPdfItems((prev) =>
            prev.map((item) => {
              if (item.id !== activeReadyId || item.doc !== activeReadyDoc) {
                return item;
              }
              return {
                ...item,
                thumbnails: {
                  ...item.thumbnails,
                  [pageNum]: thumb,
                },
              };
            }),
          );
        } catch {
          // If the document was destroyed mid-render or a page failed, continue gracefully
          if (cancelled) return;
        }

        // Yield cleanly to keep scrolling & interactions 60fps
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [activeReadyId, activeReadyDoc, activeReadyPageCount]);

  // Add one or more PDF files to the queue
  const handleAddFiles = useCallback(async (incomingFiles: File[]) => {
    const validPdfs = incomingFiles.filter(isPdfFile);
    const skippedCount = incomingFiles.length - validPdfs.length;

    if (skippedCount > 0) {
      toast.error(
        skippedCount === 1
          ? "1 non-PDF file was skipped. Raster accepts PDF files."
          : `${skippedCount} non-PDF files were skipped. Raster accepts PDF files.`,
      );
    }

    if (validPdfs.length === 0) return;

    const placeholders: PdfQueueItem[] = validPdfs.map((file) => {
      const id = createQueueId();
      liveIdsRef.current.add(id);
      return {
        id,
        file,
        fileName: file.name,
        fileBytes: file.size,
        status: "loading",
        doc: null,
        pageCount: 0,
        selectedPages: new Set<number>(),
        thumbnails: {},
        rangeInput: "",
      };
    });

    setPdfItems((prev) => [...prev, ...placeholders]);
    setActivePdfId((prev) => prev ?? placeholders[0].id);

    // Parse files sequentially to stay memory-safe on mobile & bulk loads
    for (const placeholder of placeholders) {
      if (!liveIdsRef.current.has(placeholder.id)) {
        continue;
      }

      try {
        const loaded = await loadPdfDocumentFromFile(placeholder.file);

        if (!liveIdsRef.current.has(placeholder.id)) {
          void loaded.doc.destroy().catch(() => {});
          continue;
        }

        docsRef.current.add(loaded.doc);
        const allSelected = createAllPagesSet(loaded.pageCount);

        setPdfItems((prev) =>
          prev.map((item) =>
            item.id === placeholder.id
              ? {
                  ...item,
                  status: "ready",
                  doc: loaded.doc,
                  pageCount: loaded.pageCount,
                  selectedPages: allSelected,
                  errorMessage: undefined,
                  isWrongPassword: false,
                }
              : item,
          ),
        );
      } catch (err: unknown) {
        if (!liveIdsRef.current.has(placeholder.id)) {
          continue;
        }

        if (err instanceof PdfPasswordRequiredError) {
          setPdfItems((prev) =>
            prev.map((item) =>
              item.id === placeholder.id
                ? {
                    ...item,
                    status: "password",
                    isWrongPassword: err.isIncorrectPassword,
                    errorMessage: err.message,
                  }
                : item,
            ),
          );
        } else {
          const message =
            err instanceof Error && err.message.trim()
              ? err.message
              : "Could not open this PDF file. It may be corrupted or unsupported.";
          setPdfItems((prev) =>
            prev.map((item) =>
              item.id === placeholder.id
                ? {
                    ...item,
                    status: "error",
                    errorMessage: message,
                  }
                : item,
            ),
          );
        }
      }
    }
  }, []);

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files ? Array.from(event.target.files) : [];
      event.target.value = "";
      if (files.length === 0) return;
      void handleAddFiles(files);
    },
    [handleAddFiles],
  );

  const handleDropFiles = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsDragOver(false);
      const files = event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
      if (files.length === 0) return;
      void handleAddFiles(files);
    },
    [handleAddFiles],
  );

  const handleTrySamplePdf = useCallback(async () => {
    if (isLoadingSample) return;
    setIsLoadingSample(true);
    try {
      const sampleFile = await createSamplePdfFile();
      await handleAddFiles([sampleFile]);
    } catch {
      toast.error("Could not generate the sample PDF.");
    } finally {
      setIsLoadingSample(false);
    }
  }, [isLoadingSample, handleAddFiles]);

  const handleRemovePdf = useCallback(
    (idToRemove: string) => {
      if (isConverting) {
        toast.error("Cancel the current conversion before removing files.");
        return;
      }

      liveIdsRef.current.delete(idToRemove);

      const target = itemsRef.current.find((item) => item.id === idToRemove);
      if (target?.doc) {
        docsRef.current.delete(target.doc);
        void target.doc.destroy().catch(() => {});
      }

      if (lightbox?.pdfId === idToRemove) {
        setLightbox(null);
      }

      setPdfItems((prev) => {
        const idx = prev.findIndex((item) => item.id === idToRemove);
        const next = prev.filter((item) => item.id !== idToRemove);
        if (activePdfId === idToRemove) {
          const fallback = next[Math.min(idx, next.length - 1)] ?? null;
          setActivePdfId(fallback ? fallback.id : null);
        }
        return next;
      });
    },
    [activePdfId, isConverting, lightbox?.pdfId],
  );

  const handleClearAll = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsConverting(false);
    setProgress(null);
    setLightbox(null);
    setMobileSettingsOpen(false);

    for (const item of itemsRef.current) {
      liveIdsRef.current.delete(item.id);
      if (item.doc) {
        docsRef.current.delete(item.doc);
        void item.doc.destroy().catch(() => {});
      }
    }

    setPdfItems([]);
    setActivePdfId(null);
  }, []);

  const handleUnlockPdf = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (!activePdf || activePdf.status !== "password" || isUnlocking) return;

      const trimmed = passwordInput;
      if (!trimmed) {
        toast.error("Enter the PDF password to unlock.");
        return;
      }

      const targetId = activePdf.id;
      setIsUnlocking(true);

      try {
        const loaded = await loadPdfDocumentFromFile(activePdf.file, trimmed);

        if (!liveIdsRef.current.has(targetId)) {
          void loaded.doc.destroy().catch(() => {});
          return;
        }

        docsRef.current.add(loaded.doc);
        const allSelected = createAllPagesSet(loaded.pageCount);

        setPdfItems((prev) =>
          prev.map((item) =>
            item.id === targetId
              ? {
                  ...item,
                  status: "ready",
                  doc: loaded.doc,
                  pageCount: loaded.pageCount,
                  selectedPages: allSelected,
                  errorMessage: undefined,
                  isWrongPassword: false,
                }
              : item,
          ),
        );
        setPasswordInput("");
        toast.success(`Unlocked ${activePdf.fileName}`);
      } catch (err: unknown) {
        if (err instanceof PdfPasswordRequiredError) {
          setPdfItems((prev) =>
            prev.map((item) =>
              item.id === targetId
                ? {
                    ...item,
                    isWrongPassword: true,
                    errorMessage: "Incorrect password. Please try again.",
                  }
                : item,
            ),
          );
        } else {
          toast.error(err instanceof Error ? err.message : "Could not unlock this PDF.");
        }
      } finally {
        setIsUnlocking(false);
      }
    },
    [activePdf, isUnlocking, passwordInput],
  );

  // Page selection handlers
  const handleTogglePage = useCallback((pdfId: string, pageNumber: number) => {
    setPdfItems((prev) =>
      prev.map((item) => {
        if (item.id !== pdfId) return item;
        const nextSet = new Set(item.selectedPages);
        if (nextSet.has(pageNumber)) {
          nextSet.delete(pageNumber);
        } else {
          nextSet.add(pageNumber);
        }
        return { ...item, selectedPages: nextSet };
      }),
    );
  }, []);

  const handleSelectAllPages = useCallback((pdfId: string) => {
    setPdfItems((prev) =>
      prev.map((item) => {
        if (item.id !== pdfId || item.status !== "ready") return item;
        return {
          ...item,
          selectedPages: createAllPagesSet(item.pageCount),
          rangeInput: "",
        };
      }),
    );
  }, []);

  const handleSelectNoPages = useCallback((pdfId: string) => {
    setPdfItems((prev) =>
      prev.map((item) => {
        if (item.id !== pdfId || item.status !== "ready") return item;
        return {
          ...item,
          selectedPages: new Set<number>(),
          rangeInput: "",
        };
      }),
    );
  }, []);

  const handleRangeInputChange = useCallback((pdfId: string, value: string) => {
    setPdfItems((prev) =>
      prev.map((item) => (item.id === pdfId ? { ...item, rangeInput: value } : item)),
    );
  }, []);

  const handleApplyPageRange = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (!activePdf || activePdf.status !== "ready") return;

      const parsed = parsePageRangeExpression(activePdf.rangeInput, activePdf.pageCount);
      if (parsed.length === 0 && activePdf.rangeInput.trim().length > 0) {
        toast.error("Enter valid page numbers like 1, 3-5");
        return;
      }

      setPdfItems((prev) =>
        prev.map((item) =>
          item.id === activePdf.id ? { ...item, selectedPages: new Set(parsed) } : item,
        ),
      );
    },
    [activePdf],
  );

  // Quick single-page download (from page card or lightbox)
  const handleQuickDownloadPage = useCallback(
    async (item: PdfQueueItem, pageNumber: number) => {
      if (!item.doc) return;
      const key = `${item.id}:${pageNumber}`;
      if (downloadingPageKey !== null || isConverting) return;

      setDownloadingPageKey(key);
      try {
        const result = await convertSinglePdfPageToBlob(item.doc, pageNumber, item.fileName, {
          format,
          dpi,
          background,
          targetSize,
          pagePadLength: Math.max(2, String(item.pageCount).length),
        });
        triggerBlobDownload(result.blob, result.fileName);
        toast.success(`Saved ${result.fileName} (${formatByteLabel(result.bytes)})`);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Could not export this page.");
      } finally {
        setDownloadingPageKey(null);
      }
    },
    [downloadingPageKey, isConverting, format, dpi, background, targetSize],
  );

  // Batch export (1 page -> single image, >1 page -> ZIP archive)
  const handleBatchExport = useCallback(async () => {
    if (isConverting || totalSelectedPages === 0) return;

    const batchItems: BulkPdfConversionItem[] = [];
    for (const item of readyItems) {
      if (!item.doc || item.selectedPages.size === 0) continue;
      batchItems.push({
        id: item.id,
        fileName: item.fileName,
        doc: item.doc,
        selectedPages: Array.from(item.selectedPages).sort((a, b) => a - b),
      });
    }

    if (batchItems.length === 0) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsConverting(true);
    setProgress({
      completedPages: 0,
      totalPages: totalSelectedPages,
      currentFileName: batchItems[0].fileName,
      currentPageNumber: batchItems[0].selectedPages[0],
    });

    try {
      const result = await convertPdfBatchToImages(batchItems, {
        format,
        dpi,
        background,
        targetSize,
        zipStructure,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      triggerBlobDownload(result.blob, result.fileName);

      if (result.kind === "single") {
        toast.success(`Saved ${result.fileName} (${formatByteLabel(result.bytes)})`);
      } else {
        toast.success(
          `Downloaded ${result.imageCount} ${activeFormatMeta.plural} (${formatByteLabel(result.bytes)})`,
        );
      }
    } catch (err: unknown) {
      if (isAbortError(err)) {
        toast("Conversion cancelled.");
      } else {
        toast.error(err instanceof Error ? err.message : "Could not complete conversion.");
      }
    } finally {
      abortControllerRef.current = null;
      setIsConverting(false);
      setProgress(null);
    }
  }, [
    isConverting,
    totalSelectedPages,
    readyItems,
    format,
    dpi,
    background,
    targetSize,
    zipStructure,
    activeFormatMeta.plural,
  ]);

  const handleCancelConversion = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  // Primary Export CTA label
  const primaryCtaLabel = useMemo(() => {
    if (totalSelectedPages === 0) return "Select pages to export";
    if (totalSelectedPages === 1) return `Download ${activeFormatMeta.label}`;
    return `Download ${totalSelectedPages} ${activeFormatMeta.plural} (ZIP)`;
  }, [totalSelectedPages, activeFormatMeta]);

  // Compact mobile summary line
  const mobileSettingsSummary = useMemo(() => {
    const sizeLabel =
      format === "png"
        ? background === "transparent"
          ? "Transparent"
          : "Lossless"
        : (SIZE_PRESET_OPTIONS.find((s) => s.id === targetSize)?.label ?? "Best");
    return `${activeFormatMeta.label} · ${dpi} DPI · ${sizeLabel}`;
  }, [activeFormatMeta.label, dpi, format, background, targetSize]);

  // Export settings panel JSX (shared between desktop right rail and mobile drawer)
  const settingsControlsContent = (
    <div className="space-y-4">
      {/* Format */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">Format</span>
          <span className="font-mono text-[10.5px] text-[#6b7280] dark:text-[#7c8594]">
            {format === "jpeg" ? "Smallest size" : format === "png" ? "Lossless" : "Modern web"}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Output image format"
          className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[#e2e6ee] bg-[#f1f3f6] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]"
        >
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={format === opt.id}
              onClick={() => setFormat(opt.id)}
              className={cn(
                "h-8 cursor-pointer rounded-md text-xs font-medium transition-colors",
                format === opt.id
                  ? "bg-white text-[#111318] shadow-xs dark:bg-[#242a34] dark:text-[#f4f5f7]"
                  : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Resolution (DPI) */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">Resolution</span>
          <span className="font-mono text-[10.5px] text-[#6b7280] dark:text-[#7c8594]">DPI</span>
        </div>
        <div
          role="radiogroup"
          aria-label="Output resolution"
          className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[#e2e6ee] bg-[#f1f3f6] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]"
        >
          {DPI_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={dpi === opt.value}
              onClick={() => setDpi(opt.value)}
              className={cn(
                "flex h-10 cursor-pointer flex-col items-center justify-center rounded-md leading-tight transition-colors",
                dpi === opt.value
                  ? "bg-white text-[#111318] shadow-xs dark:bg-[#242a34] dark:text-[#f4f5f7]"
                  : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
              )}
            >
              <span className="font-mono text-[11px] font-semibold tabular-nums">{opt.label}</span>
              <span className="text-[10px] opacity-75">{opt.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Background (PNG or WebP only) */}
      {format !== "jpeg" ? (
        <div>
          <span className="text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">Background</span>
          <div
            role="radiogroup"
            aria-label="Page background"
            className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-[#e2e6ee] bg-[#f1f3f6] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]"
          >
            {(
              [
                { id: "white", label: "White Paper" },
                { id: "transparent", label: "Transparent" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={background === opt.id}
                onClick={() => setBackground(opt.id)}
                className={cn(
                  "h-8 cursor-pointer rounded-md text-xs font-medium transition-colors",
                  background === opt.id
                    ? "bg-white text-[#111318] shadow-xs dark:bg-[#242a34] dark:text-[#f4f5f7]"
                    : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Max Size per Image */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">
            Max Size per Image
          </span>
        </div>
        {format === "png" ? (
          <p className="mt-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#5c6370] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6]">
            PNG is lossless — switch to JPG or WebP for KB limits.
          </p>
        ) : (
          <div
            role="radiogroup"
            aria-label="Maximum file size per image"
            className="mt-1.5 flex flex-wrap gap-1.5"
          >
            {SIZE_PRESET_OPTIONS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={targetSize === preset.id}
                onClick={() => setTargetSize(preset.id)}
                className={cn(
                  "h-7 cursor-pointer rounded-md px-2.5 font-mono text-[11px] font-medium tabular-nums transition-colors",
                  targetSize === preset.id
                    ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                    : "border border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] hover:border-[#cbd1dc] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:border-white/[0.16] dark:hover:text-[#f4f5f7]",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bulk ZIP Layout (only when >1 unlocked PDF loaded) */}
      {unlockedPdfCount > 1 ? (
        <div>
          <span className="text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">
            Bulk ZIP Layout
          </span>
          <div
            role="radiogroup"
            aria-label="Bulk ZIP folder layout"
            className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-[#e2e6ee] bg-[#f1f3f6] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={zipStructure === "folders"}
              onClick={() => setZipStructure("folders")}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                zipStructure === "folders"
                  ? "bg-white text-[#111318] shadow-xs dark:bg-[#242a34] dark:text-[#f4f5f7]"
                  : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
              )}
            >
              <FolderTree className="h-3.5 w-3.5 shrink-0" />
              <span>Folders per PDF</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={zipStructure === "flat"}
              onClick={() => setZipStructure("flat")}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors",
                zipStructure === "flat"
                  ? "bg-white text-[#111318] shadow-xs dark:bg-[#242a34] dark:text-[#f4f5f7]"
                  : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
              )}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>Flat Archive</span>
            </button>
          </div>
          <p className="mt-1.5 truncate font-mono text-[10.5px] text-[#6b7280] dark:text-[#7c8594]">
            {zipStructure === "folders"
              ? `brief/brief-p01.${format === "jpeg" ? "jpg" : format}`
              : `brief-p01.${format === "jpeg" ? "jpg" : format}`}
          </p>
        </div>
      ) : null}
    </div>
  );

  const progressPercent = progress
    ? Math.min(100, Math.round((progress.completedPages / Math.max(1, progress.totalPages)) * 100))
    : 0;

  return (
    <div
      onDragOver={(e) => {
        if (!hasFiles) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!hasFiles) return;
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        if (!hasFiles) return;
        handleDropFiles(e);
      }}
      className={cn(
        "relative flex w-full flex-col bg-[#f7f8fa] text-[#111318] dark:bg-[#090a0d] dark:text-[#f4f5f7]",
        hasFiles ? "h-[100dvh] overflow-hidden" : "min-h-[100dvh]",
      )}
    >
      {/* Hidden multi-PDF file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Active-workbench drag-over overlay */}
      {hasFiles && isDragOver ? (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#090a0d]/45 p-4 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#059669] bg-white px-8 py-7 text-center shadow-xl dark:border-[#10b981] dark:bg-[#111318]">
            <Upload className="h-6 w-6 text-[#059669] dark:text-[#10b981]" />
            <p className="text-sm font-semibold text-[#111318] dark:text-[#f4f5f7]">
              Drop PDF files to add to queue
            </p>
          </div>
        </div>
      ) : null}

      {/* Top Studio Header (h-13 sm:h-14) */}
      <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-1.5 border-b border-[#e2e6ee] bg-white px-2 sm:h-14 sm:gap-2.5 sm:px-4 dark:border-white/[0.08] dark:bg-[#111318]">
        {/* Left: Tools link + hairline + RasterLogoMark + Raster */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Link
            to="/tools"
            aria-label="Back to Tools"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] sm:w-auto sm:px-2 dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Tools</span>
          </Link>

          <span className="h-4 w-px shrink-0 bg-[#e2e6ee] dark:bg-white/[0.1]" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-2 text-[#111318] dark:text-[#f4f5f7]">
            <RasterLogoMark />
            <span
              className={cn(
                "font-display text-sm font-semibold tracking-tight",
                hasFiles ? "hidden sm:inline" : "inline",
              )}
            >
              Raster
            </span>
          </div>
        </div>

        {/* Center: Compact summary pill (when files loaded) */}
        <div className="flex min-w-0 items-center justify-center">
          {hasFiles ? (
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#e2e6ee] bg-[#f7f8fa] px-2.5 py-1 font-mono text-[11px] font-medium text-[#475060] tabular-nums sm:px-3 dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#b2bac7]">
              <span className="sm:hidden">
                {unlockedPdfCount} PDF · {totalSelectedPages}p
              </span>
              <span className="hidden truncate sm:inline">
                {unlockedPdfCount} {unlockedPdfCount === 1 ? "PDF" : "PDFs"} · {totalSelectedPages}{" "}
                {totalSelectedPages === 1 ? "page" : "pages"} selected
              </span>
            </div>
          ) : null}
        </div>

        {/* Right: + Add PDFs + Clear (when files loaded) + ThemeToggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hasFiles ? (
            <>
              <button
                type="button"
                onClick={handleOpenFilePicker}
                disabled={isConverting}
                aria-label="Add PDFs"
                title="Add PDFs"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] disabled:opacity-45 sm:w-auto sm:px-2.5 dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16] dark:hover:bg-[#1e232c]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add PDFs</span>
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                aria-label="Clear all PDFs"
                title="Clear all PDFs"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] sm:w-auto sm:px-2.5 dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16] dark:hover:bg-[#1e232c]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </>
          ) : null}

          <ThemeToggle className="border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] hover:border-[#cbd1dc] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:border-white/[0.16] dark:hover:text-[#f4f5f7]" />
        </div>
      </header>

      {/* Main Workspace */}
      <main className={cn("flex min-h-0 flex-1 flex-col", hasFiles && "overflow-hidden")}>
        {!hasFiles ? (
          <>
            {/* Empty Landing Stage (above the fold) */}
            <div className="mx-auto flex min-h-[calc(100dvh-3.25rem)] w-full max-w-3xl flex-col justify-center px-4 py-8 sm:min-h-[calc(100dvh-3.5rem)] sm:px-6 sm:py-12">
              <div className="text-center">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111318] sm:text-3xl dark:text-[#f4f5f7]">
                  Convert single or bulk PDFs into crisp images
                </h1>
                <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                  Turn one or dozens of PDF files into high-resolution JPG, PNG, or WebP images —
                  100% private in your browser.
                </p>
              </div>

              {/* Unified Generous Dashed Dropzone Card */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsDragOver(false);
                  }
                }}
                onDrop={handleDropFiles}
                className={cn(
                  "mt-7 rounded-2xl border border-dashed bg-white px-5 py-9 transition-colors sm:px-8 sm:py-12 dark:bg-[#111318]",
                  isDragOver
                    ? "border-[#059669] bg-[#059669]/[0.04] dark:border-[#10b981] dark:bg-[#059669]/[0.08]"
                    : "border-[#cfd5df] hover:border-[#adb6c5] dark:border-white/[0.14] dark:hover:border-white/[0.24]",
                )}
              >
                <div className="flex flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#e2e6ee] bg-[#f7f8fa] text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]">
                    <Upload className="h-5 w-5" />
                  </div>

                  <p className="mt-4 text-sm font-medium text-[#111318] dark:text-[#f4f5f7]">
                    Drag &amp; drop one or multiple PDF files here
                  </p>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={handleOpenFilePicker}
                      disabled={isLoadingSample}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#111318] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
                    >
                      <FileText className="h-4 w-4" />
                      <span>Select PDF Files</span>
                    </button>
                  </div>

                  <p className="mt-5 font-mono text-[11px] text-[#7b8291] dark:text-[#6d7584]">
                    Supports single or bulk PDFs · Instant ZIP export for multi-page batches
                  </p>
                </div>
              </div>

              {/* Quiet Sample PDF Trigger */}
              <div className="mt-4 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => void handleTrySamplePdf()}
                  disabled={isLoadingSample}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#5c6370] transition-colors hover:text-[#111318] disabled:opacity-55 dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]"
                >
                  {isLoadingSample ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3b82f6]" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 opacity-80" />
                  )}
                  <span>
                    {isLoadingSample ? "Generating sample PDF…" : "Try with a 3-page sample PDF"}
                  </span>
                </button>
              </div>
            </div>

            {/* Below-the-fold SEO / GEO Guide */}
            <RasterSeoGuide />
          </>
        ) : (
          /* Active 3-Pane Desktop / Responsive Mobile Bulk Workbench */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
            {/* Mobile Compact Horizontal PDF Chip Bar (< lg) */}
            <div className="flex h-[54px] shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#e2e6ee] bg-white px-2.5 lg:hidden dark:border-white/[0.08] dark:bg-[#111318]">
              {pdfItems.map((item) => {
                const isActive = activePdf?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border pl-2.5 pr-1 text-xs transition-colors",
                      isActive
                        ? "border-[#111318] bg-[#111318] text-white dark:border-[#f4f5f7] dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                        : "border-[#e2e6ee] bg-[#f7f8fa] text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePdfId(item.id)}
                      className="flex cursor-pointer items-center gap-1.5"
                    >
                      {item.status === "password" ? (
                        <Lock className="h-3 w-3 shrink-0 text-amber-500" />
                      ) : item.status === "error" ? (
                        <AlertCircle className="h-3 w-3 shrink-0 text-red-500" />
                      ) : item.status === "loading" ? (
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                      ) : null}
                      <span className="max-w-[116px] truncate font-medium">
                        {stripPdfExtension(item.fileName)}
                      </span>
                      {item.status === "ready" ? (
                        <span className="font-mono text-[10px] opacity-75">
                          · {item.pageCount}p
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePdf(item.id)}
                      aria-label={`Remove ${item.fileName}`}
                      className={cn(
                        "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-md transition-colors",
                        isActive
                          ? "hover:bg-white/20 dark:hover:bg-black/15"
                          : "text-[#7b8291] hover:bg-black/5 hover:text-[#111318] dark:hover:bg-white/10 dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleOpenFilePicker}
                disabled={isConverting}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[#cfd5df] px-2.5 text-xs font-medium text-[#5c6370] transition-colors hover:border-[#adb6c5] hover:text-[#111318] disabled:opacity-45 dark:border-white/[0.16] dark:text-[#9098a6] dark:hover:border-white/[0.28] dark:hover:text-[#f4f5f7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            {/* Desktop Left PDF Queue Sidebar (lg+) */}
            <aside
              aria-label="PDF file queue"
              className="hidden lg:flex lg:h-full lg:w-[236px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#e2e6ee] lg:bg-white lg:dark:border-white/[0.08] lg:dark:bg-[#111318]"
            >
              <div className="flex items-center justify-between border-b border-[#e2e6ee] px-3.5 py-2.5 dark:border-white/[0.08]">
                <span className="text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
                  PDF Queue
                </span>
                <span className="rounded-md bg-[#f1f3f6] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[#5c6370] tabular-nums dark:bg-[#171a21] dark:text-[#9098a6]">
                  {pdfItems.length}
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain p-2.5">
                {pdfItems.map((item) => {
                  const isActive = activePdf?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "group relative flex items-start gap-2 rounded-xl border p-2.5 transition-colors",
                        isActive
                          ? "border-[#111318] bg-[#f7f8fa] dark:border-white/[0.32] dark:bg-white/[0.06]"
                          : "border-transparent bg-transparent hover:border-[#e2e6ee] hover:bg-[#f7f8fa]/70 dark:hover:border-white/[0.08] dark:hover:bg-white/[0.03]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePdfId(item.id)}
                        className="flex min-w-0 flex-1 cursor-pointer flex-col text-left"
                      >
                        <div className="flex items-center gap-1.5 pr-5">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#5c6370] dark:text-[#8f97a6]" />
                          <span className="truncate text-xs font-medium text-[#111318] dark:text-[#f4f5f7]">
                            {item.fileName}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          {item.status === "ready" ? (
                            <span className="font-mono text-[10.5px] text-[#5c6370] tabular-nums dark:text-[#9098a6]">
                              {item.selectedPages.size}/{item.pageCount}{" "}
                              {item.pageCount === 1 ? "page" : "pages"}
                            </span>
                          ) : item.status === "password" ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
                              <Lock className="h-3 w-3" />
                              <span>Locked</span>
                            </span>
                          ) : item.status === "error" ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-red-600 dark:text-red-400">
                              <AlertCircle className="h-3 w-3" />
                              <span>Error</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#5c6370] dark:text-[#9098a6]">
                              <Loader2 className="h-3 w-3 animate-spin text-[#3b82f6]" />
                              <span>Loading…</span>
                            </span>
                          )}

                          <span className="font-mono text-[10px] text-[#8a919e] tabular-nums dark:text-[#666e7d]">
                            {formatByteLabel(item.fileBytes)}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemovePdf(item.id)}
                        aria-label={`Remove ${item.fileName}`}
                        title="Remove PDF"
                        className="absolute top-2 right-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#7b8291] opacity-70 transition-colors hover:bg-black/[0.06] hover:text-[#111318] hover:opacity-100 dark:text-[#7c8594] dark:hover:bg-white/[0.1] dark:hover:text-[#f4f5f7]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="shrink-0 border-t border-[#e2e6ee] p-2.5 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={handleOpenFilePicker}
                  disabled={isConverting}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#cfd5df] text-xs font-medium text-[#5c6370] transition-colors hover:border-[#adb6c5] hover:bg-[#f7f8fa] hover:text-[#111318] disabled:opacity-45 dark:border-white/[0.16] dark:text-[#9098a6] dark:hover:border-white/[0.28] dark:hover:bg-white/[0.03] dark:hover:text-[#f4f5f7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add More PDFs</span>
                </button>
              </div>
            </aside>

            {/* Center Visual Page Grid Stage */}
            <section
              aria-label="PDF pages workspace"
              className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#eaedf2] dark:bg-[#0e1015]"
            >
              {activePdf?.status === "loading" ? (
                <div className="flex flex-1 items-center justify-center p-6">
                  <div className="flex items-center gap-2.5 rounded-xl border border-[#e2e6ee] bg-white px-4 py-3 text-xs font-medium text-[#111318] shadow-xs dark:border-white/[0.08] dark:bg-[#161920] dark:text-[#f4f5f7]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
                    <span>Reading {activePdf.fileName}…</span>
                  </div>
                </div>
              ) : activePdf?.status === "password" ? (
                /* Centered Unlock PDF Card */
                <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
                  <div className="w-full max-w-sm rounded-2xl border border-[#e2e6ee] bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#111318]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Lock className="h-4 w-4" />
                    </div>
                    <h2 className="mt-4 font-display text-base font-semibold text-[#111318] dark:text-[#f4f5f7]">
                      Unlock protected PDF
                    </h2>
                    <p className="mt-1 truncate font-mono text-xs text-[#5c6370] dark:text-[#9098a6]">
                      {activePdf.fileName}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                      Enter the document password to inspect and convert its pages locally in your
                      browser.
                    </p>

                    <form onSubmit={(e) => void handleUnlockPdf(e)} className="mt-4 space-y-3">
                      <div>
                        <label htmlFor="raster-pdf-password" className="sr-only">
                          PDF password
                        </label>
                        <input
                          id="raster-pdf-password"
                          type="password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Enter PDF password"
                          autoComplete="off"
                          className="h-9 w-full rounded-lg border border-[#d6dce6] bg-[#f7f8fa] px-3 text-xs text-[#111318] outline-none transition-colors focus:border-[#3b82f6] focus:bg-white dark:border-white/[0.12] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:focus:border-[#3b82f6] dark:focus:bg-[#111318]"
                        />
                        {activePdf.isWrongPassword ? (
                          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                            {activePdf.errorMessage || "Incorrect password. Please try again."}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isUnlocking || passwordInput.length === 0}
                          className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-45 dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
                        >
                          {isUnlocking ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          <span>{isUnlocking ? "Unlocking…" : "Unlock PDF"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemovePdf(activePdf.id)}
                          className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-3 text-xs font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
                        >
                          Remove
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              ) : activePdf?.status === "error" ? (
                <div className="flex flex-1 items-center justify-center p-6">
                  <div className="w-full max-w-sm rounded-2xl border border-[#e2e6ee] bg-white p-6 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#111318]">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400">
                      <AlertCircle className="h-4 w-4" />
                    </div>
                    <h2 className="mt-3 font-display text-sm font-semibold text-[#111318] dark:text-[#f4f5f7]">
                      Could not load PDF
                    </h2>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#5c6370] dark:text-[#9098a6]">
                      {activePdf.fileName}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                      {activePdf.errorMessage}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleRemovePdf(activePdf.id)}
                      className="mt-4 inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#f1f3f6] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]"
                    >
                      Remove File
                    </button>
                  </div>
                </div>
              ) : activePdf && activePdf.status === "ready" ? (
                <>
                  {/* Sticky Page Range & Selection Action Bar */}
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#e2e6ee] bg-white/90 px-3 py-2 backdrop-blur-md sm:px-4 dark:border-white/[0.08] dark:bg-[#111318]/90">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
                        {activePdf.fileName}
                      </span>
                      <span className="shrink-0 rounded-md bg-[#f1f3f6] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[#5c6370] tabular-nums dark:bg-[#171a21] dark:text-[#9098a6]">
                        {activePdf.selectedPages.size}/{activePdf.pageCount} selected
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <form onSubmit={handleApplyPageRange} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={activePdf.rangeInput}
                          onChange={(e) => handleRangeInputChange(activePdf.id, e.target.value)}
                          placeholder="e.g. 1, 3-5"
                          aria-label="Page range"
                          className="h-7 w-24 rounded-md border border-[#d6dce6] bg-[#f7f8fa] px-2 font-mono text-[11px] text-[#111318] outline-none transition-colors placeholder:text-[#8d95a4] focus:border-[#3b82f6] focus:bg-white sm:w-28 dark:border-white/[0.1] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:placeholder:text-[#666e7d] dark:focus:border-[#3b82f6] dark:focus:bg-[#111318]"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-7 cursor-pointer items-center justify-center rounded-md border border-[#e2e6ee] bg-[#f7f8fa] px-2 text-[11px] font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#eef0f4] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16]"
                        >
                          Apply
                        </button>
                      </form>

                      <span
                        className="h-3.5 w-px bg-[#e2e6ee] dark:bg-white/[0.1]"
                        aria-hidden="true"
                      />

                      <button
                        type="button"
                        onClick={() => handleSelectAllPages(activePdf.id)}
                        className="inline-flex h-7 cursor-pointer items-center justify-center rounded-md px-2 text-[11px] font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectNoPages(activePdf.id)}
                        className="inline-flex h-7 cursor-pointer items-center justify-center rounded-md px-2 text-[11px] font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
                      >
                        None
                      </button>
                    </div>
                  </div>

                  {/* Independently Scrollable Visual Page Thumbnail Grid */}
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                      {Array.from({ length: activePdf.pageCount }, (_, idx) => {
                        const pageNum = idx + 1;
                        const isSelected = activePdf.selectedPages.has(pageNum);
                        const thumb = activePdf.thumbnails[pageNum];
                        const pageDownloadKey = `${activePdf.id}:${pageNum}`;
                        const isThisPageDownloading = downloadingPageKey === pageDownloadKey;

                        return (
                          <div
                            key={pageNum}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            aria-label={`Page ${pageNum}, ${isSelected ? "selected" : "not selected"}`}
                            onClick={() => handleTogglePage(activePdf.id, pageNum)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleTogglePage(activePdf.id, pageNum);
                              }
                            }}
                            className={cn(
                              "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] dark:bg-[#13161d]",
                              isSelected
                                ? "border-[#111318] shadow-[0_2px_10px_rgba(15,23,42,0.08)] dark:border-white/[0.34] dark:shadow-[0_2px_12px_rgba(0,0,0,0.4)]"
                                : "border-[#dfe4ec] hover:border-[#bcc4d3] dark:border-white/[0.08] dark:hover:border-white/[0.18]",
                            )}
                          >
                            {/* Selection check badge (top-left) */}
                            <span
                              aria-hidden="true"
                              className={cn(
                                "pointer-events-none absolute top-2.5 left-2.5 z-10 flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                                isSelected
                                  ? "border-[#111318] bg-[#111318] text-white dark:border-[#f4f5f7] dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                                  : "border-[#c7cfdc] bg-white/90 text-transparent dark:border-white/[0.24] dark:bg-[#111318]/80",
                              )}
                            >
                              <Check className="h-3 w-3 stroke-[2.75]" />
                            </span>

                            {/* Page preview frame */}
                            <div
                              className={cn(
                                "relative flex aspect-[3/4] w-full items-center justify-center bg-[#f3f5f9] p-2.5 transition-opacity dark:bg-[#0d0f14]",
                                !isSelected && "opacity-50",
                              )}
                            >
                              {thumb ? (
                                <img
                                  src={thumb.dataUrl}
                                  alt={`Page ${pageNum} of ${activePdf.fileName}`}
                                  loading="lazy"
                                  draggable={false}
                                  className="max-h-full max-w-full rounded-[3px] bg-white object-contain shadow-[0_1px_4px_rgba(15,23,42,0.14)]"
                                />
                              ) : (
                                <div className="flex h-full w-full flex-col justify-between rounded-[4px] border border-[#e5e9f0] bg-white p-3 dark:border-white/[0.06] dark:bg-[#171a21]">
                                  <div className="space-y-2">
                                    <div className="h-2 w-1/2 rounded-xs bg-[#e8ecf2] dark:bg-white/[0.06]" />
                                    <div className="h-1.5 w-full rounded-xs bg-[#eef1f6] dark:bg-white/[0.04]" />
                                    <div className="h-1.5 w-4/5 rounded-xs bg-[#eef1f6] dark:bg-white/[0.04]" />
                                  </div>
                                  <div className="h-1.5 w-1/3 rounded-xs bg-[#eef1f6] dark:bg-white/[0.04]" />
                                </div>
                              )}
                            </div>

                            {/* Bottom card toolbar */}
                            <div className="flex items-center justify-between border-t border-[#eceff4] px-2.5 py-1.5 dark:border-white/[0.06]">
                              <span className="font-mono text-[11px] font-medium text-[#475060] tabular-nums dark:text-[#a6aebc]">
                                Page {padPage(pageNum, activePdf.pageCount)}
                              </span>

                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  title={`Preview page ${pageNum}`}
                                  aria-label={`Preview page ${pageNum}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLightbox({ pdfId: activePdf.id, pageNumber: pageNum });
                                  }}
                                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#646d7d] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] dark:text-[#8c95a5] dark:hover:bg-white/[0.08] dark:hover:text-[#f4f5f7]"
                                >
                                  <Maximize2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title={`Download page ${pageNum}`}
                                  aria-label={`Download page ${pageNum}`}
                                  disabled={downloadingPageKey !== null || isConverting}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleQuickDownloadPage(activePdf, pageNum);
                                  }}
                                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#646d7d] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] disabled:opacity-45 dark:text-[#8c95a5] dark:hover:bg-white/[0.08] dark:hover:text-[#f4f5f7]"
                                >
                                  {isThisPageDownloading ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3b82f6]" />
                                  ) : (
                                    <Download className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : null}
            </section>

            {/* Right Export Controls Rail (Desktop lg+) / Collapsible Bottom Control Drawer (< lg) */}
            <aside
              aria-label="Export settings"
              className="flex w-full shrink-0 flex-col overflow-hidden border-t border-[#e2e6ee] bg-white lg:h-full lg:w-[308px] lg:border-t-0 lg:border-l dark:border-white/[0.08] dark:bg-[#111318]"
            >
              {/* Mobile Compact Summary + Settings Drawer Toggle (< lg) */}
              <div className="flex items-center justify-between border-b border-[#e2e6ee] px-3.5 py-2 lg:hidden dark:border-white/[0.08]">
                <span className="truncate font-mono text-[11px] font-medium text-[#5c6370] dark:text-[#9098a6]">
                  {mobileSettingsSummary}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSettingsOpen((prev) => !prev)}
                  aria-expanded={mobileSettingsOpen}
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#e2e6ee] bg-[#f7f8fa] px-2.5 text-[11px] font-medium text-[#111318] transition-colors hover:bg-[#eef0f4] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>Export Settings</span>
                  {mobileSettingsOpen ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronUp className="h-3 w-3" />
                  )}
                </button>
              </div>

              {/* Mobile Expandable Settings Drawer */}
              {mobileSettingsOpen ? (
                <div className="max-h-[42dvh] overflow-y-auto overscroll-contain border-b border-[#e2e6ee] p-3.5 lg:hidden dark:border-white/[0.08]">
                  {settingsControlsContent}
                </div>
              ) : null}

              {/* Desktop Independent Scrollable Settings Body (lg+) */}
              <div className="hidden lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
                <div className="border-b border-[#e2e6ee] px-4 py-2.5 dark:border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
                    Export Settings
                  </span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                  {settingsControlsContent}
                </div>
              </div>

              {/* Pinned Bottom Export Action Bar */}
              <div className="shrink-0 border-t border-[#e2e6ee] bg-white p-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-[#13161d]">
                {isConverting && progress ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[#111318] dark:text-[#f4f5f7]">
                        Converting page {Math.min(progress.completedPages + 1, progress.totalPages)}{" "}
                        of {progress.totalPages}…
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[#5c6370] tabular-nums dark:text-[#9098a6]">
                        {progressPercent}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6e9f0] dark:bg-white/[0.1]">
                      <div
                        className="h-full rounded-full bg-[#3b82f6] transition-all duration-150"
                        style={{ width: `${Math.max(4, progressPercent)}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleCancelConversion}
                      className="inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#eef0f4] dark:border-white/[0.1] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.2]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={totalSelectedPages === 0}
                    onClick={() => void handleBatchExport()}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#111318] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1f242e] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span className="truncate">{primaryCtaLabel}</span>
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* High-Resolution Quick Lightbox Preview Modal */}
      {lightbox && lightboxItem ? (
        <PageLightboxModal
          item={lightboxItem}
          pageNumber={lightbox.pageNumber}
          format={format}
          background={background}
          isDownloading={downloadingPageKey === `${lightboxItem.id}:${lightbox.pageNumber}`}
          onClose={() => setLightbox(null)}
          onChangePage={(nextPage) => setLightbox({ pdfId: lightboxItem.id, pageNumber: nextPage })}
          onDownloadPage={() => void handleQuickDownloadPage(lightboxItem, lightbox.pageNumber)}
        />
      ) : null}
    </div>
  );
}
