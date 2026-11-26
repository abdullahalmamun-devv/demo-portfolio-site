import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Code2,
  CreditCard,
  Download,
  FileImage,
  Loader2,
  Pencil,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "../../lib/theme";
import { ThemeToggle } from "../ThemeToggle";
import {
  compositeAnnotationsOnCanvas,
  EMPTY_PAGE_ANNOTATIONS,
  type PageAnnotations,
} from "../../lib/document-scanner/annotations";
import { computeTwoSidedSheetLayout } from "../../lib/document-scanner/card-stitch";
import {
  blobToDataUrl,
  isHostToRectifyMessage,
  parseEmbedConfigFromSearch,
  postMessageToEmbedHost,
  RECTIFY_EMBED_NAMESPACE,
  resolveEmbedTargetOrigin,
  sanitizeEmbedConfigPatch,
  type RectifyEmbedConfig,
  type RectifyEmbedResultPayload,
} from "../../lib/document-scanner/embed-protocol";
import { applyScanFilterToCanvas } from "../../lib/document-scanner/filters";
import {
  detectHybridDocumentQuad,
  preloadHybridMlModel,
} from "../../lib/document-scanner/hybrid-detector";
import { printCanvases, printCanvasesA4 } from "../../lib/document-scanner/pdf-export";
import {
  DEFAULT_INSET_QUAD,
  FULL_FRAME_QUAD,
  loadNormalizedImageCanvases,
  orderQuadClockwise,
  resolveDocumentOutputDimensions,
  rotateCanvas90,
  warpDocumentCanvas,
  type LoadedImageCanvases,
} from "../../lib/document-scanner/perspective";
import { createSampleDocumentFile } from "../../lib/document-scanner/sample-document";
import {
  applyExportDimensionsToCanvas,
  optimizeCanvasesToPdf,
  optimizeCanvasToTargetSize,
  TARGET_SIZE_BYTES,
  type TargetFileSizePreset,
} from "../../lib/document-scanner/size-optimizer";
import type {
  CornerQuad,
  DocumentAspectPreset,
  FilterAdjustments,
  ScanFilterMode,
} from "../../lib/document-scanner/types";
import { buildZipBlob, type ZipFileEntry } from "../../lib/document-scanner/zip-export";
import { cn } from "../../lib/utils";
import { RectifyAnnotateStage } from "./RectifyAnnotateStage";
import { RectifyCameraModal } from "./RectifyCameraModal";
import { RectifyCornerStage } from "./RectifyCornerStage";
import {
  RectifyEnhanceStage,
  type RectifyCustomFitMode,
  type RectifyExportFormat,
  type RectifyExportScope,
  type RectifyExportSizeMode,
} from "./RectifyEnhanceStage";
import { RectifyFilmstrip, type FilmstripPageItem } from "./RectifyFilmstrip";
import { RectifySeoGuide } from "./RectifySeoGuide";

type ScanWorkflowMode = "single" | "id-card";
type CardSide = "front" | "back";
type StudioStage = "empty" | "crop" | "enhance" | "annotate";

interface EnhanceSnapshot {
  filterMode: ScanFilterMode;
  aspectPreset: DocumentAspectPreset;
  adjustments: FilterAdjustments;
}

interface ScannedPageItem {
  id: string;
  fileName: string;
  loadedCanvases: LoadedImageCanvases;
  sourceVersion: number;
  // Straighten stage
  quad: CornerQuad;
  isDetected: boolean;
  isDetecting: boolean;
  cropHistory: CornerQuad[];
  cropHistoryIndex: number;
  // Enhance stage
  filterMode: ScanFilterMode;
  aspectPreset: DocumentAspectPreset;
  adjustments: FilterAdjustments;
  enhanceRotations: number;
  enhanceHistory: EnhanceSnapshot[];
  enhanceHistoryIndex: number;
  // Previews
  warpedPreviewRaw: HTMLCanvasElement | null;
  filteredPreview: HTMLCanvasElement | null;
  annotatedPreview: HTMLCanvasElement | null;
  warpSignature: string | null;
  isWarping: boolean;
  isFiltering: boolean;
  // Sign & Redact
  annotations: PageAnnotations;
  // Filmstrip thumbnail
  thumbnailUrl: string;
}

interface ScannedCardSide {
  canvas: HTMLCanvasElement;
  previewUrl: string;
  width: number;
  height: number;
}

const MAX_HISTORY = 40;
const PREVIEW_WARP_MAX_DIM = 1100;
const EXPORT_WARP_MAX_DIM = 2200;

const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 0,
  contrast: 0,
  strength: 80,
};

const ID_HUB_SIZE_PRESETS: Array<{ id: TargetFileSizePreset; label: string }> = [
  { id: "best", label: "Best" },
  { id: "100kb", label: "< 100 KB" },
  { id: "200kb", label: "< 200 KB" },
  { id: "300kb", label: "< 300 KB" },
  { id: "500kb", label: "< 500 KB" },
];

const A4_EXPORT_PORTRAIT_W = 1240;
const A4_EXPORT_PORTRAIT_H = 1754;
const A4_LANDSCAPE_RATIO = 1.15;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function resolveExportDimensionsForMode(
  natural: { width: number; height: number },
  sizeMode: RectifyExportSizeMode,
  customWidthPx: number,
  customHeightPx: number,
): { width: number; height: number } {
  if (sizeMode === "custom") {
    return {
      width: Math.max(100, Math.min(4096, Math.round(customWidthPx))),
      height: Math.max(100, Math.min(4096, Math.round(customHeightPx))),
    };
  }
  if (sizeMode === "a4") {
    const isLandscape = natural.width > natural.height * A4_LANDSCAPE_RATIO;
    return isLandscape
      ? { width: A4_EXPORT_PORTRAIT_H, height: A4_EXPORT_PORTRAIT_W }
      : { width: A4_EXPORT_PORTRAIT_W, height: A4_EXPORT_PORTRAIT_H };
  }
  return natural;
}

