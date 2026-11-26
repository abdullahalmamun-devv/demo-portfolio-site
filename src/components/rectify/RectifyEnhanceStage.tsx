import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  Loader2,
  Redo2,
  RotateCcw,
  RotateCw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { applyScanFilterToCanvas } from "../../lib/document-scanner/filters";
import type { TargetFileSizePreset } from "../../lib/document-scanner/size-optimizer";
import type {
  DocumentAspectPreset,
  FilterAdjustments,
  Point,
  ScanFilterMode,
} from "../../lib/document-scanner/types";
import { cn } from "../../lib/utils";
import {
  RectifyExportActions,
  RectifyExportSettings,
  type RectifyCustomFitMode,
  type RectifyExportFormat,
  type RectifyExportScope,
  type RectifyExportSizeMode,
} from "./RectifyExportHub";

export type {
  RectifyCustomFitMode,
  RectifyExportFormat,
  RectifyExportScope,
  RectifyExportSizeMode,
} from "./RectifyExportHub";

export interface RectifyEnhanceStageProps {
  warpedRawCanvas: HTMLCanvasElement;
  filteredCanvas: HTMLCanvasElement;
  isFiltering: boolean;
  filterMode: ScanFilterMode;
  onFilterModeChange: (mode: ScanFilterMode) => void;
  aspectPreset: DocumentAspectPreset;
  onAspectPresetChange: (preset: DocumentAspectPreset) => void;
  adjustments: FilterAdjustments;
  onAdjustmentsChange: (next: FilterAdjustments) => void;
  onCommitAdjustments: (next: FilterAdjustments) => void;
  onResetAdjustments: () => void;
  exportFormat: RectifyExportFormat;
  onExportFormatChange: (fmt: RectifyExportFormat) => void;
  exportScope: RectifyExportScope;
  onExportScopeChange: (scope: RectifyExportScope) => void;
  exportSizeMode: RectifyExportSizeMode;
  onExportSizeModeChange: (mode: RectifyExportSizeMode) => void;
  customWidthPx: number;
  customHeightPx: number;
  customFitMode: RectifyCustomFitMode;
  onCustomSizeChange: (next: {
    widthPx: number;
    heightPx: number;
    fitMode: RectifyCustomFitMode;
  }) => void;
  targetSize: TargetFileSizePreset;
  onTargetSizeChange: (size: TargetFileSizePreset) => void;
  exportDimensions: { width: number; height: number };
  estimatedBytes: number | null;
  isEstimatingSize?: boolean;
  pageCount: number;
  isIdCardWorkflow?: boolean;
  onRotate90: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onExportPrimary: () => void;
  onPrint: () => void;
  onCopyImage: () => void;
  isExporting: boolean;
  isCopying: boolean;
  justCopied?: boolean;
  primaryActionLabel: string;
  primaryActionKind?: "download" | "next" | "stitch";
}

const FILTER_PRESETS: Array<{ id: ScanFilterMode; label: string; hint: string }> = [
  { id: "original", label: "Original", hint: "Unfiltered" },
  { id: "magic-color", label: "Magic Color", hint: "Clean paper" },
  { id: "grayscale", label: "Grayscale", hint: "Balanced ink" },
  { id: "bw-sharp", label: "Sharp B&W", hint: "Crisp text" },
];

const ASPECT_PRESETS: Array<{ id: DocumentAspectPreset; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "a4", label: "A4" },
  { id: "id-card", label: "ID Card" },
  { id: "original", label: "Original" },
];

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const MIN_SPLIT = 5;
const MAX_SPLIT = 95;

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100));
}