function createPageId(): string {
  return `page-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cloneQuad(quad: CornerQuad): CornerQuad {
  return {
    topLeft: { ...quad.topLeft },
    topRight: { ...quad.topRight },
    bottomRight: { ...quad.bottomRight },
    bottomLeft: { ...quad.bottomLeft },
  };
}

function rotateQuadClockwise90(quad: CornerQuad): CornerQuad {
  const pts = [quad.topLeft, quad.topRight, quad.bottomRight, quad.bottomLeft].map((pt) => ({
    x: Math.max(0, Math.min(1, 1 - pt.y)),
    y: Math.max(0, Math.min(1, pt.x)),
  }));
  return orderQuadClockwise(pts);
}

function applyRotations(canvas: HTMLCanvasElement, turns: number): HTMLCanvasElement {
  let out = canvas;
  const count = ((turns % 4) + 4) % 4;
  for (let i = 0; i < count; i++) {
    out = rotateCanvas90(out, true);
  }
  return out;
}

function computeWarpSignature(
  sourceVersion: number,
  quad: CornerQuad,
  aspectPreset: DocumentAspectPreset,
  rotations: number,
): string {
  const q = [
    quad.topLeft.x,
    quad.topLeft.y,
    quad.topRight.x,
    quad.topRight.y,
    quad.bottomRight.x,
    quad.bottomRight.y,
    quad.bottomLeft.x,
    quad.bottomLeft.y,
  ]
    .map((n) => n.toFixed(4))
    .join(",");
  return `${sourceVersion}|${q}|${aspectPreset}|${((rotations % 4) + 4) % 4}`;
}

function createThumbnailDataUrl(source: HTMLCanvasElement, maxDim = 220): string {
  const srcW = Math.max(1, source.width);
  const srcH = Math.max(1, source.height);
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const thumb = document.createElement("canvas");
  thumb.width = Math.max(24, Math.round(srcW * scale));
  thumb.height = Math.max(24, Math.round(srcH * scale));
  const ctx = thumb.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, thumb.width, thumb.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL("image/jpeg", 0.78);
}

function safeSlug(input: string, fallback = "rectify-document"): string {
  const cleaned = input
    .trim()
    .replace(/\.[^.]+$/, "")
    .replace(/[/\\?%*:|"<>]/g, "-")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");
  return cleaned || fallback;
}

function cleanInitialTitle(fileName: string): string {
  const stem = fileName.replace(/\.[^.]+$/, "").trim();
  return stem || "Scanned_Document";
}

function formatByteLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function isSupportedImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp|gif|avif|heic)$/i.test(file.name);
}

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function buildIdCardSheetCanvas(
  frontCanvas: HTMLCanvasElement,
  backCanvas: HTMLCanvasElement,
): HTMLCanvasElement {
  const layout = computeTwoSidedSheetLayout(
    frontCanvas.width,
    frontCanvas.height,
    backCanvas.width,
    backCanvas.height,
  );

  const sheet = document.createElement("canvas");
  sheet.width = layout.sheetWidth;
  sheet.height = layout.sheetHeight;
  const ctx = sheet.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize canvas for two-sided A4 sheet.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, layout.sheetWidth, layout.sheetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const drawCard = (
    img: HTMLCanvasElement,
    box: { x: number; y: number; width: number; height: number },
  ) => {
    ctx.drawImage(img, box.x, box.y, box.width, box.height);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.width - 1, box.height - 1);
  };

  drawCard(frontCanvas, layout.front);
  drawCard(backCanvas, layout.back);
  return sheet;
}

function computePageExportDimensions(page: ScannedPageItem): { width: number; height: number } {
  const srcW = page.loadedCanvases.exportCanvas.width;
  const srcH = page.loadedCanvases.exportCanvas.height;
  const quadPx: CornerQuad = {
    topLeft: { x: page.quad.topLeft.x * srcW, y: page.quad.topLeft.y * srcH },
    topRight: { x: page.quad.topRight.x * srcW, y: page.quad.topRight.y * srcH },
    bottomRight: { x: page.quad.bottomRight.x * srcW, y: page.quad.bottomRight.y * srcH },
    bottomLeft: { x: page.quad.bottomLeft.x * srcW, y: page.quad.bottomLeft.y * srcH },
  };
  const dims = resolveDocumentOutputDimensions(
    quadPx,
    srcW,
    srcH,
    page.aspectPreset,
    EXPORT_WARP_MAX_DIM,
  );
  return page.enhanceRotations % 2 === 1 ? { width: dims.height, height: dims.width } : dims;
}

async function renderPageFullCanvas(page: ScannedPageItem): Promise<HTMLCanvasElement> {
  const warped = await warpDocumentCanvas(
    page.loadedCanvases.exportCanvas,
    page.quad,
    page.aspectPreset,
    EXPORT_WARP_MAX_DIM,
  );
  const rotated = applyRotations(warped, page.enhanceRotations);
  const filtered = await applyScanFilterToCanvas(rotated, page.filterMode, page.adjustments);
  return compositeAnnotationsOnCanvas(filtered, page.annotations);
}

const RECTIFY_EMBED_CAPABILITIES = ["single", "id-card", "pdf", "zip", "redact", "sign", "camera"];

function maxKbToTargetSize(maxKb: 100 | 200 | 300 | 500 | null): TargetFileSizePreset {
  if (maxKb === 100) return "100kb";
  if (maxKb === 200) return "200kb";
  if (maxKb === 300) return "300kb";
  if (maxKb === 500) return "500kb";
  return "best";
}

function RectifyLogoMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M3.25 6.5V3.75C3.25 3.47386 3.47386 3.25 3.75 3.25H6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M13.5 3.25H16.25C16.5261 3.25 16.75 3.47386 16.75 3.75V6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M16.75 13.5V16.25C16.75 16.5261 16.5261 16.75 16.25 16.75H13.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.5 16.75H3.75C3.47386 16.75 3.25 16.5261 3.25 16.25V13.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.25 6.85L13.75 5.85L14.4 13.85L5.6 14.35L6.25 6.85Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <circle cx="13.75" cy="5.85" r="1.5" fill="#10b981" />
    </svg>
  );
}

export function RectifyStudio() {
  const { setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSideTargetRef = useRef<CardSide>("front");

  // Embed Widget API state (?embed=1, populated post-mount to stay SSR-safe)
  const [isEmbedMode, setIsEmbedMode] = useState(false);
  const [embedOrigin, setEmbedOrigin] = useState("*");
  const [embedReturnDataUrl, setEmbedReturnDataUrl] = useState(false);
  const [embedPrimaryLabel, setEmbedPrimaryLabel] = useState<string | null>(null);
  const [pendingEmbedTheme, setPendingEmbedTheme] = useState<"light" | "dark" | null>(null);

  const isEmbedModeRef = useRef(isEmbedMode);
  isEmbedModeRef.current = isEmbedMode;
  const embedOriginRef = useRef(embedOrigin);
  embedOriginRef.current = embedOrigin;
  const embedReturnDataUrlRef = useRef(embedReturnDataUrl);
  embedReturnDataUrlRef.current = embedReturnDataUrl;
  const embedFormatLockedRef = useRef(false);

  const [scanMode, setScanMode] = useState<ScanWorkflowMode>("single");
  const [stage, setStage] = useState<StudioStage>("empty");
  const [documentTitle, setDocumentTitle] = useState("Scanned_Document");

  const [isDragOver, setIsDragOver] = useState(false);
  const [dragOverSide, setDragOverSide] = useState<CardSide | null>(null);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  // Live Camera Modal state
  const [cameraModal, setCameraModal] = useState<{
    open: boolean;
    targetSide?: CardSide;
    title: string;
  }>({
    open: false,
    title: "Take Photo",
  });

  // Document multi-page queue
  const [pages, setPages] = useState<ScannedPageItem[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);

  // Two-Sided ID Card state + active side draft page
  const [activeCardSide, setActiveCardSide] = useState<CardSide>("front");
  const [cardDraftPage, setCardDraftPage] = useState<ScannedPageItem | null>(null);
  const [cardSides, setCardSides] = useState<Record<CardSide, ScannedCardSide | null>>({
    front: null,
    back: null,
  });
  const [isExportingHub, setIsExportingHub] = useState<"pdf" | "image" | null>(null);

  // Shared export, scope, dimensions & target size settings
  const [exportFormat, setExportFormat] = useState<RectifyExportFormat>("webp");
  const [exportScope, setExportScope] = useState<RectifyExportScope>("current");
  const [exportSizeMode, setExportSizeMode] = useState<RectifyExportSizeMode>("document");
  const [customWidthPx, setCustomWidthPx] = useState(1200);
  const [customHeightPx, setCustomHeightPx] = useState(1600);
  const [customFitMode, setCustomFitMode] = useState<RectifyCustomFitMode>("contain");
  const [targetSize, setTargetSize] = useState<TargetFileSizePreset>("best");
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [isEstimatingSize, setIsEstimatingSize] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [justCopied, setJustCopied] = useState(false);

  // Mutable refs for race guards & async callbacks
  const hasAutoSwitchedToPdfRef = useRef(false);
  const pagesRef = useRef<ScannedPageItem[]>(pages);
  pagesRef.current = pages;
  const cardDraftRef = useRef<ScannedPageItem | null>(cardDraftPage);
  cardDraftRef.current = cardDraftPage;
  const cardSidesRef = useRef(cardSides);
  cardSidesRef.current = cardSides;

  const pageDetectSeqRef = useRef<Map<string, number>>(new Map());
  const pageWarpSeqRef = useRef<Map<string, number>>(new Map());
  const pageFilterSeqRef = useRef<Map<string, number>>(new Map());
  const pageAnnotateSeqRef = useRef<Map<string, number>>(new Map());
  const pageUserMutatedRef = useRef<Set<string>>(new Set());
  const estimateSeqRef = useRef(0);

  // Warm up ONNX WASM model immediately on mount
  useEffect(() => {
    preloadHybridMlModel();
  }, []);

  // Cleanup any created object URLs on unmount
  useEffect(() => {
    return () => {
      if (cardSidesRef.current.front) URL.revokeObjectURL(cardSidesRef.current.front.previewUrl);
      if (cardSidesRef.current.back) URL.revokeObjectURL(cardSidesRef.current.back.previewUrl);
    };
  }, []);

  const activePage = useMemo<ScannedPageItem | null>(() => {
    if (scanMode === "id-card") return cardDraftPage;
    if (!activePageId) return pages[0] ?? null;
    return pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;
  }, [scanMode, cardDraftPage, pages, activePageId]);

  const activePageIndex = useMemo(() => {
    if (!activePage) return 0;
    const idx = pages.findIndex((p) => p.id === activePage.id);
    return idx >= 0 ? idx : 0;
  }, [pages, activePage]);

  const effectiveExportScope = useMemo<RectifyExportScope>(() => {
    if (scanMode !== "single" || pages.length <= 1) return "current";
    if (exportFormat !== "pdf" && exportScope === "all-merged") return "all-zip";
    return exportScope;
  }, [scanMode, pages.length, exportFormat, exportScope]);

  const handleExportFormatChange = useCallback((nextFormat: RectifyExportFormat) => {
    setExportFormat(nextFormat);
    setExportScope((prev) => {
      if (pagesRef.current.length <= 1) return "current";
      if (nextFormat !== "pdf" && prev === "all-merged") return "all-zip";
      return prev;
    });
  }, []);

  const applyEmbedConfigPatch = useCallback(
    (patch: Omit<RectifyEmbedConfig, "embed">, isInitialMount = false) => {
      if (patch.mode) {
        setScanMode(patch.mode);
      }
      if (patch.format) {
        embedFormatLockedRef.current = true;
        handleExportFormatChange(patch.format);
      }
      if (patch.maxKb !== undefined) {
        setTargetSize(maxKbToTargetSize(patch.maxKb));
      }
      if (patch.sizeMode) {
        setExportSizeMode(patch.sizeMode);
      }
      if (patch.customWidthPx !== undefined) {
        setCustomWidthPx(patch.customWidthPx);
      }
      if (patch.customHeightPx !== undefined) {
        setCustomHeightPx(patch.customHeightPx);
      }
      if (patch.theme) {
        if (isInitialMount) {
          setPendingEmbedTheme(patch.theme);
        } else {
          setTheme(patch.theme);
        }
      }
      if (patch.returnDataUrl !== undefined) {
        setEmbedReturnDataUrl(patch.returnDataUrl);
        embedReturnDataUrlRef.current = patch.returnDataUrl;
      }
      if (patch.primaryLabel !== undefined) {
        setEmbedPrimaryLabel(patch.primaryLabel || null);
      }
      if (patch.targetOrigin) {
        setEmbedOrigin(patch.targetOrigin);
        embedOriginRef.current = patch.targetOrigin;
      }
    },
    [handleExportFormatChange, setTheme],
  );

  // Apply initial embed theme after ThemeProvider finishes hydration
  useEffect(() => {
    if (!pendingEmbedTheme) return;
    setTheme(pendingEmbedTheme);
  }, [pendingEmbedTheme, setTheme]);

  // Parse ?embed=1 query params post-mount (SSR-safe, zero hydration mismatch) and announce readiness
  useEffect(() => {
    const cfg = parseEmbedConfigFromSearch(window.location.search);
    if (!cfg.embed) return;

    const resolvedOrigin = resolveEmbedTargetOrigin(cfg.targetOrigin);
    isEmbedModeRef.current = true;
    embedOriginRef.current = resolvedOrigin;
    setIsEmbedMode(true);
    setEmbedOrigin(resolvedOrigin);

    applyEmbedConfigPatch(
      {
        mode: cfg.mode,
        format: cfg.format,
        maxKb: cfg.maxKb,
        sizeMode: cfg.sizeMode,
        customWidthPx: cfg.customWidthPx,
        customHeightPx: cfg.customHeightPx,
        theme: cfg.theme,
        returnDataUrl: cfg.returnDataUrl,
        primaryLabel: cfg.primaryLabel,
      },
      true,
    );

    postMessageToEmbedHost(
      {
        namespace: RECTIFY_EMBED_NAMESPACE,
        type: "rectify:ready",
        version: "1.0",
        capabilities: RECTIFY_EMBED_CAPABILITIES,
      },
      resolvedOrigin,
    );
  }, [applyEmbedConfigPatch]);

  const handleCustomSizeChange = useCallback(
    (next: { widthPx: number; heightPx: number; fitMode: RectifyCustomFitMode }) => {
      setCustomWidthPx(next.widthPx);
      setCustomHeightPx(next.heightPx);
      setCustomFitMode(next.fitMode);
    },
    [],
  );

  const prepareCanvasForExport = useCallback(
    (fullCanvas: HTMLCanvasElement): HTMLCanvasElement =>
      applyExportDimensionsToCanvas(fullCanvas, {
        mode: exportSizeMode,
        customWidthPx,
        customHeightPx,
        customFit: customFitMode,
      }),
    [exportSizeMode, customWidthPx, customHeightPx, customFitMode],
  );

  // Unified page updater that works cleanly for both Document pages[] and ID Card draft
  const updatePageById = useCallback(
    (pageId: string, updater: (page: ScannedPageItem) => ScannedPageItem) => {
      if (cardDraftRef.current?.id === pageId) {
        setCardDraftPage((prev) => (prev && prev.id === pageId ? updater(prev) : prev));
        return;
      }
      setPages((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          if (p.id !== pageId) return p;
          changed = true;
          return updater(p);
        });
        return changed ? next : prev;
      });
    },
    [],
  );

  const getPageById = useCallback((pageId: string): ScannedPageItem | null => {
    if (cardDraftRef.current?.id === pageId) return cardDraftRef.current;
    return pagesRef.current.find((p) => p.id === pageId) ?? null;
  }, []);

  // Auto-default to merged PDF the first time a multi-page session reaches 2+ pages
  useEffect(() => {
    if (scanMode === "single" && pages.length > 1) {
      if (!hasAutoSwitchedToPdfRef.current) {
        hasAutoSwitchedToPdfRef.current = true;
        if (!embedFormatLockedRef.current) {
          setExportFormat("pdf");
          setExportScope("all-merged");
        } else {
          setExportScope((prev) =>
            prev === "current" ? (exportFormat === "pdf" ? "all-merged" : "all-zip") : prev,
          );
        }
      }
    } else if (pages.length <= 1) {
      setExportScope("current");
    }
  }, [scanMode, pages.length, exportFormat]);

  // Warp + filter preview pipeline for a given page
  const ensurePagePreviewReady = useCallback(
    async (
      pageId: string,
      overrides?: {
        quad?: CornerQuad;
        aspectPreset?: DocumentAspectPreset;
        enhanceRotations?: number;
        filterMode?: ScanFilterMode;
        adjustments?: FilterAdjustments;
        forceWarp?: boolean;
        initialPage?: ScannedPageItem;
      },
    ): Promise<boolean> => {
      const page = getPageById(pageId) ?? overrides?.initialPage ?? null;
      if (!page) return false;

      const targetQuad = overrides?.quad ?? page.quad;
      const targetAspect = overrides?.aspectPreset ?? page.aspectPreset;
      const targetRotations = overrides?.enhanceRotations ?? page.enhanceRotations;
      const targetFilter = overrides?.filterMode ?? page.filterMode;
      const targetAdj = overrides?.adjustments ?? page.adjustments;

      const nextSig = computeWarpSignature(
        page.sourceVersion,
        targetQuad,
        targetAspect,
        targetRotations,
      );

      if (
        !overrides?.forceWarp &&
        page.warpedPreviewRaw &&
        page.filteredPreview &&
        page.warpSignature === nextSig
      ) {
        return true;
      }

      const warpSeq = (pageWarpSeqRef.current.get(pageId) ?? 0) + 1;
      pageWarpSeqRef.current.set(pageId, warpSeq);
      updatePageById(pageId, (p) => ({ ...p, isWarping: true }));

      try {
        const warped = await warpDocumentCanvas(
          page.loadedCanvases.exportCanvas,
          targetQuad,
          targetAspect,
          PREVIEW_WARP_MAX_DIM,
        );
        if (pageWarpSeqRef.current.get(pageId) !== warpSeq) return false;

        const rotated = applyRotations(warped, targetRotations);
        const filtered = await applyScanFilterToCanvas(rotated, targetFilter, targetAdj);
        if (pageWarpSeqRef.current.get(pageId) !== warpSeq) return false;

        const latest = getPageById(pageId);
        if (!latest) return false;

        const annotated = await compositeAnnotationsOnCanvas(filtered, latest.annotations);
        if (pageWarpSeqRef.current.get(pageId) !== warpSeq) return false;

        const thumbnailUrl = createThumbnailDataUrl(annotated);

        updatePageById(pageId, (p) => ({
          ...p,
          warpedPreviewRaw: rotated,
          filteredPreview: filtered,
          annotatedPreview: annotated,
          warpSignature: nextSig,
          isWarping: false,
          isFiltering: false,
          thumbnailUrl: thumbnailUrl || p.thumbnailUrl,
        }));
        return true;
      } catch (err) {
        console.error("[Rectify warp]:", err);
        if (pageWarpSeqRef.current.get(pageId) === warpSeq) {
          updatePageById(pageId, (p) => ({ ...p, isWarping: false }));
          toast.error("Perspective correction failed. Try adjusting the corner handles.");
        }
        return false;
      }
    },
    [getPageById, updatePageById],
  );

  // Re-run filter only when filterMode / adjustments / warpedPreviewRaw change on active page
  const applyFilterForPage = useCallback(
    async (
      pageId: string,
      rawCanvas: HTMLCanvasElement,
      mode: ScanFilterMode,
      adj: FilterAdjustments,
    ) => {
      const seq = (pageFilterSeqRef.current.get(pageId) ?? 0) + 1;
      pageFilterSeqRef.current.set(pageId, seq);
      updatePageById(pageId, (p) => ({ ...p, isFiltering: true }));

      try {
        const filtered = await applyScanFilterToCanvas(rawCanvas, mode, adj);
        if (pageFilterSeqRef.current.get(pageId) !== seq) return;

        const latest = getPageById(pageId);
        if (!latest) return;

        const annotated = await compositeAnnotationsOnCanvas(filtered, latest.annotations);
        if (pageFilterSeqRef.current.get(pageId) !== seq) return;

        const thumbnailUrl = createThumbnailDataUrl(annotated);
        updatePageById(pageId, (p) => ({
          ...p,
          filteredPreview: filtered,
          annotatedPreview: annotated,
          isFiltering: false,
          thumbnailUrl: thumbnailUrl || p.thumbnailUrl,
        }));
      } catch {
        if (pageFilterSeqRef.current.get(pageId) === seq) {
          updatePageById(pageId, (p) => ({
            ...p,
            filteredPreview: rawCanvas,
            annotatedPreview: rawCanvas,
            isFiltering: false,
          }));
        }
      }
    },
    [getPageById, updatePageById],
  );

  // Run auto-detection + background initial preview/thumbnail for a newly created page
  const initializePageDetectionAndPreview = useCallback(
    async (pageId: string, initialOverride?: ScannedPageItem) => {
      const initial = initialOverride ?? getPageById(pageId);
      if (!initial) return;

      const seq = (pageDetectSeqRef.current.get(pageId) ?? 0) + 1;
      pageDetectSeqRef.current.set(pageId, seq);

      let detectedQuad = cloneQuad(DEFAULT_INSET_QUAD);
      let isDetected = false;

      try {
        const res = await detectHybridDocumentQuad(initial.loadedCanvases.previewCanvas);
        if (pageDetectSeqRef.current.get(pageId) !== seq) return;
        detectedQuad = cloneQuad(res.quad);
        isDetected = res.detected;
      } catch {
        if (pageDetectSeqRef.current.get(pageId) !== seq) return;
      }

      // If the user already manually dragged corners before detection finished, don't overwrite
      if (pageUserMutatedRef.current.has(pageId)) {
        updatePageById(pageId, (p) => ({ ...p, isDetecting: false }));
        return;
      }

      updatePageById(pageId, (p) => ({
        ...p,
        quad: detectedQuad,
        isDetected,
        isDetecting: false,
        cropHistory: [cloneQuad(detectedQuad)],
        cropHistoryIndex: 0,
      }));

      // Generate initial warped/filtered preview & crisp filmstrip thumbnail in the background
      await ensurePagePreviewReady(pageId, {
        quad: detectedQuad,
        forceWarp: true,
        initialPage: initial,
      });
    },
    [getPageById, updatePageById, ensurePagePreviewReady],
  );

  const createScannedPageItem = useCallback(
    (
      file: File,
      canvases: LoadedImageCanvases,
      filterMode: ScanFilterMode,
      aspectPreset: DocumentAspectPreset,
    ): ScannedPageItem => {
      const initialAdj: FilterAdjustments = { ...DEFAULT_ADJUSTMENTS };
      const initialQuad = cloneQuad(DEFAULT_INSET_QUAD);
      return {
        id: createPageId(),
        fileName: file.name,
        loadedCanvases: canvases,
        sourceVersion: 0,
        quad: initialQuad,
        isDetected: false,
        isDetecting: true,
        cropHistory: [cloneQuad(initialQuad)],
        cropHistoryIndex: 0,
        filterMode,
        aspectPreset,
        adjustments: initialAdj,
        enhanceRotations: 0,
        enhanceHistory: [
          {
            filterMode,
            aspectPreset,
            adjustments: { ...initialAdj },
          },
        ],
        enhanceHistoryIndex: 0,
        warpedPreviewRaw: null,
        filteredPreview: null,
        annotatedPreview: null,
        warpSignature: null,
        isWarping: false,
        isFiltering: false,
        annotations: {
          redactions: [...EMPTY_PAGE_ANNOTATIONS.redactions],
          signatures: [...EMPTY_PAGE_ANNOTATIONS.signatures],
        },
        thumbnailUrl: createThumbnailDataUrl(canvases.previewCanvas),
      };
    },
    [],
  );

  // Reset entire document or current ID card draft
  const handleResetStudio = useCallback(() => {
    if (scanMode === "id-card") {
      setCardDraftPage(null);
      setStage("empty");
      setEstimatedBytes(null);
      return;
    }

    pageDetectSeqRef.current.clear();
    pageWarpSeqRef.current.clear();
    pageFilterSeqRef.current.clear();
    pageAnnotateSeqRef.current.clear();
    pageUserMutatedRef.current.clear();
    hasAutoSwitchedToPdfRef.current = false;

    setPages([]);
    setActivePageId(null);
    setStage("empty");
    setExportFormat("webp");
    setExportScope("current");
    setExportSizeMode("document");
    setCustomWidthPx(1200);
    setCustomHeightPx(1600);
    setCustomFitMode("contain");
    setTargetSize("best");
    setEstimatedBytes(null);
    setDocumentTitle("Scanned_Document");
  }, [scanMode]);

  // Load 1 or more files in Document mode, or 1 file in ID Card mode
  const handleLoadFiles = useCallback(
    async (
      fileList: File[],
      options?: {
        targetSide?: CardSide;
        overrideTitle?: string;
        forceMode?: ScanWorkflowMode;
      },
    ) => {
      const validFiles = fileList.filter(isSupportedImageFile);
      if (validFiles.length === 0) {
        toast.error("Unsupported file type. Please select JPG, PNG, or WebP images.");
        return;
      }

      const mode = options?.forceMode ?? scanMode;
      if (mode !== scanMode) {
        setScanMode(mode);
      }
      setIsLoadingFiles(true);

      try {
        if (mode === "id-card") {
          const file = validFiles[0];
          const canvases = await loadNormalizedImageCanvases(file, EXPORT_WARP_MAX_DIM, 1080);
          const sideToScan =
            options?.targetSide ?? (!cardSidesRef.current.front ? "front" : "back");
          setActiveCardSide(sideToScan);

          const draft = createScannedPageItem(file, canvases, "magic-color", "id-card");
          cardDraftRef.current = draft;
          setCardDraftPage(draft);
          if (!cardSidesRef.current.front && !cardSidesRef.current.back) {
            setDocumentTitle("ID_Card_A4");
          }
          setStage("crop");
          void initializePageDetectionAndPreview(draft.id, draft);
          return;
        }

        // Document mode: supports single or batch multi-page drops
        const loadedEntries: ScannedPageItem[] = [];

        for (const file of validFiles) {
          try {
            const canvases = await loadNormalizedImageCanvases(file, EXPORT_WARP_MAX_DIM, 1080);
            loadedEntries.push(createScannedPageItem(file, canvases, "magic-color", "auto"));
          } catch (err) {
            console.error("[Rectify decode file]:", file.name, err);
          }
        }

        if (loadedEntries.length === 0) {
          toast.error("Could not decode the selected image. The file may be corrupted.");
          return;
        }

        if (loadedEntries.length < validFiles.length) {
          toast.message(
            `Loaded ${loadedEntries.length} of ${validFiles.length} images. Some files could not be decoded.`,
          );
        }

        const wasEmpty = pagesRef.current.length === 0;
        if (wasEmpty) {
          setDocumentTitle(options?.overrideTitle ?? cleanInitialTitle(validFiles[0].name));
        }

        pagesRef.current = [...pagesRef.current, ...loadedEntries];
        setPages((prev) => [...prev, ...loadedEntries]);
        setActivePageId(loadedEntries[0].id);
        setStage("crop");

        // Run detection & background preview generation for each newly added page
        for (const entry of loadedEntries) {
          void initializePageDetectionAndPreview(entry.id, entry);
        }
      } catch (err) {
        console.error("[Rectify loadFiles]:", err);
        toast.error("Could not load that image. Please try another JPG, PNG, or WebP file.");
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [scanMode, createScannedPageItem, initializePageDetectionAndPreview],
  );

  // Bidirectional window.postMessage listener when running as an embedded widget (?embed=1)
  useEffect(() => {
    if (!isEmbedMode) return;

    const onMessage = (event: MessageEvent) => {
      const expectedOrigin = embedOriginRef.current;
      if (expectedOrigin !== "*" && event.origin !== expectedOrigin) {
        return;
      }
      if (!isHostToRectifyMessage(event.data)) {
        return;
      }

      const msg = event.data;

      if (msg.type === "rectify:config") {
        const patch = sanitizeEmbedConfigPatch(msg.payload);
        applyEmbedConfigPatch(patch, false);
        return;
      }

      if (msg.type === "rectify:reset") {
        if (cardSidesRef.current.front?.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(cardSidesRef.current.front.previewUrl);
        }
        if (cardSidesRef.current.back?.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(cardSidesRef.current.back.previewUrl);
        }
        setCardSides({ front: null, back: null });
        setActiveCardSide("front");
        handleResetStudio();
        return;
      }

      if (msg.type === "rectify:load") {
        const rawFiles = Array.isArray(msg.payload?.files) ? msg.payload.files : [];
        const normalizedFiles: File[] = [];
        const requestedName =
          typeof msg.payload?.fileName === "string" && msg.payload.fileName.trim()
            ? msg.payload.fileName.trim()
            : undefined;

        for (let i = 0; i < rawFiles.length; i++) {
          const item = rawFiles[i];
          if (item instanceof File) {
            normalizedFiles.push(item);
          } else if (item instanceof Blob) {
            const mime = item.type || "image/png";
            const ext = mime.split("/")[1]?.replace("jpeg", "jpg") || "png";
            const name =
              rawFiles.length === 1 && requestedName
                ? requestedName
                : requestedName
                  ? `${requestedName.replace(/\.[^.]+$/, "")}-${i + 1}.${ext}`
                  : `scan-${i + 1}.${ext}`;
            normalizedFiles.push(new File([item], name, { type: mime }));
          }
        }

        if (normalizedFiles.length === 0) {
          postMessageToEmbedHost(
            {
              namespace: RECTIFY_EMBED_NAMESPACE,
              type: "rectify:error",
              message: "No valid File or Blob items were supplied to rectify:load.",
            },
            embedOriginRef.current,
          );
          return;
        }

        const forcedMode =
          msg.payload?.mode === "single" || msg.payload?.mode === "id-card"
            ? msg.payload.mode
            : undefined;

        void handleLoadFiles(normalizedFiles, {
          forceMode: forcedMode,
          overrideTitle: requestedName ? cleanInitialTitle(requestedName) : undefined,
        });
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isEmbedMode, applyEmbedConfigPatch, handleLoadFiles, handleResetStudio]);

  const handleEmbedCancel = useCallback(() => {
    postMessageToEmbedHost(
      {
        namespace: RECTIFY_EMBED_NAMESPACE,
        type: "rectify:cancel",
      },
      embedOriginRef.current,
    );
  }, []);

  // One-click realistic sample document loader
  const handleTrySampleDocument = useCallback(async () => {
    if (isLoadingSample || isLoadingFiles) return;
    setIsLoadingSample(true);
    try {
      const sampleFile = await createSampleDocumentFile();
      await handleLoadFiles([sampleFile], {
        overrideTitle: "Studio_Print_Receipt",
        forceMode: "single",
      });
    } catch (err) {
      console.error("[Rectify sample]:", err);
      toast.error("Could not generate the sample document.");
    } finally {
      setIsLoadingSample(false);
    }
  }, [isLoadingSample, isLoadingFiles, handleLoadFiles]);

  // Global Ctrl+V clipboard paste listener (works on Empty/Hub and when adding pages in Document mode)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (isTypingElement(event.target)) return;
      if (scanMode === "id-card" && stage !== "empty") return;

      const items = event.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = item.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
            pastedFiles.push(new File([blob], `pasted-scan.${ext}`, { type: item.type }));
          }
        }
      }

      if (pastedFiles.length > 0) {
        event.preventDefault();
        void handleLoadFiles(pastedFiles);
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [scanMode, stage, handleLoadFiles]);

  // Ensure active page has fresh preview whenever switching pages while on Enhance / Sign & Redact
  const activePageIdForSync = activePage?.id ?? null;
  const activePageSourceVersion = activePage?.sourceVersion ?? 0;
  const activePageQuad = activePage?.quad ?? null;
  const activePageAspect = activePage?.aspectPreset ?? null;
  const activePageRotations = activePage?.enhanceRotations ?? 0;
  const activePageWarpSig = activePage?.warpSignature ?? null;
  const activePageIsWarping = activePage?.isWarping ?? false;
  const activePageHasRaw = Boolean(activePage?.warpedPreviewRaw);
  const activePageHasFiltered = Boolean(activePage?.filteredPreview);

  useEffect(() => {
    if (
      !activePageIdForSync ||
      !activePageQuad ||
      !activePageAspect ||
      (stage !== "enhance" && stage !== "annotate")
    ) {
      return;
    }
    const expectedSig = computeWarpSignature(
      activePageSourceVersion,
      activePageQuad,
      activePageAspect,
      activePageRotations,
    );
    if (!activePageHasRaw || !activePageHasFiltered || activePageWarpSig !== expectedSig) {
      if (!activePageIsWarping) {
        void ensurePagePreviewReady(activePageIdForSync);
      }
    }
  }, [
    stage,
    activePageIdForSync,
    activePageSourceVersion,
    activePageQuad,
    activePageAspect,
    activePageRotations,
    activePageWarpSig,
    activePageIsWarping,
    activePageHasRaw,
    activePageHasFiltered,
    ensurePagePreviewReady,
  ]);

  // Stage navigation switcher (Straighten <-> Enhance <-> Sign & Redact)
  const handleSwitchStage = useCallback(
    async (targetStage: Exclude<StudioStage, "empty">) => {
      if (!activePage) return;
      if (targetStage === "crop") {
        setStage("crop");
        return;
      }
      if (activePage.isDetecting) return;

      const ok = await ensurePagePreviewReady(activePage.id);
      if (ok) {
        setStage(targetStage);
      }
    },
    [activePage, ensurePagePreviewReady],
  );

  // Per-page crop history helper
  const pushPageCropHistory = useCallback(
    (pageId: string, nextQuad: CornerQuad) => {
      const snap = cloneQuad(nextQuad);
      updatePageById(pageId, (p) => {
        const sliced = p.cropHistory.slice(0, p.cropHistoryIndex + 1);
        const appended = [...sliced, snap];
        const trimmed =
          appended.length > MAX_HISTORY ? appended.slice(appended.length - MAX_HISTORY) : appended;
        return {
          ...p,
          cropHistory: trimmed,
          cropHistoryIndex: trimmed.length - 1,
        };
      });
    },
    [updatePageById],
  );

  // Per-page enhance history helper
  const pushPageEnhanceHistory = useCallback(
    (pageId: string, snap: EnhanceSnapshot) => {
      const cloned: EnhanceSnapshot = {
        filterMode: snap.filterMode,
        aspectPreset: snap.aspectPreset,
        adjustments: { ...snap.adjustments },
      };
      updatePageById(pageId, (p) => {
        const sliced = p.enhanceHistory.slice(0, p.enhanceHistoryIndex + 1);
        const appended = [...sliced, cloned];
        const trimmed =
          appended.length > MAX_HISTORY ? appended.slice(appended.length - MAX_HISTORY) : appended;
        return {
          ...p,
          enhanceHistory: trimmed,
          enhanceHistoryIndex: trimmed.length - 1,
        };
      });
    },
    [updatePageById],
  );

  // Straighten stage handlers
  const handleChangeQuad = useCallback(
    (nextQuad: CornerQuad) => {
      if (!activePage) return;
      pageUserMutatedRef.current.add(activePage.id);
      updatePageById(activePage.id, (p) => ({
        ...p,
        quad: nextQuad,
      }));
    },
    [activePage, updatePageById],
  );

  const handleCommitQuad = useCallback(
    (nextQuad: CornerQuad) => {
      if (!activePage) return;
      pageUserMutatedRef.current.add(activePage.id);
      updatePageById(activePage.id, (p) => ({
        ...p,
        quad: nextQuad,
        isDetected: true,
      }));
      pushPageCropHistory(activePage.id, nextQuad);
    },
    [activePage, updatePageById, pushPageCropHistory],
  );

  const handleCropUndo = useCallback(() => {
    if (!activePage || activePage.cropHistoryIndex <= 0) return;
    const nextIdx = activePage.cropHistoryIndex - 1;
    const restored = cloneQuad(activePage.cropHistory[nextIdx]);
    updatePageById(activePage.id, (p) => ({
      ...p,
      quad: restored,
      cropHistoryIndex: nextIdx,
    }));
  }, [activePage, updatePageById]);

  const handleCropRedo = useCallback(() => {
    if (!activePage || activePage.cropHistoryIndex >= activePage.cropHistory.length - 1) return;
    const nextIdx = activePage.cropHistoryIndex + 1;
    const restored = cloneQuad(activePage.cropHistory[nextIdx]);
    updatePageById(activePage.id, (p) => ({
      ...p,
      quad: restored,
      cropHistoryIndex: nextIdx,
    }));
  }, [activePage, updatePageById]);

  const handleCropRotate90 = useCallback(() => {
    if (!activePage) return;
    pageUserMutatedRef.current.add(activePage.id);
    const rotatedPreview = rotateCanvas90(activePage.loadedCanvases.previewCanvas, true);
    const rotatedExport = rotateCanvas90(activePage.loadedCanvases.exportCanvas, true);
    const rotatedQuad = rotateQuadClockwise90(activePage.quad);
    const nextThumb = createThumbnailDataUrl(rotatedPreview);

    updatePageById(activePage.id, (p) => ({
      ...p,
      loadedCanvases: {
        ...p.loadedCanvases,
        previewCanvas: rotatedPreview,
        exportCanvas: rotatedExport,
      },
      sourceVersion: p.sourceVersion + 1,
      quad: rotatedQuad,
      warpSignature: null,
      thumbnailUrl: nextThumb || p.thumbnailUrl,
    }));
    pushPageCropHistory(activePage.id, rotatedQuad);
  }, [activePage, updatePageById, pushPageCropHistory]);

  const handleReDetect = useCallback(async () => {
    if (!activePage) return;
    const pageId = activePage.id;
    const seq = (pageDetectSeqRef.current.get(pageId) ?? 0) + 1;
    pageDetectSeqRef.current.set(pageId, seq);
    updatePageById(pageId, (p) => ({ ...p, isDetecting: true }));

    try {
      const res = await detectHybridDocumentQuad(activePage.loadedCanvases.previewCanvas);
      if (pageDetectSeqRef.current.get(pageId) !== seq) return;
      const nextQuad = cloneQuad(res.quad);
      updatePageById(pageId, (p) => ({
        ...p,
        quad: nextQuad,
        isDetected: res.detected,
        isDetecting: false,
      }));
      pushPageCropHistory(pageId, nextQuad);
      if (!res.detected) {
        toast.message("Could not lock onto clear page edges — adjust corners manually.");
      }
    } catch {
      if (pageDetectSeqRef.current.get(pageId) !== seq) return;
      updatePageById(pageId, (p) => ({ ...p, isDetecting: false }));
      toast.error("Edge detection failed. You can drag the corners manually.");
    }
  }, [activePage, updatePageById, pushPageCropHistory]);

  const handleFullFrame = useCallback(() => {
    if (!activePage) return;
    pageUserMutatedRef.current.add(activePage.id);
    const full = cloneQuad(FULL_FRAME_QUAD);
    updatePageById(activePage.id, (p) => ({
      ...p,
      quad: full,
      isDetected: false,
    }));
    pushPageCropHistory(activePage.id, full);
  }, [activePage, updatePageById, pushPageCropHistory]);

  // Enhance stage handlers
  const handleAspectPresetChange = useCallback(
    (nextPreset: DocumentAspectPreset) => {
      if (!activePage) return;
      updatePageById(activePage.id, (p) => ({
        ...p,
        aspectPreset: nextPreset,
      }));
      pushPageEnhanceHistory(activePage.id, {
        filterMode: activePage.filterMode,
        aspectPreset: nextPreset,
        adjustments: activePage.adjustments,
      });
      if (stage === "enhance" || stage === "annotate") {
        void ensurePagePreviewReady(activePage.id, {
          aspectPreset: nextPreset,
          forceWarp: true,
        });
      }
    },
    [activePage, stage, updatePageById, pushPageEnhanceHistory, ensurePagePreviewReady],
  );

  const handleFilterModeChange = useCallback(
    (nextMode: ScanFilterMode) => {
      if (!activePage) return;
      updatePageById(activePage.id, (p) => ({
        ...p,
        filterMode: nextMode,
      }));
      pushPageEnhanceHistory(activePage.id, {
        filterMode: nextMode,
        aspectPreset: activePage.aspectPreset,
        adjustments: activePage.adjustments,
      });
      if (activePage.warpedPreviewRaw) {
        void applyFilterForPage(
          activePage.id,
          activePage.warpedPreviewRaw,
          nextMode,
          activePage.adjustments,
        );
      }
    },
    [activePage, updatePageById, pushPageEnhanceHistory, applyFilterForPage],
  );

  const handleAdjustmentsChange = useCallback(
    (nextAdj: FilterAdjustments) => {
      if (!activePage) return;
      updatePageById(activePage.id, (p) => ({
        ...p,
        adjustments: nextAdj,
      }));
      if (activePage.warpedPreviewRaw) {
        void applyFilterForPage(
          activePage.id,
          activePage.warpedPreviewRaw,
          activePage.filterMode,
          nextAdj,
        );
      }
    },
    [activePage, updatePageById, applyFilterForPage],
  );

  const handleCommitAdjustments = useCallback(
    (nextAdj: FilterAdjustments) => {
      if (!activePage) return;
      pushPageEnhanceHistory(activePage.id, {
        filterMode: activePage.filterMode,
        aspectPreset: activePage.aspectPreset,
        adjustments: nextAdj,
      });
    },
    [activePage, pushPageEnhanceHistory],
  );

  const handleResetAdjustments = useCallback(() => {
    if (!activePage) return;
    const resetAdj: FilterAdjustments = { ...DEFAULT_ADJUSTMENTS };
    updatePageById(activePage.id, (p) => ({
      ...p,
      adjustments: resetAdj,
    }));
    pushPageEnhanceHistory(activePage.id, {
      filterMode: activePage.filterMode,
      aspectPreset: activePage.aspectPreset,
      adjustments: resetAdj,
    });
    if (activePage.warpedPreviewRaw) {
      void applyFilterForPage(
        activePage.id,
        activePage.warpedPreviewRaw,
        activePage.filterMode,
        resetAdj,
      );
    }
  }, [activePage, updatePageById, pushPageEnhanceHistory, applyFilterForPage]);

  const handleEnhanceRotate90 = useCallback(() => {
    if (!activePage || !activePage.warpedPreviewRaw) return;
    const nextTurns = (activePage.enhanceRotations + 1) % 4;
    const rotatedRaw = rotateCanvas90(activePage.warpedPreviewRaw, true);
    const nextSig = computeWarpSignature(
      activePage.sourceVersion,
      activePage.quad,
      activePage.aspectPreset,
      nextTurns,
    );
    updatePageById(activePage.id, (p) => ({
      ...p,
      enhanceRotations: nextTurns,
      warpedPreviewRaw: rotatedRaw,
      warpSignature: nextSig,
    }));
    void applyFilterForPage(
      activePage.id,
      rotatedRaw,
      activePage.filterMode,
      activePage.adjustments,
    );
  }, [activePage, updatePageById, applyFilterForPage]);

  const applyEnhanceSnapshotToPage = useCallback(
    (page: ScannedPageItem, snap: EnhanceSnapshot, nextIdx: number) => {
      const aspectChanged = snap.aspectPreset !== page.aspectPreset;
      updatePageById(page.id, (p) => ({
        ...p,
        filterMode: snap.filterMode,
        aspectPreset: snap.aspectPreset,
        adjustments: { ...snap.adjustments },
        enhanceHistoryIndex: nextIdx,
      }));
      if (aspectChanged) {
        void ensurePagePreviewReady(page.id, {
          aspectPreset: snap.aspectPreset,
          filterMode: snap.filterMode,
          adjustments: snap.adjustments,
          forceWarp: true,
        });
      } else if (page.warpedPreviewRaw) {
        void applyFilterForPage(page.id, page.warpedPreviewRaw, snap.filterMode, snap.adjustments);
      }
    },
    [updatePageById, ensurePagePreviewReady, applyFilterForPage],
  );

  const handleEnhanceUndo = useCallback(() => {
    if (!activePage || activePage.enhanceHistoryIndex <= 0) return;
    const nextIdx = activePage.enhanceHistoryIndex - 1;
    applyEnhanceSnapshotToPage(activePage, activePage.enhanceHistory[nextIdx], nextIdx);
  }, [activePage, applyEnhanceSnapshotToPage]);

  const handleEnhanceRedo = useCallback(() => {
    if (!activePage || activePage.enhanceHistoryIndex >= activePage.enhanceHistory.length - 1) {
      return;
    }
    const nextIdx = activePage.enhanceHistoryIndex + 1;
    applyEnhanceSnapshotToPage(activePage, activePage.enhanceHistory[nextIdx], nextIdx);
  }, [activePage, applyEnhanceSnapshotToPage]);

  // Sign & Redact stage handler: updates annotations + live annotated preview & filmstrip thumbnail
  const handleChangeAnnotations = useCallback(
    (nextAnnotations: PageAnnotations) => {
      if (!activePage) return;
      const pageId = activePage.id;
      const baseCanvas = activePage.filteredPreview;

      updatePageById(pageId, (p) => ({
        ...p,
        annotations: nextAnnotations,
      }));

      if (!baseCanvas) return;
      const seq = (pageAnnotateSeqRef.current.get(pageId) ?? 0) + 1;
      pageAnnotateSeqRef.current.set(pageId, seq);

      void compositeAnnotationsOnCanvas(baseCanvas, nextAnnotations)
        .then((composited) => {
          if (pageAnnotateSeqRef.current.get(pageId) !== seq) return;
          const thumb = createThumbnailDataUrl(composited);
          updatePageById(pageId, (p) => ({
            ...p,
            annotatedPreview: composited,
            thumbnailUrl: thumb || p.thumbnailUrl,
          }));
        })
        .catch(() => {
          // Keep previous annotated preview on unexpected canvas failure
        });
    },
    [activePage, updatePageById],
  );

  // Global Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo & redo shortcuts on Straighten & Enhance
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingElement(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (stage === "crop") {
          event.preventDefault();
          handleCropUndo();
        } else if (stage === "enhance") {
          event.preventDefault();
          handleEnhanceUndo();
        }
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        if (stage === "crop") {
          event.preventDefault();
          handleCropRedo();
        } else if (stage === "enhance") {
          event.preventDefault();
          handleEnhanceRedo();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, handleCropUndo, handleCropRedo, handleEnhanceUndo, handleEnhanceRedo]);

  // Compute full-res export dimensions for active page (natural + resolved output size)
  const activeExportDimensions = useMemo(() => {
    if (!activePage) return { width: 0, height: 0 };
    return computePageExportDimensions(activePage);
  }, [activePage]);

  const resolvedExportDimensions = useMemo(() => {
    if (scanMode !== "single" || activeExportDimensions.width <= 0) {
      return activeExportDimensions;
    }
    return resolveExportDimensionsForMode(
      activeExportDimensions,
      exportSizeMode,
      customWidthPx,
      customHeightPx,
    );
  }, [scanMode, activeExportDimensions, exportSizeMode, customWidthPx, customHeightPx]);

  // Real-time debounced target-size estimation (~220ms)
  const activePreviewForEstimate =
    activePage?.annotatedPreview ?? activePage?.filteredPreview ?? null;
  const activePageIdForEstimate = activePage?.id ?? null;

  useEffect(() => {
    if (
      (stage !== "enhance" && stage !== "annotate") ||
      !activePageIdForEstimate ||
      !activePreviewForEstimate
    ) {
      setEstimatedBytes(null);
      setIsEstimatingSize(false);
      return;
    }

    const previewCanvas = activePreviewForEstimate;
    const seq = ++estimateSeqRef.current;
    setIsEstimatingSize(true);

    const timer = window.setTimeout(async () => {
      try {
        const totalPageCount = scanMode === "single" ? Math.max(1, pagesRef.current.length) : 1;
        const scopeForEstimate: RectifyExportScope =
          scanMode === "single" && totalPageCount > 1 ? effectiveExportScope : "current";
        const pdfPageSize =
          scanMode === "id-card" ? "a4" : exportSizeMode === "document" ? "fit" : exportSizeMode;

        // Reflect output size mode / custom fit in preview canvas when estimating
        const sampleCanvas =
          scanMode === "single" && exportSizeMode === "custom"
            ? applyExportDimensionsToCanvas(previewCanvas, {
                mode: "custom",
                customWidthPx: Math.min(1000, customWidthPx),
                customHeightPx: Math.min(1000, customHeightPx),
                customFit: customFitMode,
              })
            : previewCanvas;

        const previewPixels = Math.max(1, sampleCanvas.width * sampleCanvas.height);
        const exportPixels = Math.max(
          1,
          resolvedExportDimensions.width * resolvedExportDimensions.height,
        );
        const areaRatio = Math.max(0.05, exportPixels / previewPixels);

        if (exportFormat === "pdf") {
          const baseJpeg = await optimizeCanvasToTargetSize(sampleCanvas, "jpeg", "best");
          if (estimateSeqRef.current !== seq) return;
          const scaledSinglePage = Math.round(baseJpeg.bytes * Math.pow(areaRatio, 0.74));
          const singlePdfUnconstrained = scaledSinglePage + 4096;

          if (scopeForEstimate === "all-zip" && totalPageCount > 1) {
            let perPdfBytes = singlePdfUnconstrained;
            if (targetSize !== "best") {
              const ceiling = TARGET_SIZE_BYTES[targetSize];
              if (singlePdfUnconstrained > ceiling) {
                const singleRes = await optimizeCanvasesToPdf([sampleCanvas], targetSize, {
                  pageSize: pdfPageSize,
                  customWidthPx,
                  customHeightPx,
                });
                if (estimateSeqRef.current !== seq) return;
                perPdfBytes = Math.min(
                  ceiling,
                  Math.max(singleRes.bytes, Math.round(ceiling * 0.93)),
                );
              }
            }
            const zipOverhead = totalPageCount * 128 + 64;
            setEstimatedBytes(perPdfBytes * totalPageCount + zipOverhead);
            return;
          }

          const pdfPages = scopeForEstimate === "all-merged" ? totalPageCount : 1;
          const unconstrainedTotal = scaledSinglePage * pdfPages + 3072 + pdfPages * 1024;

          if (targetSize === "best") {
            setEstimatedBytes(unconstrainedTotal);
          } else {
            const ceiling = TARGET_SIZE_BYTES[targetSize];
            if (unconstrainedTotal <= ceiling) {
              setEstimatedBytes(unconstrainedTotal);
            } else {
              const previewCanvases =
                scopeForEstimate === "all-merged"
                  ? pagesRef.current
                      .map(
                        (p) =>
                          p.annotatedPreview ?? p.filteredPreview ?? p.loadedCanvases.previewCanvas,
                      )
                      .slice(0, 8)
                  : [sampleCanvas];
              const pdfRes = await optimizeCanvasesToPdf(previewCanvases, targetSize, {
                pageSize: pdfPageSize,
                customWidthPx,
                customHeightPx,
              });
              if (estimateSeqRef.current !== seq) return;
              const projected = Math.min(
                ceiling,
                Math.max(pdfRes.bytes, Math.round(ceiling * 0.93)),
              );
              setEstimatedBytes(projected);
            }
          }
          return;
        }

        // Image formats: WebP / JPEG / PNG
        let singleImageBytes: number;
        if (targetSize === "best" || exportFormat === "png") {
          const result = await optimizeCanvasToTargetSize(sampleCanvas, exportFormat, "best");
          if (estimateSeqRef.current !== seq) return;
          const exponent = exportFormat === "png" ? 0.86 : 0.74;
          singleImageBytes = Math.round(result.bytes * Math.pow(areaRatio, exponent));
        } else {
          const ceiling = TARGET_SIZE_BYTES[targetSize];
          const bestCheck = await optimizeCanvasToTargetSize(sampleCanvas, exportFormat, "best");
          if (estimateSeqRef.current !== seq) return;
          const unconstrainedFull = Math.round(bestCheck.bytes * Math.pow(areaRatio, 0.74));

          if (unconstrainedFull <= ceiling) {
            singleImageBytes = unconstrainedFull;
          } else {
            const optimized = await optimizeCanvasToTargetSize(
              sampleCanvas,
              exportFormat,
              targetSize,
            );
            if (estimateSeqRef.current !== seq) return;
            singleImageBytes = Math.min(
              ceiling,
              Math.max(optimized.bytes, Math.round(ceiling * 0.93)),
            );
          }
        }

        if (scopeForEstimate === "all-zip" && totalPageCount > 1) {
          const zipOverhead = totalPageCount * 128 + 64;
          setEstimatedBytes(singleImageBytes * totalPageCount + zipOverhead);
        } else {
          setEstimatedBytes(singleImageBytes);
        }
      } catch {
        if (estimateSeqRef.current === seq) {
          setEstimatedBytes(null);
        }
      } finally {
        if (estimateSeqRef.current === seq) {
          setIsEstimatingSize(false);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    stage,
    scanMode,
    activePageIdForEstimate,
    activePreviewForEstimate,
    exportFormat,
    effectiveExportScope,
    exportSizeMode,
    customWidthPx,
    customHeightPx,
    customFitMode,
    targetSize,
    resolvedExportDimensions.width,
    resolvedExportDimensions.height,
    pages.length,
  ]);

  // Multi-page Filmstrip handlers
  const handleSelectPage = useCallback((id: string) => {
    setActivePageId(id);
  }, []);

  const handleMovePage = useCallback((id: string, direction: "up" | "down") => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  }, []);

  const handleDeletePage = useCallback(
    (id: string) => {
      setPages((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.findIndex((p) => p.id === id);
        if (idx === -1) return prev;
        const next = prev.filter((p) => p.id !== id);
        if (activePageId === id) {
          const fallback = next[Math.min(idx, next.length - 1)] ?? null;
          setActivePageId(fallback?.id ?? null);
        }
        return next;
      });
    },
    [activePageId],
  );

  // Unified export delivery: postMessage to embed host when ?embed=1 (falling back to browser download if standalone)
  const deliverExportBlob = useCallback(
    async (params: {
      blob: Blob;
      fileName: string;
      format: RectifyEmbedResultPayload["format"];
      pageCount: number;
      downloadSuccessMessage: string;
    }) => {
      if (isEmbedModeRef.current) {
        const mimeType =
          params.blob.type ||
          (params.format === "pdf"
            ? "application/pdf"
            : params.format === "zip"
              ? "application/zip"
              : params.format === "jpeg"
                ? "image/jpeg"
                : `image/${params.format}`);

        const payload: RectifyEmbedResultPayload = {
          fileName: params.fileName,
          mimeType,
          bytes: params.blob.size,
          pageCount: params.pageCount,
          format: params.format,
          blob: params.blob,
        };

        if (embedReturnDataUrlRef.current) {
          payload.dataUrl = await blobToDataUrl(params.blob);
        }

        const posted = postMessageToEmbedHost(
          {
            namespace: RECTIFY_EMBED_NAMESPACE,
            type: "rectify:complete",
            payload,
          },
          embedOriginRef.current,
        );

        if (posted) {
          toast.success("Returned scan to host app");
          return;
        }
      }

      triggerBlobDownload(params.blob, params.fileName);
      toast.success(params.downloadSuccessMessage);
    },
    [],
  );

  // Full-resolution export pipeline (PDF, WebP, JPEG, PNG, ZIP, or Two-Sided ID Card save & stitch)
  const handleExportPrimary = useCallback(async () => {
    if (!activePage) return;
    setIsExporting(true);

    try {
      const slug = safeSlug(documentTitle, scanMode === "id-card" ? "id-card-a4" : "rectify-scan");
      const docTitle = documentTitle.trim() || "Scanned Document";

      if (scanMode === "single") {
        const orderedPages = pagesRef.current;
        const effectiveScope: RectifyExportScope =
          orderedPages.length > 1
            ? exportFormat !== "pdf" && exportScope === "all-merged"
              ? "all-zip"
              : exportScope
            : "current";
        const pdfPageSize = exportSizeMode === "document" ? "fit" : exportSizeMode;

        if (exportFormat === "pdf") {
          // Case 1: Merged multi-page PDF
          if (effectiveScope === "all-merged") {
            const fullCanvases: HTMLCanvasElement[] = [];
            for (const page of orderedPages) {
              const rendered = await renderPageFullCanvas(page);
              fullCanvases.push(
                exportSizeMode === "custom" ? prepareCanvasForExport(rendered) : rendered,
              );
            }

            const pdfResult = await optimizeCanvasesToPdf(fullCanvases, targetSize, {
              pageSize: pdfPageSize,
              customWidthPx,
              customHeightPx,
              title: docTitle,
            });

            const filename = `${slug}.pdf`;
            await deliverExportBlob({
              blob: pdfResult.blob,
              fileName: filename,
              format: "pdf",
              pageCount: orderedPages.length,
              downloadSuccessMessage: `Downloaded ${filename} (${orderedPages.length} ${
                orderedPages.length === 1 ? "page" : "pages"
              }, ${formatByteLabel(pdfResult.bytes)})`,
            });
            return;
          }

          // Case 2: Current page PDF only
          if (effectiveScope === "current") {
            const rendered = await renderPageFullCanvas(activePage);
            const canvasForPdf =
              exportSizeMode === "custom" ? prepareCanvasForExport(rendered) : rendered;
            const pdfResult = await optimizeCanvasesToPdf([canvasForPdf], targetSize, {
              pageSize: pdfPageSize,
              customWidthPx,
              customHeightPx,
              title: docTitle,
            });

            const filename = `${slug}${orderedPages.length > 1 ? `-page-${activePageIndex + 1}` : ""}.pdf`;
            await deliverExportBlob({
              blob: pdfResult.blob,
              fileName: filename,
              format: "pdf",
              pageCount: 1,
              downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(pdfResult.bytes)})`,
            });
            return;
          }

          // Case 3: Separate PDFs bundled into a ZIP archive
          const entries: ZipFileEntry[] = [];
          for (let i = 0; i < orderedPages.length; i++) {
            const rendered = await renderPageFullCanvas(orderedPages[i]);
            const canvasForPdf =
              exportSizeMode === "custom" ? prepareCanvasForExport(rendered) : rendered;
            const pdfResult = await optimizeCanvasesToPdf([canvasForPdf], targetSize, {
              pageSize: pdfPageSize,
              customWidthPx,
              customHeightPx,
              title: `${docTitle} - Page ${i + 1}`,
            });
            const data = new Uint8Array(await pdfResult.blob.arrayBuffer());
            entries.push({
              name: `${slug}-${pad2(i + 1)}.pdf`,
              data,
            });
          }

          const zipBlob = buildZipBlob(entries);
          const filename = `${slug}-pdfs.zip`;
          await deliverExportBlob({
            blob: zipBlob,
            fileName: filename,
            format: "zip",
            pageCount: orderedPages.length,
            downloadSuccessMessage: `Downloaded ${filename} (${orderedPages.length} PDFs, ${formatByteLabel(zipBlob.size)})`,
          });
          return;
        }

        // Image exports (WebP / JPEG / PNG)
        const ext = exportFormat === "jpeg" ? "jpg" : exportFormat;

        // Case 4: Current page image
        if (effectiveScope === "current") {
          const fullCanvas = await renderPageFullCanvas(activePage);
          const sizedCanvas = prepareCanvasForExport(fullCanvas);
          const optimized = await optimizeCanvasToTargetSize(sizedCanvas, exportFormat, targetSize);
          const filename = `${slug}.${ext}`;
          await deliverExportBlob({
            blob: optimized.blob,
            fileName: filename,
            format: exportFormat,
            pageCount: 1,
            downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(optimized.bytes)})`,
          });
          return;
        }

        // Case 5: All pages as individual images bundled into a ZIP archive
        const entries: ZipFileEntry[] = [];
        for (let i = 0; i < orderedPages.length; i++) {
          const fullCanvas = await renderPageFullCanvas(orderedPages[i]);
          const sizedCanvas = prepareCanvasForExport(fullCanvas);
          const optimized = await optimizeCanvasToTargetSize(sizedCanvas, exportFormat, targetSize);
          const data = new Uint8Array(await optimized.blob.arrayBuffer());
          entries.push({
            name: `${slug}-${pad2(i + 1)}.${ext}`,
            data,
          });
        }

        const zipBlob = buildZipBlob(entries);
        const filename = `${slug}-${ext}.zip`;
        await deliverExportBlob({
          blob: zipBlob,
          fileName: filename,
          format: "zip",
          pageCount: orderedPages.length,
          downloadSuccessMessage: `Downloaded ${filename} (${orderedPages.length} images, ${formatByteLabel(zipBlob.size)})`,
        });
        return;
      }

      // Two-Sided ID Card Mode: render current side & save into slot
      const sideCanvas = await renderPageFullCanvas(activePage);
      const previewBlob = await new Promise<Blob | null>((resolve) =>
        sideCanvas.toBlob((b) => resolve(b), "image/webp", 0.9),
      );
      const previewUrl = previewBlob
        ? URL.createObjectURL(previewBlob)
        : sideCanvas.toDataURL("image/jpeg", 0.9);

      const prevSide = cardSidesRef.current[activeCardSide];
      if (prevSide && prevSide.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prevSide.previewUrl);
      }

      const updatedSides: Record<CardSide, ScannedCardSide | null> = {
        ...cardSidesRef.current,
        [activeCardSide]: {
          canvas: sideCanvas,
          previewUrl,
          width: sideCanvas.width,
          height: sideCanvas.height,
        },
      };
      setCardSides(updatedSides);

      if (updatedSides.front && updatedSides.back) {
        const sheetCanvas = buildIdCardSheetCanvas(
          updatedSides.front.canvas,
          updatedSides.back.canvas,
        );

        if (exportFormat === "pdf") {
          const pdfRes = await optimizeCanvasesToPdf([sheetCanvas], targetSize, {
            pageSize: "a4",
            title: documentTitle.trim() || "ID Card A4",
          });
          const filename = `${slug}.pdf`;
          await deliverExportBlob({
            blob: pdfRes.blob,
            fileName: filename,
            format: "pdf",
            pageCount: 1,
            downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(pdfRes.bytes)})`,
          });
        } else {
          const imgRes = await optimizeCanvasToTargetSize(sheetCanvas, exportFormat, targetSize);
          const ext = exportFormat === "jpeg" ? "jpg" : exportFormat;
          const filename = `${slug}.${ext}`;
          await deliverExportBlob({
            blob: imgRes.blob,
            fileName: filename,
            format: exportFormat,
            pageCount: 1,
            downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(imgRes.bytes)})`,
          });
        }

        setCardDraftPage(null);
        setStage("empty");
      } else {
        const nextMissingSide: CardSide = updatedSides.front ? "back" : "front";
        setActiveCardSide(nextMissingSide);
        setCardDraftPage(null);
        setStage("empty");
        toast.success(
          `${activeCardSide === "front" ? "Front" : "Back"} side saved. Now scan the ${nextMissingSide} side.`,
        );
      }
    } catch (err) {
      console.error("[Rectify export]:", err);
      toast.error("Failed to export document. Please try again.");
      if (isEmbedModeRef.current) {
        postMessageToEmbedHost(
          {
            namespace: RECTIFY_EMBED_NAMESPACE,
            type: "rectify:error",
            message: err instanceof Error ? err.message : "Failed to export document.",
          },
          embedOriginRef.current,
        );
      }
    } finally {
      setIsExporting(false);
    }
  }, [
    activePage,
    activePageIndex,
    documentTitle,
    scanMode,
    exportFormat,
    exportScope,
    exportSizeMode,
    customWidthPx,
    customHeightPx,
    prepareCanvasForExport,
    targetSize,
    activeCardSide,
    deliverExportBlob,
  ]);

  // Direct Print (respects Export Scope & Output Size in Document mode, A4 in ID Card mode)
  const handlePrint = useCallback(async () => {
    if (!activePage) return;
    setIsExporting(true);
    try {
      if (scanMode === "single") {
        const orderedPages = pagesRef.current;
        const effectiveScope: RectifyExportScope =
          orderedPages.length > 1
            ? exportFormat !== "pdf" && exportScope === "all-merged"
              ? "all-zip"
              : exportScope
            : "current";
        const pagesToPrint = effectiveScope === "current" ? [activePage] : orderedPages;
        const fullCanvases: HTMLCanvasElement[] = [];
        for (const page of pagesToPrint) {
          const rendered = await renderPageFullCanvas(page);
          fullCanvases.push(
            exportSizeMode === "custom" ? prepareCanvasForExport(rendered) : rendered,
          );
        }
        printCanvases(fullCanvases, {
          title: documentTitle.trim() || "Scanned Document",
          pageSize: exportSizeMode === "a4" ? "a4" : "fit",
        });
        return;
      }

      // ID Card mode while editing a side
      const currentCanvas = await renderPageFullCanvas(activePage);
      const otherSide: CardSide = activeCardSide === "front" ? "back" : "front";
      const existingOther = cardSidesRef.current[otherSide];
      if (existingOther) {
        const frontCanvas = activeCardSide === "front" ? currentCanvas : existingOther.canvas;
        const backCanvas = activeCardSide === "back" ? currentCanvas : existingOther.canvas;
        const sheetCanvas = buildIdCardSheetCanvas(frontCanvas, backCanvas);
        printCanvasesA4([sheetCanvas], documentTitle.trim() || "ID Card A4");
      } else {
        printCanvasesA4([currentCanvas], documentTitle.trim() || "ID Card");
      }
    } catch (err) {
      console.error("[Rectify print]:", err);
      toast.error("Could not prepare pages for printing.");
    } finally {
      setIsExporting(false);
    }
  }, [
    activePage,
    scanMode,
    exportFormat,
    exportScope,
    exportSizeMode,
    prepareCanvasForExport,
    activeCardSide,
    documentTitle,
  ]);

  // Copy full-resolution annotated image to clipboard
  const handleCopyImage = useCallback(async () => {
    if (!activePage) return;
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === "undefined"
    ) {
      toast.error("Clipboard image copy is not supported in this browser.");
      return;
    }

    setIsCopying(true);
    try {
      const fullCanvas = await renderPageFullCanvas(activePage);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        fullCanvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!pngBlob) throw new Error("PNG encoding failed");

      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      setJustCopied(true);
      toast.success("Copied scan image to clipboard.");
      window.setTimeout(() => setJustCopied(false), 2000);
    } catch {
      toast.error("Could not copy image to clipboard. Check browser clipboard permissions.");
    } finally {
      setIsCopying(false);
    }
  }, [activePage]);

  // Two-Sided ID Card Hub export & print handlers
  const handleDownloadIdHubPdf = useCallback(async () => {
    if (!cardSides.front || !cardSides.back) return;
    setIsExportingHub("pdf");
    try {
      const sheetCanvas = buildIdCardSheetCanvas(cardSides.front.canvas, cardSides.back.canvas);
      const pdfRes = await optimizeCanvasesToPdf([sheetCanvas], targetSize, {
        pageSize: "a4",
        title: documentTitle.trim() || "ID Card A4",
      });
      const filename = `${safeSlug(documentTitle, "id-card-a4")}.pdf`;
      await deliverExportBlob({
        blob: pdfRes.blob,
        fileName: filename,
        format: "pdf",
        pageCount: 1,
        downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(pdfRes.bytes)})`,
      });
    } catch (err) {
      toast.error("Could not build the A4 PDF sheet. Please try again.");
      if (isEmbedModeRef.current) {
        postMessageToEmbedHost(
          {
            namespace: RECTIFY_EMBED_NAMESPACE,
            type: "rectify:error",
            message: err instanceof Error ? err.message : "Could not build the A4 PDF sheet.",
          },
          embedOriginRef.current,
        );
      }
    } finally {
      setIsExportingHub(null);
    }
  }, [cardSides, targetSize, documentTitle, deliverExportBlob]);

  const handleDownloadIdHubImage = useCallback(async () => {
    if (!cardSides.front || !cardSides.back) return;
    setIsExportingHub("image");
    try {
      const sheetCanvas = buildIdCardSheetCanvas(cardSides.front.canvas, cardSides.back.canvas);
      const imgFormat = exportFormat === "pdf" ? "webp" : exportFormat;
      const imgRes = await optimizeCanvasToTargetSize(sheetCanvas, imgFormat, targetSize);
      const ext = imgFormat === "jpeg" ? "jpg" : imgFormat;
      const filename = `${safeSlug(documentTitle, "id-card-a4")}.${ext}`;
      await deliverExportBlob({
        blob: imgRes.blob,
        fileName: filename,
        format: imgFormat,
        pageCount: 1,
        downloadSuccessMessage: `Downloaded ${filename} (${formatByteLabel(imgRes.bytes)})`,
      });
    } catch (err) {
      toast.error("Could not stitch the A4 image. Please try again.");
      if (isEmbedModeRef.current) {
        postMessageToEmbedHost(
          {
            namespace: RECTIFY_EMBED_NAMESPACE,
            type: "rectify:error",
            message: err instanceof Error ? err.message : "Could not stitch the A4 image.",
          },
          embedOriginRef.current,
        );
      }
    } finally {
      setIsExportingHub(null);
    }
  }, [cardSides, exportFormat, targetSize, documentTitle, deliverExportBlob]);

  const handlePrintIdHubA4 = useCallback(() => {
    if (!cardSides.front || !cardSides.back) return;
    try {
      const sheetCanvas = buildIdCardSheetCanvas(cardSides.front.canvas, cardSides.back.canvas);
      printCanvasesA4([sheetCanvas], documentTitle.trim() || "ID Card A4");
    } catch {
      toast.error("Could not open the print dialog.");
    }
  }, [cardSides, documentTitle]);

  const handleSwapCardSides = useCallback(() => {
    setCardSides((prev) => ({
      front: prev.back,
      back: prev.front,
    }));
  }, []);

  const handleClearCardSide = useCallback((side: CardSide) => {
    setCardSides((prev) => {
      const existing = prev[side];
      if (existing && existing.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(existing.previewUrl);
      }
      return { ...prev, [side]: null };
    });
  }, []);

  // File picker, camera modal & drag-drop triggers
  const openFilePickerForSide = useCallback((side?: CardSide) => {
    if (side) {
      pendingSideTargetRef.current = side;
    } else {
      pendingSideTargetRef.current = !cardSidesRef.current.front ? "front" : "back";
    }
    fileInputRef.current?.click();
  }, []);

  const openCameraModal = useCallback((side?: CardSide) => {
    setCameraModal({
      open: true,
      targetSide: side,
      title: side ? (side === "front" ? "Capture Front Side" : "Capture Back Side") : "Take Photo",
    });
  }, []);

  const handleCameraCapture = useCallback(
    (file: File) => {
      const targetSide = cameraModal.targetSide;
      setCameraModal((prev) => ({ ...prev, open: false }));
      void handleLoadFiles([file], {
        targetSide,
        forceMode: targetSide ? "id-card" : "single",
      });
    },
    [cameraModal.targetSide, handleLoadFiles],
  );

  const handleCameraFallbackSelect = useCallback(() => {
    const targetSide = cameraModal.targetSide;
    setCameraModal((prev) => ({ ...prev, open: false }));
    openFilePickerForSide(targetSide);
  }, [cameraModal.targetSide, openFilePickerForSide]);

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length === 0) return;
    void handleLoadFiles(files, {
      targetSide: scanMode === "id-card" ? pendingSideTargetRef.current : undefined,
    });
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    setDragOverSide(null);
    const files = event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
    if (files.length === 0) return;
    if (scanMode === "id-card") {
      void handleLoadFiles([files[0]], { forceMode: "id-card" });
      return;
    }
    void handleLoadFiles(files);
  };

  // Filmstrip items derived from multi-page queue
  const filmstripItems = useMemo<FilmstripPageItem[]>(() => {
    return pages.map((page) => ({
      id: page.id,
      thumbnailUrl: page.thumbnailUrl,
      label: cleanInitialTitle(page.fileName),
      isProcessing: page.isDetecting || page.isWarping,
      hasAnnotations:
        page.annotations.redactions.length > 0 || page.annotations.signatures.length > 0,
    }));
  }, [pages]);

  // Contextual primary CTA copy for Enhance & Sign/Redact stages
  const primaryActionMeta = useMemo((): {
    label: string;
    kind: "download" | "next" | "stitch";
  } => {
    const baseMeta = ((): {
      label: string;
      kind: "download" | "next" | "stitch";
    } => {
      if (scanMode === "single") {
        if (exportFormat === "pdf") {
          if (pages.length <= 1) {
            return { label: "Download PDF", kind: "download" };
          }
          if (effectiveExportScope === "all-merged") {
            return { label: `Download ${pages.length}-Page PDF`, kind: "download" };
          }
          if (effectiveExportScope === "current") {
            return { label: `Download Page ${activePageIndex + 1} PDF`, kind: "download" };
          }
          return { label: `Download ${pages.length} PDFs (ZIP)`, kind: "download" };
        }

        const fmtLabel =
          exportFormat === "webp" ? "WebP" : exportFormat === "jpeg" ? "JPEG" : "PNG";
        const fmtPlural =
          exportFormat === "webp" ? "WebPs" : exportFormat === "jpeg" ? "JPEGs" : "PNGs";

        if (pages.length > 1 && effectiveExportScope === "all-zip") {
          return { label: `Download ${pages.length} ${fmtPlural} (ZIP)`, kind: "download" };
        }
        if (pages.length > 1) {
          return { label: `Download Page ${activePageIndex + 1} ${fmtLabel}`, kind: "download" };
        }
        return {
          label: `Download ${fmtLabel}`,
          kind: "download",
        };
      }

      const otherSide: CardSide = activeCardSide === "front" ? "back" : "front";
      if (cardSides[otherSide]) {
        return {
          label: exportFormat === "pdf" ? "Stitch A4 PDF" : "Stitch A4 Sheet",
          kind: "stitch",
        };
      }
      return {
        label: activeCardSide === "front" ? "Save Front & Scan Back" : "Save Back & Scan Front",
        kind: "next",
      };
    })();

    if (!isEmbedMode || baseMeta.kind === "next") {
      return baseMeta;
    }

    if (embedPrimaryLabel) {
      return { ...baseMeta, label: embedPrimaryLabel };
    }

    if (baseMeta.kind === "stitch") {
      return {
        ...baseMeta,
        label: exportFormat === "pdf" ? "Return A4 PDF" : "Return A4 Sheet",
      };
    }

    return {
      ...baseMeta,
      label: baseMeta.label.replace(/^Download\b/, "Return"),
    };
  }, [
    scanMode,
    exportFormat,
    effectiveExportScope,
    pages.length,
    activePageIndex,
    activeCardSide,
    cardSides,
    isEmbedMode,
    embedPrimaryLabel,
  ]);

  const isEditing = stage !== "empty" && activePage !== null;
  const pageCountForStage = scanMode === "single" ? Math.max(1, pages.length) : 1;

  return (
    <div
      className={cn(
        "flex w-full flex-col bg-[#f7f8fa] text-[#111318] dark:bg-[#090a0d] dark:text-[#f4f5f7]",
        isEditing || isEmbedMode ? "h-[100dvh] overflow-hidden" : "min-h-[100dvh]",
      )}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={scanMode === "single"}
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Studio Header (h-13 sm:h-14) */}
      <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-1.5 border-b border-[#e2e6ee] bg-white px-2 sm:h-14 sm:gap-2.5 sm:px-4 dark:border-white/[0.08] dark:bg-[#111318]">
        {/* Left: Tools link (or Cancel in embed mode) + Hairline + Logo */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {isEmbedMode ? (
            <button
              type="button"
              onClick={handleEmbedCancel}
              aria-label="Cancel scan"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] sm:w-auto sm:px-2 dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cancel</span>
            </button>
          ) : (
            <Link
              to="/tools"
              aria-label="Back to Tools"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] sm:w-auto sm:px-2 dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tools</span>
            </Link>
          )}

          <span className="h-4 w-px shrink-0 bg-[#e2e6ee] dark:bg-white/[0.1]" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-2 text-[#111318] dark:text-[#f4f5f7]">
            <RectifyLogoMark />
            <span
              className={cn(
                "font-display text-sm font-semibold tracking-tight",
                isEditing ? "hidden sm:inline" : "inline",
              )}
            >
              Rectify
            </span>
          </div>
        </div>

        {/* Center: 3-Tab Unified Workbench Switcher (editing only; clean/empty when landing) */}
        <div className="flex min-w-0 items-center justify-center">
          {isEditing ? (
            <div className="flex items-center gap-2">
              <div
                role="tablist"
                aria-label="Workbench stage"
                className="inline-flex items-center rounded-lg border border-[#e2e6ee] bg-[#f1f3f6] p-0.5 dark:border-white/[0.08] dark:bg-[#171a21]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={stage === "crop"}
                  onClick={() => void handleSwitchStage("crop")}
                  className={cn(
                    "inline-flex h-7 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-md px-2.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-xs",
                    stage === "crop"
                      ? "bg-[#111318] text-white shadow-xs dark:bg-[#f4f5f7] dark:text-[#090a0d]"
                      : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  <span className="sm:hidden">Crop</span>
                  <span className="hidden sm:inline">Straighten</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={stage === "enhance"}
                  disabled={activePage.isDetecting || activePage.isWarping}
                  onClick={() => void handleSwitchStage("enhance")}
                  className={cn(
                    "inline-flex h-7 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-md px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50 sm:px-3 sm:text-xs",
                    stage === "enhance"
                      ? "bg-[#111318] text-white shadow-xs dark:bg-[#f4f5f7] dark:text-[#090a0d]"
                      : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  <span>Enhance</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={stage === "annotate"}
                  disabled={activePage.isDetecting || activePage.isWarping}
                  onClick={() => void handleSwitchStage("annotate")}
                  className={cn(
                    "inline-flex h-7 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-md px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50 sm:px-3 sm:text-xs",
                    stage === "annotate"
                      ? "bg-[#111318] text-white shadow-xs dark:bg-[#f4f5f7] dark:text-[#090a0d]"
                      : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  <span className="sm:hidden">Sign</span>
                  <span className="hidden sm:inline">Sign &amp; Redact</span>
                </button>
              </div>

              {scanMode === "id-card" ? (
                <span className="hidden rounded-md border border-[#e2e6ee] bg-[#f7f8fa] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#5c6370] lg:inline-block dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6]">
                  {activeCardSide === "front" ? "Front" : "Back"}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right: Editable Filename (md+ when editing) + New Scan/Cancel + ThemeToggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isEditing ? (
            <>
              <label className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-2.5 text-xs text-[#5c6370] transition-colors focus-within:border-[#3b82f6] focus-within:bg-white md:inline-flex dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:focus-within:border-[#3b82f6] dark:focus-within:bg-[#111318]">
                <Pencil className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                <span className="sr-only">Export file name</span>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  placeholder="Document_Name"
                  aria-label="Export file name"
                  className="w-28 bg-transparent text-xs font-medium text-[#111318] outline-none placeholder:text-[#9aa1ae] lg:w-40 dark:text-[#f4f5f7] dark:placeholder:text-[#646c7a]"
                />
              </label>

              <button
                type="button"
                onClick={handleResetStudio}
                title={scanMode === "id-card" ? "Back to ID Card Hub" : "New Scan"}
                aria-label={scanMode === "id-card" ? "Back to ID Card Hub" : "New Scan"}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] sm:w-auto sm:px-2.5 dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16] dark:hover:bg-[#1e232c]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {scanMode === "id-card" ? "Cancel" : "New Scan"}
                </span>
              </button>
            </>
          ) : null}

          {!isEmbedMode ? (
            <Link
              to="/tools/rectify/docs"
              title="Developer API & SDK Docs"
              aria-label="Developer API and SDK Documentation"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:border-white/[0.16] dark:hover:bg-[#1e232c] dark:hover:text-[#f4f5f7]"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}

          <ThemeToggle className="border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] hover:border-[#cbd1dc] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:border-white/[0.16] dark:hover:text-[#f4f5f7]" />
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          isEditing ? "overflow-hidden" : isEmbedMode && "overflow-y-auto",
        )}
      >
        {!isEditing ? (
          <>
            <div className="mx-auto flex min-h-[calc(100dvh-3.25rem)] w-full max-w-3xl flex-col justify-center px-4 py-8 sm:min-h-[calc(100dvh-3.5rem)] sm:px-6 sm:py-12">
              {/* Hero Heading + Centered Mode Segmented Switcher */}
              <div className="text-center">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111318] sm:text-3xl dark:text-[#f4f5f7]">
                  Drop a document photo to rectify
                </h1>
                <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                  Straighten skewed pages, clear shadows, sign or redact, and export at exact
                  document size or PDF.
                </p>

                <div className="mt-5 mb-5 flex justify-center">
                  <div
                    role="tablist"
                    aria-label="Scanner mode"
                    className="inline-flex items-center rounded-xl border border-[#e2e6ee] bg-[#eef0f4] p-1 dark:border-white/[0.08] dark:bg-[#171a21]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={scanMode === "single"}
                      onClick={() => setScanMode("single")}
                      className={cn(
                        "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-all",
                        scanMode === "single"
                          ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.04)] dark:bg-[#242a34] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
                          : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      <FileImage className="h-3.5 w-3.5 shrink-0" />
                      <span>Document</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={scanMode === "id-card"}
                      onClick={() => setScanMode("id-card")}
                      className={cn(
                        "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-all",
                        scanMode === "id-card"
                          ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.04)] dark:bg-[#242a34] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
                          : "text-[#5c6370] hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0" />
                      <span>Two-Sided ID Card</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* ONE Unified Interactive Card */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (scanMode === "single") {
                    setIsDragOver(true);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsDragOver(false);
                  }
                }}
                onDrop={handleDrop}
                className={cn(
                  "relative rounded-2xl border border-dashed bg-white px-5 py-8 transition-colors sm:px-8 sm:py-10 dark:bg-[#12151a]",
                  scanMode === "single" && isDragOver
                    ? "border-[#3b82f6] bg-[#3b82f6]/[0.04] dark:border-[#3b82f6] dark:bg-[#3b82f6]/[0.07]"
                    : "border-[#cfd5df] dark:border-white/[0.14]",
                  scanMode === "single" && !isDragOver
                    ? "hover:border-[#adb6c5] dark:hover:border-white/[0.24]"
                    : "",
                )}
              >
                {scanMode === "single" ? (
                  <div className="flex flex-col items-center justify-center py-2 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#e2e6ee] bg-[#f7f8fa] text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7]">
                      {isLoadingFiles ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#3b82f6]" />
                      ) : (
                        <Upload className="h-5 w-5" />
                      )}
                    </div>

                    <p className="mt-4 text-sm font-medium text-[#111318] dark:text-[#f4f5f7]">
                      Drag &amp; drop photos here, or choose from your device
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openFilePickerForSide()}
                        disabled={isLoadingFiles || isLoadingSample}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#111318] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#090a0d] dark:hover:bg-white"
                      >
                        <FileImage className="h-4 w-4" />
                        <span>Select Images</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCameraModal()}
                        disabled={isLoadingFiles || isLoadingSample}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-4 text-sm font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] disabled:opacity-55 dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16] dark:hover:bg-[#1e232c]"
                      >
                        <Camera className="h-4 w-4 text-[#5c6370] dark:text-[#9098a6]" />
                        <span>Take Photo</span>
                      </button>
                    </div>

                    <p className="mt-5 font-mono text-[11px] text-[#7b8291] dark:text-[#6d7584]">
                      Supports JPG, PNG, WebP · Paste with Ctrl+V
                    </p>
                  </div>
                ) : (
                  <div>
                    {/* Two-Column Direct-Drop Front & Back ID Card Slots */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {(["front", "back"] as CardSide[]).map((side) => {
                        const scanned = cardSides[side];
                        const title = side === "front" ? "Front Side" : "Back Side";
                        const isSlotDragOver = dragOverSide === side;

                        return (
                          <div
                            key={side}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverSide(side);
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                setDragOverSide((prev) => (prev === side ? null : prev));
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverSide(null);
                              setIsDragOver(false);
                              const files = e.dataTransfer.files
                                ? Array.from(e.dataTransfer.files)
                                : [];
                              if (files.length === 0) return;
                              void handleLoadFiles([files[0]], {
                                targetSide: side,
                                forceMode: "id-card",
                              });
                            }}
                            className={cn(
                              "flex flex-col overflow-hidden rounded-xl border transition-colors",
                              isSlotDragOver
                                ? "border-[#3b82f6] bg-[#3b82f6]/[0.05] dark:border-[#3b82f6] dark:bg-[#3b82f6]/[0.08]"
                                : scanned
                                  ? "border-[#e2e6ee] bg-[#f7f8fa] dark:border-white/[0.08] dark:bg-[#171a21]"
                                  : "border-dashed border-[#cfd5df] bg-[#f9fafc] dark:border-white/[0.12] dark:bg-[#161920]",
                            )}
                          >
                            {/* Slot Header */}
                            <div className="flex items-center justify-between gap-2 border-b border-[#e2e6ee] px-3.5 py-2.5 dark:border-white/[0.07]">
                              <div className="flex items-center gap-2">
                                {scanned ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10b981]" />
                                ) : (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#cbd1dc] dark:bg-white/25" />
                                )}
                                <span className="text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
                                  {title}
                                </span>
                              </div>

                              {scanned ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-black/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-[#5c6370] tabular-nums dark:bg-white/[0.07] dark:text-[#9098a6]">
                                    {scanned.width}×{scanned.height}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openFilePickerForSide(side)}
                                    className="inline-flex h-6 cursor-pointer items-center rounded px-1.5 text-[11px] font-medium text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#98a0ae] dark:hover:bg-white/[0.08] dark:hover:text-[#f4f5f7]"
                                  >
                                    Replace
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleClearCardSide(side)}
                                    aria-label={`Clear ${title}`}
                                    title={`Clear ${title}`}
                                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#5c6370] transition-colors hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9098a6] dark:hover:bg-white/[0.08] dark:hover:text-[#f4f5f7]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono text-[10px] text-[#7b8291] dark:text-[#6d7584]">
                                  Drop photo
                                </span>
                              )}
                            </div>

                            {/* Slot Body */}
                            {scanned ? (
                              <div className="flex h-44 w-full items-center justify-center overflow-hidden p-3">
                                <img
                                  src={scanned.previewUrl}
                                  alt={`${title} scan`}
                                  className="max-h-full max-w-full rounded object-contain shadow-xs"
                                />
                              </div>
                            ) : (
                              <div className="flex h-44 flex-col items-center justify-center gap-3 px-4 py-5 text-center">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e2e6ee] bg-white text-[#5c6370] dark:border-white/[0.08] dark:bg-[#111318] dark:text-[#9098a6]">
                                  {isLoadingFiles ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
                                  ) : (
                                    <Upload className="h-4 w-4" />
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openFilePickerForSide(side)}
                                    disabled={isLoadingFiles}
                                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#090a0d] dark:hover:bg-white"
                                  >
                                    <FileImage className="h-3.5 w-3.5" />
                                    <span>Select Photo</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openCameraModal(side)}
                                    disabled={isLoadingFiles}
                                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-white px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] disabled:opacity-55 dark:border-white/[0.09] dark:bg-[#111318] dark:text-[#f4f5f7] dark:hover:border-white/[0.18] dark:hover:bg-[#1e232c]"
                                  >
                                    <Camera className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                                    <span>Camera</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Bottom Action Bar inside the SAME Unified Card */}
                    {cardSides.front || cardSides.back ? (
                      <div className="mt-5 space-y-3 border-t border-[#e2e6ee] pt-4 dark:border-white/[0.08]">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={handleSwapCardSides}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.16]"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            <span>Swap Sides</span>
                          </button>

                          {cardSides.front && cardSides.back ? (
                            <div
                              role="radiogroup"
                              aria-label="Target file size"
                              className="flex flex-wrap items-center gap-1"
                            >
                              {ID_HUB_SIZE_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={targetSize === preset.id}
                                  onClick={() => setTargetSize(preset.id)}
                                  className={cn(
                                    "h-7 cursor-pointer rounded-md px-2 font-mono text-[10.5px] font-medium transition-colors tabular-nums",
                                    targetSize === preset.id
                                      ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#090a0d]"
                                      : "border border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                                  )}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>

                        {cardSides.front && cardSides.back ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handleDownloadIdHubPdf}
                              disabled={isExportingHub !== null}
                              className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#1f242e] disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#090a0d] dark:hover:bg-white"
                            >
                              {isExportingHub === "pdf" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isEmbedMode
                                  ? (embedPrimaryLabel ?? "Return A4 PDF")
                                  : "Download A4 PDF"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadIdHubImage}
                              disabled={isExportingHub !== null}
                              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] disabled:opacity-55 dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.18]"
                            >
                              {isExportingHub === "image" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileImage className="h-3.5 w-3.5" />
                              )}
                              <span>{isEmbedMode ? "Return A4 Image" : "Download A4 Image"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handlePrintIdHubA4}
                              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ee] bg-[#f7f8fa] px-3.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#cbd1dc] hover:bg-[#f1f3f6] dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:hover:border-white/[0.18]"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Print A4</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-4 text-center font-mono text-[11px] text-[#7b8291] dark:text-[#6d7584]">
                        Straighten each side, then export both centered on a print-ready A4 sheet
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Quiet Sample Document Link (Document mode) */}
              {scanMode === "single" ? (
                <div className="mt-4 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => void handleTrySampleDocument()}
                    disabled={isLoadingSample || isLoadingFiles}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#5c6370] transition-colors hover:text-[#111318] disabled:opacity-55 dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]"
                  >
                    {isLoadingSample ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3b82f6]" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 opacity-80" />
                    )}
                    <span className="underline decoration-[#cbd1dc] underline-offset-4 hover:decoration-current dark:decoration-white/25">
                      Try with a sample document
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
            {stage === "empty" && !isEmbedMode ? <RectifySeoGuide /> : null}
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
            {/* Multi-Page Filmstrip (Document Mode) */}
            {scanMode === "single" && pages.length >= 1 && activePage ? (
              <RectifyFilmstrip
                pages={filmstripItems}
                activePageId={activePage.id}
                onSelectPage={handleSelectPage}
                onAddPages={() => openFilePickerForSide()}
                onMovePage={handleMovePage}
                onDeletePage={handleDeletePage}
              />
            ) : null}

            {/* Active Studio Stage */}
            {stage === "crop" && activePage ? (
              <RectifyCornerStage
                previewCanvas={activePage.loadedCanvases.previewCanvas}
                quad={activePage.quad}
                onChangeQuad={handleChangeQuad}
                onCommitQuad={handleCommitQuad}
                isDetecting={activePage.isDetecting}
                isDetected={activePage.isDetected}
                aspectPreset={activePage.aspectPreset}
                onAspectPresetChange={handleAspectPresetChange}
                onRotate90={handleCropRotate90}
                onReDetect={() => void handleReDetect()}
                onFullFrame={handleFullFrame}
                onUndo={handleCropUndo}
                onRedo={handleCropRedo}
                canUndo={activePage.cropHistoryIndex > 0}
                canRedo={
                  activePage.cropHistoryIndex >= 0 &&
                  activePage.cropHistoryIndex < activePage.cropHistory.length - 1
                }
                onProceed={() => void handleSwitchStage("enhance")}
                isProcessingProceed={activePage.isWarping}
              />
            ) : stage === "enhance" &&
              activePage &&
              activePage.warpedPreviewRaw &&
              (activePage.annotatedPreview || activePage.filteredPreview) ? (
              <RectifyEnhanceStage
                warpedRawCanvas={activePage.warpedPreviewRaw}
                filteredCanvas={activePage.annotatedPreview ?? activePage.filteredPreview!}
                isFiltering={activePage.isFiltering || activePage.isWarping}
                filterMode={activePage.filterMode}
                onFilterModeChange={handleFilterModeChange}
                aspectPreset={activePage.aspectPreset}
                onAspectPresetChange={handleAspectPresetChange}
                adjustments={activePage.adjustments}
                onAdjustmentsChange={handleAdjustmentsChange}
                onCommitAdjustments={handleCommitAdjustments}
                onResetAdjustments={handleResetAdjustments}
                exportFormat={exportFormat}
                onExportFormatChange={handleExportFormatChange}
                exportScope={effectiveExportScope}
                onExportScopeChange={setExportScope}
                exportSizeMode={exportSizeMode}
                onExportSizeModeChange={setExportSizeMode}
                customWidthPx={customWidthPx}
                customHeightPx={customHeightPx}
                customFitMode={customFitMode}
                onCustomSizeChange={handleCustomSizeChange}
                targetSize={targetSize}
                onTargetSizeChange={setTargetSize}
                exportDimensions={resolvedExportDimensions}
                estimatedBytes={estimatedBytes}
                isEstimatingSize={isEstimatingSize}
                pageCount={pageCountForStage}
                isIdCardWorkflow={scanMode === "id-card"}
                onRotate90={handleEnhanceRotate90}
                onUndo={handleEnhanceUndo}
                onRedo={handleEnhanceRedo}
                canUndo={activePage.enhanceHistoryIndex > 0}
                canRedo={
                  activePage.enhanceHistoryIndex >= 0 &&
                  activePage.enhanceHistoryIndex < activePage.enhanceHistory.length - 1
                }
                onExportPrimary={() => void handleExportPrimary()}
                onPrint={() => void handlePrint()}
                onCopyImage={() => void handleCopyImage()}
                isExporting={isExporting}
                isCopying={isCopying}
                justCopied={justCopied}
                primaryActionLabel={primaryActionMeta.label}
                primaryActionKind={primaryActionMeta.kind}
              />
            ) : stage === "annotate" && activePage && activePage.filteredPreview ? (
              <RectifyAnnotateStage
                baseCanvas={activePage.filteredPreview}
                annotations={activePage.annotations}
                onChangeAnnotations={handleChangeAnnotations}
                exportFormat={exportFormat}
                onExportFormatChange={handleExportFormatChange}
                exportScope={effectiveExportScope}
                onExportScopeChange={setExportScope}
                exportSizeMode={exportSizeMode}
                onExportSizeModeChange={setExportSizeMode}
                customWidthPx={customWidthPx}
                customHeightPx={customHeightPx}
                customFitMode={customFitMode}
                onCustomSizeChange={handleCustomSizeChange}
                targetSize={targetSize}
                onTargetSizeChange={setTargetSize}
                estimatedBytes={estimatedBytes}
                isEstimatingSize={isEstimatingSize}
                pageCount={pageCountForStage}
                isIdCardWorkflow={scanMode === "id-card"}
                onExportPrimary={() => void handleExportPrimary()}
                onPrint={() => void handlePrint()}
                onCopyImage={() => void handleCopyImage()}
                isExporting={isExporting}
                isCopying={isCopying}
                justCopied={justCopied}
                primaryActionLabel={primaryActionMeta.label}
                primaryActionKind={primaryActionMeta.kind}
              />
            ) : (
              <div className="flex flex-1 items-center justify-center bg-[#eaedf2] dark:bg-[#0e1015]">
                <div className="flex items-center gap-2.5 rounded-xl border border-black/[0.08] bg-white/90 px-4 py-2.5 text-xs font-medium text-[#111318] shadow-sm dark:border-white/[0.09] dark:bg-[#161920]/90 dark:text-[#f4f5f7]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
                  <span>Preparing page preview…</span>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Live WebRTC Camera Modal */}
      <RectifyCameraModal
        open={cameraModal.open}
        title={cameraModal.title}
        onClose={() => setCameraModal((prev) => ({ ...prev, open: false }))}
        onCapture={handleCameraCapture}
        onFallbackSelectFile={handleCameraFallbackSelect}
      />
    </div>
  );
}