function clampSplit(value: number): number {
  return Math.max(MIN_SPLIT, Math.min(MAX_SPLIT, value));
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RectifyEnhanceStage({
  warpedRawCanvas,
  filteredCanvas,
  isFiltering,
  filterMode,
  onFilterModeChange,
  aspectPreset,
  onAspectPresetChange,
  adjustments,
  onAdjustmentsChange,
  onCommitAdjustments,
  onResetAdjustments,
  exportFormat,
  onExportFormatChange,
  exportScope,
  onExportScopeChange,
  exportSizeMode,
  onExportSizeModeChange,
  customWidthPx,
  customHeightPx,
  customFitMode,
  onCustomSizeChange,
  targetSize,
  onTargetSizeChange,
  exportDimensions,
  estimatedBytes,
  isEstimatingSize = false,
  pageCount,
  isIdCardWorkflow = false,
  onRotate90,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onExportPrimary,
  onPrint,
  onCopyImage,
  isExporting,
  isCopying,
  justCopied = false,
  primaryActionLabel,
  primaryActionKind = "download",
}: RectifyEnhanceStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const documentFrameRef = useRef<HTMLDivElement | null>(null);
  const filteredDisplayRef = useRef<HTMLCanvasElement | null>(null);
  const rawOverlayRef = useRef<HTMLCanvasElement | null>(null);

  const [viewZoom, setViewZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [splitDragPointerId, setSplitDragPointerId] = useState<number | null>(null);
  const [holdOriginal, setHoldOriginal] = useState(false);
  const [fineTuneOpen, setFineTuneOpen] = useState(true);
  const [panDrag, setPanDrag] = useState<{
    pointerId: number;
    startClient: Point;
    startPan: Point;
  } | null>(null);

  const [thumbnails, setThumbnails] = useState<Partial<Record<ScanFilterMode, string>>>({});
  const latestAdjustmentsRef = useRef(adjustments);

  useEffect(() => {
    latestAdjustmentsRef.current = adjustments;
  }, [adjustments]);

  // Paint enhanced document into base display canvas
  useEffect(() => {
    const target = filteredDisplayRef.current;
    if (!target) return;
    target.width = filteredCanvas.width;
    target.height = filteredCanvas.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(filteredCanvas, 0, 0);
  }, [filteredCanvas]);

  // Paint raw warped document into aligned overlay canvas when split compare or hold peek is active
  useEffect(() => {
    if (!splitCompare && !holdOriginal) return;
    const target = rawOverlayRef.current;
    if (!target) return;
    target.width = warpedRawCanvas.width;
    target.height = warpedRawCanvas.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(warpedRawCanvas, 0, 0);
  }, [warpedRawCanvas, splitCompare, holdOriginal]);

  // Reset zoom and pan when document geometry swaps (rotate or aspect change)
  useEffect(() => {
    setViewZoom(1);
    setPan({ x: 0, y: 0 });
  }, [warpedRawCanvas]);

  // Generate live 2x2 filter preview thumbnails from user's own warped document
  useEffect(() => {
    let cancelled = false;

    const buildThumbnails = async () => {
      const srcW = warpedRawCanvas.width;
      const srcH = warpedRawCanvas.height;
      const maxThumbDim = 160;
      const scale = Math.min(1, maxThumbDim / Math.max(1, srcW, srcH));
      const thumbBase = document.createElement("canvas");
      thumbBase.width = Math.max(24, Math.round(srcW * scale));
      thumbBase.height = Math.max(24, Math.round(srcH * scale));
      const ctx = thumbBase.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(warpedRawCanvas, 0, 0, thumbBase.width, thumbBase.height);

      const next: Partial<Record<ScanFilterMode, string>> = {};
      for (const preset of FILTER_PRESETS) {
        if (cancelled) return;
        const processed = await applyScanFilterToCanvas(thumbBase, preset.id, {
          brightness: 0,
          contrast: 0,
          strength: 80,
        });
        if (cancelled) return;
        next[preset.id] = processed.toDataURL("image/jpeg", 0.82);
      }

      if (!cancelled) {
        setThumbnails(next);
      }
    };

    void buildThumbnails();

    return () => {
      cancelled = true;
    };
  }, [warpedRawCanvas]);

  // Non-passive wheel zoom on the studio canvas
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      setViewZoom((prev) => {
        const next = clampZoom(prev * factor);
        if (next <= 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const rect = documentFrameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const nextPercent = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(clampSplit(nextPercent));
  }, []);

  const handleSplitPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.stopPropagation();
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setSplitDragPointerId(event.pointerId);
      updateSplitFromClientX(event.clientX);
    },
    [updateSplitFromClientX],
  );

  const handleSplitPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (splitDragPointerId !== event.pointerId) return;
      event.stopPropagation();
      updateSplitFromClientX(event.clientX);
    },
    [splitDragPointerId, updateSplitFromClientX],
  );

  const handleSplitPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (splitDragPointerId !== event.pointerId) return;
      event.stopPropagation();
      setSplitDragPointerId(null);
    },
    [splitDragPointerId],
  );

  const handleSplitKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplitPercent((prev) => clampSplit(prev - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplitPercent((prev) => clampSplit(prev + step));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSplitPercent(MIN_SPLIT);
    } else if (event.key === "End") {
      event.preventDefault();
      setSplitPercent(MAX_SPLIT);
    }
  }, []);

  const handleViewportPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        event.target instanceof Element &&
        event.target.closest("button, input, [data-canvas-toolbar]")
      ) {
        return;
      }
      if (viewZoom <= 1) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setPanDrag({
        pointerId: event.pointerId,
        startClient: { x: event.clientX, y: event.clientY },
        startPan: pan,
      });
    },
    [viewZoom, pan],
  );

  const handleViewportPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!panDrag || panDrag.pointerId !== event.pointerId) return;
      setPan({
        x: panDrag.startPan.x + (event.clientX - panDrag.startClient.x),
        y: panDrag.startPan.y + (event.clientY - panDrag.startClient.y),
      });
    },
    [panDrag],
  );

  const handleViewportPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!panDrag || panDrag.pointerId !== event.pointerId) return;
      setPanDrag(null);
    },
    [panDrag],
  );

  const handleZoomIn = () => setViewZoom((z) => clampZoom(z + 0.25));
  const handleZoomOut = () =>
    setViewZoom((z) => {
      const next = clampZoom(z - 0.25);
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  const handleZoomReset = () => {
    setViewZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleToggleSplitCompare = () => {
    setSplitCompare((prev) => {
      const next = !prev;
      if (next) {
        setHoldOriginal(false);
      }
      return next;
    });
  };

  const strengthValue = adjustments.strength ?? 80;
  const isModified =
    adjustments.brightness !== 0 ||
    adjustments.contrast !== 0 ||
    (filterMode === "magic-color" && strengthValue !== 80);

  const invScale = 1 / viewZoom;
  const isDraggingSplit = splitDragPointerId !== null;
  const formattedEstimatedSize = estimatedBytes !== null ? `~${formatBytes(estimatedBytes)}` : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Studio Matte Canvas Surface */}
      <div
        ref={viewportRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerEnd}
        onPointerCancel={handleViewportPointerEnd}
        onDoubleClick={handleZoomReset}
        className={cn(
          "relative flex h-[42dvh] min-h-[236px] max-h-[400px] shrink-0 items-center justify-center overflow-hidden bg-[#eaedf2] p-3 pb-14 select-none touch-none sm:p-5 sm:pb-16 lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1 lg:p-8 lg:pb-16 dark:bg-[#0e1015]",
          viewZoom > 1 ? (panDrag ? "cursor-grabbing" : "cursor-grab") : "cursor-default",
        )}
      >
        {/* Top-left Floating Telemetry Pill */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-wrap items-center gap-2 lg:top-3.5 lg:left-3.5">
          <div className="flex items-center gap-2 rounded-full border border-black/10 bg-white/90 px-2.5 py-1 font-mono text-[10.5px] text-[#111318] shadow-[0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-md tabular-nums lg:px-3 lg:py-1.5 lg:text-[11px] dark:border-white/10 dark:bg-[#14171d]/90 dark:text-white/90 dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)]">
            <span>
              {exportDimensions.width} × {exportDimensions.height}
            </span>
            <span className="text-black/25 dark:text-white/25" aria-hidden="true">
              ·
            </span>
            {isEstimatingSize ? (
              <span className="inline-flex items-center gap-1.5 text-[#5c6472] dark:text-[#98a0ae]">
                <Loader2 className="h-3 w-3 animate-spin text-[#059669] dark:text-[#10b981]" />
                <span>Sizing</span>
              </span>
            ) : formattedEstimatedSize ? (
              <span className="font-medium text-[#059669] dark:text-[#10b981]">
                {formattedEstimatedSize}
              </span>
            ) : (
              <span className="text-black/40 dark:text-white/40">—</span>
            )}
          </div>

          {!splitCompare && holdOriginal ? (
            <div className="rounded-full border border-black/10 bg-[#111318] px-2.5 py-1 text-[11px] font-medium text-white shadow-xs dark:border-white/15 dark:bg-[#f4f5f7] dark:text-[#0b0d10]">
              Original
            </div>
          ) : null}
        </div>

        {/* Top-right Subtle Filter Rendering Pill */}
        {isFiltering ? (
          <div className="pointer-events-none absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 rounded-full border border-black/10 bg-white/90 px-2.5 py-1 font-mono text-[10.5px] text-[#111318] shadow-[0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-md lg:top-3.5 lg:right-3.5 lg:px-3 lg:py-1.5 lg:text-[11px] dark:border-white/10 dark:bg-[#14171d]/90 dark:text-white/90">
            <Loader2 className="h-3 w-3 animate-spin text-[#059669] dark:text-[#10b981]" />
            <span>Rendering</span>
          </div>
        ) : null}

        {/* Zoomable & Pannable Document Paper Stage */}
        <div
          className="relative flex max-h-full max-w-full items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${viewZoom})`,
            transformOrigin: "center center",
          }}
        >
          <div
            ref={documentFrameRef}
            className="relative inline-flex max-h-[calc(42dvh-5.25rem)] max-w-full items-center justify-center rounded-[2px] ring-1 ring-black/[0.06] shadow-[0_14px_42px_rgba(15,18,24,0.16)] lg:max-h-[calc(100dvh-10.5rem)] dark:ring-white/[0.08] dark:shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
          >
            {/* Base Layer: Enhanced Document */}
            <canvas
              ref={filteredDisplayRef}
              className="block h-auto max-h-[calc(42dvh-5.25rem)] w-auto max-w-full rounded-[2px] lg:max-h-[calc(100dvh-10.5rem)]"
            />

            {/* Aligned Raw Layer: Full-cover during Hold-to-Compare, Clipped during Split Curtain */}
            {splitCompare || holdOriginal ? (
              <canvas
                ref={rawOverlayRef}
                className="pointer-events-none absolute inset-0 h-full w-full rounded-[2px]"
                style={
                  splitCompare ? { clipPath: `inset(0 ${100 - splitPercent}% 0 0)` } : undefined
                }
              />
            ) : null}

            {/* Interactive Before / After Split Curtain Controls */}
            {splitCompare ? (
              <>
                <span
                  style={{
                    transform: `scale(${invScale})`,
                    transformOrigin: "top left",
                  }}
                  className={cn(
                    "pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-md border border-black/10 bg-white/88 px-2 py-0.5 text-[10.5px] font-medium text-[#111318] shadow-xs backdrop-blur-md transition-opacity duration-150 dark:border-white/12 dark:bg-[#14171d]/88 dark:text-white/90",
                    splitPercent < 17 ? "opacity-0" : "opacity-100",
                  )}
                >
                  Original
                </span>
                <span
                  style={{
                    transform: `scale(${invScale})`,
                    transformOrigin: "top right",
                  }}
                  className={cn(
                    "pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-md border border-black/10 bg-white/88 px-2 py-0.5 text-[10.5px] font-medium text-[#111318] shadow-xs backdrop-blur-md transition-opacity duration-150 dark:border-white/12 dark:bg-[#14171d]/88 dark:text-white/90",
                    splitPercent > 83 ? "opacity-0" : "opacity-100",
                  )}
                >
                  Enhanced
                </span>

                {/* Full-height draggable divider bar */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Before and after split comparison"
                  aria-valuemin={MIN_SPLIT}
                  aria-valuemax={MAX_SPLIT}
                  aria-valuenow={Math.round(splitPercent)}
                  onPointerDown={handleSplitPointerDown}
                  onPointerMove={handleSplitPointerMove}
                  onPointerUp={handleSplitPointerEnd}
                  onPointerCancel={handleSplitPointerEnd}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setSplitPercent(50);
                  }}
                  onKeyDown={handleSplitKeyDown}
                  style={{ left: `${splitPercent}%` }}
                  className="group absolute inset-y-0 z-20 flex w-10 -translate-x-1/2 cursor-ew-resize items-center justify-center touch-none focus-visible:outline-none"
                >
                  {/* Crisp divider rule */}
                  <div className="pointer-events-none h-full w-[1.5px] bg-white shadow-[0_0_0_1px_rgba(15,18,24,0.22),0_0_10px_rgba(0,0,0,0.25)]" />

                  {/* Tactile circular drag handle */}
                  <div
                    style={{
                      transform: `translate(-50%, -50%) scale(${invScale * (isDraggingSplit ? 1.08 : 1)})`,
                    }}
                    className={cn(
                      "pointer-events-none absolute top-1/2 left-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-black/15 bg-white text-[#111318] shadow-[0_3px_12px_rgba(15,18,24,0.26)] transition-shadow dark:border-white/20 dark:bg-[#1a1e26] dark:text-[#f4f5f7] dark:shadow-[0_4px_16px_rgba(0,0,0,0.65)]",
                      isDraggingSplit
                        ? "ring-2 ring-[#3b82f6]"
                        : "group-hover:ring-2 group-hover:ring-black/15 group-focus-visible:ring-2 group-focus-visible:ring-[#3b82f6] dark:group-hover:ring-white/25",
                    )}
                  >
                    <ChevronLeft className="-mr-1 h-3.5 w-3.5 stroke-[2.25]" />
                    <ChevronRight className="-ml-1 h-3.5 w-3.5 stroke-[2.25]" />
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Light-Adaptive Floating Bottom Canvas Dock */}
        <div
          data-canvas-toolbar="true"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="absolute bottom-2.5 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 rounded-xl border border-black/[0.08] bg-white/92 px-1 py-1 text-[#1e222b] shadow-[0_8px_28px_rgba(15,23,42,0.10),0_1px_2px_rgba(15,23,42,0.05)] backdrop-blur-md sm:px-1.5 lg:bottom-3.5 dark:border-white/[0.09] dark:bg-[#161920]/92 dark:text-[#e6e8ec] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <span
            className="mx-0.5 h-4 w-px shrink-0 bg-black/[0.09] sm:mx-1 dark:bg-white/[0.11]"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onRotate90}
            title="Rotate 90° clockwise"
            aria-label="Rotate 90 degrees"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <span
            className="mx-0.5 h-4 w-px shrink-0 bg-black/[0.09] sm:mx-1 dark:bg-white/[0.11]"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={handleZoomOut}
            disabled={viewZoom <= MIN_ZOOM}
            title="Zoom Out"
            aria-label="Zoom out"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomReset}
            title="Reset Zoom to 100%"
            className="inline-flex h-8 min-w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-1 font-mono text-[10.5px] font-medium text-[#111318] tabular-nums transition-colors hover:bg-black/[0.06] sm:min-w-[46px] sm:px-1.5 sm:text-[11px] dark:text-[#f4f5f7] dark:hover:bg-white/[0.09]"
          >
            {Math.round(viewZoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={viewZoom >= MAX_ZOOM}
            title="Zoom In"
            aria-label="Zoom in"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <span
            className="mx-0.5 h-4 w-px shrink-0 bg-black/[0.09] sm:mx-1 dark:bg-white/[0.11]"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={handleToggleSplitCompare}
            aria-pressed={splitCompare}
            title="Toggle Before / After Split Compare"
            aria-label="Split compare"
            className={cn(
              "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors select-none sm:w-auto sm:px-2.5",
              splitCompare
                ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                : "text-[#4b5362] hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white",
            )}
          >
            <Columns2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Split Compare</span>
          </button>

          {!splitCompare ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setHoldOriginal(true);
              }}
              onPointerUp={() => setHoldOriginal(false)}
              onPointerLeave={() => setHoldOriginal(false)}
              onPointerCancel={() => setHoldOriginal(false)}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") setHoldOriginal(true);
              }}
              onKeyUp={() => setHoldOriginal(false)}
              title="Hold to Compare Original"
              aria-label="Hold to compare original"
              className={cn(
                "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors select-none",
                holdOriginal
                  ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                  : "text-[#4b5362] hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white",
              )}
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Right Action Rail / Mobile Bottom Control Sheet */}
      <aside className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-[#e2e6ee] bg-[#fafbfc] lg:h-full lg:w-[312px] lg:flex-none lg:border-t-0 lg:border-l dark:border-white/[0.08] dark:bg-[#111318]">
        {/* Independent Scrollable Inspector Controls */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3.5 sm:p-4">
          {/* Look / Filter Live Thumbnail Grid (4-col strip on mobile, 2x2 cards on desktop) */}
          <section aria-label="Document look" className="space-y-2">
            <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
              Look
            </h2>
            <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2 lg:gap-2">
              {FILTER_PRESETS.map((preset) => {
                const isActive = filterMode === preset.id;
                const thumbSrc = thumbnails[preset.id];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onFilterModeChange(preset.id)}
                    aria-pressed={isActive}
                    className={cn(
                      "group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-lg border text-center transition-all lg:text-left",
                      isActive
                        ? "border-[#111318] bg-white ring-1 ring-[#111318] dark:border-[#f4f5f7] dark:bg-[#171a21] dark:ring-[#f4f5f7]"
                        : "border-black/[0.08] bg-white hover:border-black/[0.18] dark:border-white/[0.09] dark:bg-[#171a21] dark:hover:border-white/[0.2]",
                    )}
                  >
                    <div className="relative flex h-[42px] w-full items-center justify-center overflow-hidden bg-[#e5e9f0] lg:h-[58px] dark:bg-[#0d0f13]">
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={`${preset.label} preview`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full bg-[#e5e9f0] dark:bg-[#171a21]" />
                      )}
                      {isActive ? (
                        <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#111318] text-white shadow-xs lg:top-1.5 lg:right-1.5 lg:h-4 lg:w-4 dark:bg-[#f4f5f7] dark:text-[#0b0d10]">
                          <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                        </span>
                      ) : null}
                    </div>
                    <div className="px-1.5 py-1 lg:px-2.5 lg:py-1.5">
                      <div className="truncate text-[10.5px] font-medium text-[#111318] lg:text-[11.5px] dark:text-[#f4f5f7]">
                        {preset.label}
                      </div>
                      <div className="hidden text-[10px] text-[#5c6472] lg:block dark:text-[#8f97a6]">
                        {preset.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Page Shape Segmented Pills */}
          <section aria-label="Page shape" className="space-y-2">
            <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
              Page Shape
            </h2>
            <div
              role="radiogroup"
              aria-label="Page shape"
              className="grid grid-cols-4 gap-1 rounded-xl border border-black/[0.07] bg-[#eef0f4] p-1 dark:border-white/[0.07] dark:bg-[#171a21]"
            >
              {ASPECT_PRESETS.map((item) => {
                const isActive = aspectPreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onAspectPresetChange(item.id)}
                    className={cn(
                      "h-7 cursor-pointer rounded-lg text-[11px] font-medium transition-all",
                      isActive
                        ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] dark:bg-[#252a35] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
                        : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Collapsible Fine-Tune Sliders */}
          <section aria-label="Fine-tune adjustments" className="space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setFineTuneOpen((prev) => !prev)}
                aria-expanded={fineTuneOpen}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold tracking-[-0.01em] text-[#111318] transition-colors hover:text-black dark:text-[#f4f5f7] dark:hover:text-white"
              >
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-[#5c6472] transition-transform duration-150 dark:text-[#8f97a6]",
                    !fineTuneOpen && "-rotate-90",
                  )}
                />
                <span>Fine-Tune</span>
                {!fineTuneOpen && isModified ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3b82f6]" />
                ) : null}
              </button>

              {isModified ? (
                <button
                  type="button"
                  onClick={onResetAdjustments}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#5c6472] transition-colors hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              ) : null}
            </div>

            {fineTuneOpen ? (
              <div className="space-y-3 pt-0.5">
                {filterMode === "magic-color" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="rectify-intensity"
                        className="text-[#5c6472] dark:text-[#8f97a6]"
                      >
                        Intensity
                      </label>
                      <span className="font-mono text-[11px] font-medium text-[#111318] tabular-nums dark:text-[#f4f5f7]">
                        {strengthValue}%
                      </span>
                    </div>
                    <input
                      id="rectify-intensity"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={strengthValue}
                      onChange={(e) => {
                        const next: FilterAdjustments = {
                          ...latestAdjustmentsRef.current,
                          strength: Number(e.target.value),
                        };
                        latestAdjustmentsRef.current = next;
                        onAdjustmentsChange(next);
                      }}
                      onPointerUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                      onKeyUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#dfe3eb] accent-[#111318] lg:h-1.5 dark:bg-white/14 dark:accent-[#f4f5f7]"
                    />
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="rectify-brightness"
                      className="text-[#5c6472] dark:text-[#8f97a6]"
                    >
                      Brightness
                    </label>
                    <span className="font-mono text-[11px] font-medium text-[#111318] tabular-nums dark:text-[#f4f5f7]">
                      {adjustments.brightness > 0
                        ? `+${adjustments.brightness}`
                        : adjustments.brightness}
                    </span>
                  </div>
                  <input
                    id="rectify-brightness"
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={adjustments.brightness}
                    onChange={(e) => {
                      const next: FilterAdjustments = {
                        ...latestAdjustmentsRef.current,
                        brightness: Number(e.target.value),
                      };
                      latestAdjustmentsRef.current = next;
                      onAdjustmentsChange(next);
                    }}
                    onPointerUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                    onKeyUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#dfe3eb] accent-[#111318] lg:h-1.5 dark:bg-white/14 dark:accent-[#f4f5f7]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="rectify-contrast"
                      className="text-[#5c6472] dark:text-[#8f97a6]"
                    >
                      Contrast
                    </label>
                    <span className="font-mono text-[11px] font-medium text-[#111318] tabular-nums dark:text-[#f4f5f7]">
                      {adjustments.contrast > 0 ? `+${adjustments.contrast}` : adjustments.contrast}
                    </span>
                  </div>
                  <input
                    id="rectify-contrast"
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={adjustments.contrast}
                    onChange={(e) => {
                      const next: FilterAdjustments = {
                        ...latestAdjustmentsRef.current,
                        contrast: Number(e.target.value),
                      };
                      latestAdjustmentsRef.current = next;
                      onAdjustmentsChange(next);
                    }}
                    onPointerUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                    onKeyUp={() => onCommitAdjustments(latestAdjustmentsRef.current)}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#dfe3eb] accent-[#111318] lg:h-1.5 dark:bg-white/14 dark:accent-[#f4f5f7]"
                  />
                </div>
              </div>
            ) : null}
          </section>

          {/* Export Configuration Settings inside Scrollable Pane */}
          <RectifyExportSettings
            exportFormat={exportFormat}
            onExportFormatChange={onExportFormatChange}
            exportScope={exportScope}
            onExportScopeChange={onExportScopeChange}
            exportSizeMode={exportSizeMode}
            onExportSizeModeChange={onExportSizeModeChange}
            customWidthPx={customWidthPx}
            customHeightPx={customHeightPx}
            customFitMode={customFitMode}
            onCustomSizeChange={onCustomSizeChange}
            targetSize={targetSize}
            onTargetSizeChange={onTargetSizeChange}
            pageCount={pageCount}
            isIdCardWorkflow={isIdCardWorkflow}
          />
        </div>

        {/* Compact Pinned Export Action Bar */}
        <RectifyExportActions
          exportSizeMode={exportSizeMode}
          estimatedBytes={estimatedBytes}
          isEstimatingSize={isEstimatingSize}
          isIdCardWorkflow={isIdCardWorkflow}
          onExportPrimary={onExportPrimary}
          onPrint={onPrint}
          onCopyImage={onCopyImage}
          isExporting={isExporting}
          isCopying={isCopying}
          justCopied={justCopied}
          isDisabled={isFiltering}
          primaryActionLabel={primaryActionLabel}
          primaryActionKind={primaryActionKind}
        />
      </aside>
    </div>
  );
}
