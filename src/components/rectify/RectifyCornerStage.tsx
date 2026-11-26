import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowRight,
  Focus,
  Hand,
  Loader2,
  Maximize2,
  MousePointer2,
  Redo2,
  RotateCw,
  ScanSearch,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { CornerQuad, DocumentAspectPreset, Point } from "../../lib/document-scanner/types";
import { cn } from "../../lib/utils";

export type CornerKey = keyof CornerQuad;
export type EdgeKey = "top" | "right" | "bottom" | "left";

export interface RectifyCornerStageProps {
  previewCanvas: HTMLCanvasElement;
  quad: CornerQuad;
  onChangeQuad: (next: CornerQuad) => void;
  onCommitQuad: (next: CornerQuad) => void;
  isDetecting: boolean;
  isDetected: boolean;
  aspectPreset: DocumentAspectPreset;
  onAspectPresetChange: (preset: DocumentAspectPreset) => void;
  onRotate90: () => void;
  onReDetect: () => void;
  onFullFrame: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onProceed: () => void;
  isProcessingProceed?: boolean;
  proceedLabel?: string;
}

const CORNER_ORDER: CornerKey[] = ["topLeft", "topRight", "bottomRight", "bottomLeft"];

const CORNER_META: Record<CornerKey, { label: string; short: string }> = {
  topLeft: { label: "Top-Left", short: "TL" },
  topRight: { label: "Top-Right", short: "TR" },
  bottomRight: { label: "Bottom-Right", short: "BR" },
  bottomLeft: { label: "Bottom-Left", short: "BL" },
};

const EDGE_PAIRS: Record<EdgeKey, [CornerKey, CornerKey]> = {
  top: ["topLeft", "topRight"],
  right: ["topRight", "bottomRight"],
  bottom: ["bottomRight", "bottomLeft"],
  left: ["bottomLeft", "topLeft"],
};

const ASPECT_OPTIONS: Array<{ id: DocumentAspectPreset; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "a4", label: "A4" },
  { id: "id-card", label: "ID Card" },
  { id: "original", label: "Original" },
];

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const LOUPE_SIZE = 124;
const LOUPE_ZOOM = 2.6;
const KEYBOARD_LOUPE_TIMEOUT_MS = 1600;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100));
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

type ActiveDrag =
  | { kind: "corner"; corner: CornerKey; pointerId: number }
  | {
      kind: "edge";
      edge: EdgeKey;
      pointerId: number;
      startNorm: Point;
      startQuad: CornerQuad;
    }
  | {
      kind: "pan";
      pointerId: number;
      startClient: Point;
      startPan: Point;
    };

export function RectifyCornerStage({
  previewCanvas,
  quad,
  onChangeQuad,
  onCommitQuad,
  isDetecting,
  isDetected,
  aspectPreset,
  onAspectPresetChange,
  onRotate90,
  onReDetect,
  onFullFrame,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onProceed,
  isProcessingProceed = false,
  proceedLabel = "Apply & Enhance",
}: RectifyCornerStageProps) {
  const maskId = useId();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewZoom, setViewZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [toolMode, setToolMode] = useState<"select" | "hand">("select");
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [selectedCorner, setSelectedCorner] = useState<CornerKey | null>(null);
  const [keyboardLoupeCorner, setKeyboardLoupeCorner] = useState<CornerKey | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);

  const keyboardLoupeTimerRef = useRef<number | null>(null);
  const quadRef = useRef(quad);
  quadRef.current = quad;

  const clearKeyboardLoupe = useCallback(() => {
    if (keyboardLoupeTimerRef.current !== null) {
      window.clearTimeout(keyboardLoupeTimerRef.current);
      keyboardLoupeTimerRef.current = null;
    }
    setKeyboardLoupeCorner(null);
  }, []);

  const flashKeyboardLoupe = useCallback((corner: CornerKey) => {
    setKeyboardLoupeCorner(corner);
    if (keyboardLoupeTimerRef.current !== null) {
      window.clearTimeout(keyboardLoupeTimerRef.current);
    }
    keyboardLoupeTimerRef.current = window.setTimeout(() => {
      keyboardLoupeTimerRef.current = null;
      setKeyboardLoupeCorner(null);
    }, KEYBOARD_LOUPE_TIMEOUT_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (keyboardLoupeTimerRef.current !== null) {
        window.clearTimeout(keyboardLoupeTimerRef.current);
      }
    };
  }, []);

  const isPanMode = toolMode === "hand" || spaceHeld;
  const isDraggingQuad = activeDrag?.kind === "corner" || activeDrag?.kind === "edge";
  const activeLoupeCorner: CornerKey | null =
    activeDrag?.kind === "corner" ? activeDrag.corner : keyboardLoupeCorner;
  const showAlignmentGrid = isDraggingQuad || keyboardLoupeCorner !== null;

  // Draw previewCanvas into the stage canvas whenever source canvas changes
  useEffect(() => {
    const target = displayCanvasRef.current;
    if (!target) return;
    target.width = previewCanvas.width;
    target.height = previewCanvas.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(previewCanvas, 0, 0);
  }, [previewCanvas]);

  // Reset zoom, pan, and corner selection when source canvas swaps (new page or 90deg rotate)
  useEffect(() => {
    setViewZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedCorner(null);
    clearKeyboardLoupe();
  }, [previewCanvas, clearKeyboardLoupe]);

  // Non-passive wheel zoom on the studio viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      setViewZoom((prev) => {
        const next = clampZoom(prev * factor);
        if (next <= 1) {
          setPan({ x: 0, y: 0 });
        }
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Keyboard shortcuts: Tab corner cycle, Arrow nudge (1.5px / Shift 8px), V/H/Space tools, Escape
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === "Space") {
        event.preventDefault();
        setSpaceHeld(true);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === "v") {
        setToolMode("select");
        return;
      }
      if (lower === "h") {
        setToolMode("hand");
        return;
      }
      if (event.key === "Escape") {
        setSelectedCorner(null);
        clearKeyboardLoupe();
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const nextCorner: CornerKey = !selectedCorner
          ? event.shiftKey
            ? "bottomLeft"
            : "topLeft"
          : CORNER_ORDER[(CORNER_ORDER.indexOf(selectedCorner) + (event.shiftKey ? 3 : 1)) % 4];
        setSelectedCorner(nextCorner);
        flashKeyboardLoupe(nextCorner);
        return;
      }

      if (
        selectedCorner &&
        (event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight")
      ) {
        event.preventDefault();
        const stepPx = event.shiftKey ? 8 : 1.5;
        const dx =
          event.key === "ArrowLeft"
            ? -stepPx / Math.max(1, previewCanvas.width)
            : event.key === "ArrowRight"
              ? stepPx / Math.max(1, previewCanvas.width)
              : 0;
        const dy =
          event.key === "ArrowUp"
            ? -stepPx / Math.max(1, previewCanvas.height)
            : event.key === "ArrowDown"
              ? stepPx / Math.max(1, previewCanvas.height)
              : 0;
        const cur = quadRef.current;
        const pt = cur[selectedCorner];
        const nextQuad: CornerQuad = {
          ...cur,
          [selectedCorner]: {
            x: clamp01(pt.x + dx),
            y: clamp01(pt.y + dy),
          },
        };
        flashKeyboardLoupe(selectedCorner);
        onChangeQuad(nextQuad);
        onCommitQuad(nextQuad);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setSpaceHeld(false);
      }
    };

    const onBlur = () => setSpaceHeld(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    selectedCorner,
    previewCanvas.width,
    previewCanvas.height,
    onChangeQuad,
    onCommitQuad,
    clearKeyboardLoupe,
    flashKeyboardLoupe,
  ]);

  // Draw 2.6x optical magnifier loupe while dragging a corner
  useEffect(() => {
    if (!activeLoupeCorner) return;
    const loupe = loupeCanvasRef.current;
    if (!loupe) return;

    const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const backing = Math.round(LOUPE_SIZE * dpr);
    if (loupe.width !== backing || loupe.height !== backing) {
      loupe.width = backing;
      loupe.height = backing;
    }

    const ctx = loupe.getContext("2d");
    if (!ctx) return;

    const pt = quad[activeLoupeCorner];
    const cx = pt.x * previewCanvas.width;
    const cy = pt.y * previewCanvas.height;

    const overlayRect = overlayRef.current?.getBoundingClientRect();
    const displayScale = overlayRect
      ? Math.max(overlayRect.width / Math.max(1, previewCanvas.width), 0.1)
      : 1;
    const srcSpan = LOUPE_SIZE / (LOUPE_ZOOM * displayScale);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#111318";
    ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      previewCanvas,
      cx - srcSpan / 2,
      cy - srcSpan / 2,
      srcSpan,
      srcSpan,
      0,
      0,
      LOUPE_SIZE,
      LOUPE_SIZE,
    );

    const half = LOUPE_SIZE / 2;
    ctx.strokeStyle = "rgba(16, 185, 129, 0.88)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, 10);
    ctx.lineTo(half, half - 7);
    ctx.moveTo(half, half + 7);
    ctx.lineTo(half, LOUPE_SIZE - 10);
    ctx.moveTo(10, half);
    ctx.lineTo(half - 7, half);
    ctx.moveTo(half + 7, half);
    ctx.lineTo(LOUPE_SIZE - 10, half);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(half, half, 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(half, half, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }, [activeLoupeCorner, quad, previewCanvas, viewZoom]);

  const clientToNormalized = useCallback((clientX: number, clientY: number): Point | null => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  }, []);

  const handleViewportPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        event.target instanceof Element &&
        event.target.closest("button, [data-canvas-toolbar]")
      ) {
        return;
      }
      if (!isPanMode && event.button !== 1) {
        setSelectedCorner(null);
        clearKeyboardLoupe();
        return;
      }
      clearKeyboardLoupe();
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setActiveDrag({
        kind: "pan",
        pointerId: event.pointerId,
        startClient: { x: event.clientX, y: event.clientY },
        startPan: pan,
      });
    },
    [isPanMode, pan, clearKeyboardLoupe],
  );

  const handleCornerPointerDown = useCallback(
    (corner: CornerKey, event: ReactPointerEvent<HTMLButtonElement>) => {
      if (isPanMode) return;
      event.stopPropagation();
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      clearKeyboardLoupe();
      setSelectedCorner(corner);
      setActiveDrag({ kind: "corner", corner, pointerId: event.pointerId });
    },
    [isPanMode, clearKeyboardLoupe],
  );

  const handleEdgePointerDown = useCallback(
    (edge: EdgeKey, event: ReactPointerEvent<HTMLButtonElement>) => {
      if (isPanMode) return;
      event.stopPropagation();
      event.preventDefault();
      const startNorm = clientToNormalized(event.clientX, event.clientY);
      if (!startNorm) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      clearKeyboardLoupe();
      setActiveDrag({
        kind: "edge",
        edge,
        pointerId: event.pointerId,
        startNorm,
        startQuad: {
          topLeft: { ...quadRef.current.topLeft },
          topRight: { ...quadRef.current.topRight },
          bottomRight: { ...quadRef.current.bottomRight },
          bottomLeft: { ...quadRef.current.bottomLeft },
        },
      });
    },
    [isPanMode, clientToNormalized, clearKeyboardLoupe],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;

      if (activeDrag.kind === "pan") {
        setPan({
          x: activeDrag.startPan.x + (event.clientX - activeDrag.startClient.x),
          y: activeDrag.startPan.y + (event.clientY - activeDrag.startClient.y),
        });
        return;
      }

      const norm = clientToNormalized(event.clientX, event.clientY);
      if (!norm) return;

      if (activeDrag.kind === "corner") {
        const nextQuad: CornerQuad = {
          ...quadRef.current,
          [activeDrag.corner]: norm,
        };
        onChangeQuad(nextQuad);
        return;
      }

      if (activeDrag.kind === "edge") {
        const [k1, k2] = EDGE_PAIRS[activeDrag.edge];
        const dx = norm.x - activeDrag.startNorm.x;
        const dy = norm.y - activeDrag.startNorm.y;
        const p1 = activeDrag.startQuad[k1];
        const p2 = activeDrag.startQuad[k2];

        const minDx = Math.max(-p1.x, -p2.x);
        const maxDx = Math.min(1 - p1.x, 1 - p2.x);
        const minDy = Math.max(-p1.y, -p2.y);
        const maxDy = Math.min(1 - p1.y, 1 - p2.y);
        const clampedDx = Math.max(minDx, Math.min(maxDx, dx));
        const clampedDy = Math.max(minDy, Math.min(maxDy, dy));

        const nextQuad: CornerQuad = {
          ...activeDrag.startQuad,
          [k1]: { x: clamp01(p1.x + clampedDx), y: clamp01(p1.y + clampedDy) },
          [k2]: { x: clamp01(p2.x + clampedDx), y: clamp01(p2.y + clampedDy) },
        };
        onChangeQuad(nextQuad);
      }
    },
    [activeDrag, clientToNormalized, onChangeQuad],
  );

  const handlePointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
      if (activeDrag.kind === "corner" || activeDrag.kind === "edge") {
        onCommitQuad(quadRef.current);
      }
      setActiveDrag(null);
    },
    [activeDrag, onCommitQuad],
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

  // Precompute SVG polygon points (in 0..1000 space) and 3x3 perspective alignment grid lines
  const svgGeometry = useMemo(() => {
    const toSvg = (p: Point) => `${(p.x * 1000).toFixed(2)},${(p.y * 1000).toFixed(2)}`;
    const polygonPoints = [
      toSvg(quad.topLeft),
      toSvg(quad.topRight),
      toSvg(quad.bottomRight),
      toSvg(quad.bottomLeft),
    ].join(" ");

    const gridLines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const t of [1 / 3, 2 / 3]) {
      const topPt = lerpPoint(quad.topLeft, quad.topRight, t);
      const botPt = lerpPoint(quad.bottomLeft, quad.bottomRight, t);
      gridLines.push({
        x1: topPt.x * 1000,
        y1: topPt.y * 1000,
        x2: botPt.x * 1000,
        y2: botPt.y * 1000,
      });

      const leftPt = lerpPoint(quad.topLeft, quad.bottomLeft, t);
      const rightPt = lerpPoint(quad.topRight, quad.bottomRight, t);
      gridLines.push({
        x1: leftPt.x * 1000,
        y1: leftPt.y * 1000,
        x2: rightPt.x * 1000,
        y2: rightPt.y * 1000,
      });
    }

    return { polygonPoints, gridLines };
  }, [quad]);

  // Edge pill positions and visual angles (accounting for image aspect ratio)
  const edgeHandles = useMemo(() => {
    const aspectW = Math.max(1, previewCanvas.width);
    const aspectH = Math.max(1, previewCanvas.height);

    return (Object.keys(EDGE_PAIRS) as EdgeKey[]).map((edge) => {
      const [k1, k2] = EDGE_PAIRS[edge];
      const a = quad[k1];
      const b = quad[k2];
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const angleDeg = (Math.atan2((b.y - a.y) * aspectH, (b.x - a.x) * aspectW) * 180) / Math.PI;
      return { edge, midX, midY, angleDeg };
    });
  }, [quad, previewCanvas.width, previewCanvas.height]);

  const invScale = 1 / viewZoom;
  const loupeOnRight = activeLoupeCorner ? quad[activeLoupeCorner].x < 0.5 : true;
  const normalizedProceedLabel = proceedLabel.replace(/\s*→\s*$/, "");

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Subtle optical scan-line sweep keyframes */}
      <style>{`
        @keyframes rectify-scan-sweep {
          0% { transform: translateY(-100%); opacity: 0; }
          14% { opacity: 1; }
          86% { opacity: 1; }
          100% { transform: translateY(1000%); opacity: 0; }
        }
        .rectify-scan-line {
          animation: rectify-scan-sweep 1.45s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .rectify-scan-line { animation: none; opacity: 0.35; }
        }
      `}</style>

      {/* Studio Matte Canvas Surface */}
      <div
        ref={viewportRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onDoubleClick={() => {
          if (isPanMode) handleZoomReset();
        }}
        className={cn(
          "relative flex h-[50dvh] min-h-[260px] max-h-[460px] shrink-0 items-center justify-center overflow-hidden bg-[#eaedf2] p-3.5 pb-14 select-none touch-none sm:p-6 sm:pb-16 lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1 lg:p-8 lg:pb-16 dark:bg-[#0e1015]",
          isPanMode
            ? activeDrag?.kind === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-default",
        )}
      >
        {/* Clean Human-Friendly Floating Status Pill (top-left) */}
        <div
          className={cn(
            "pointer-events-none absolute top-2.5 left-2.5 z-20 flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/88 px-2.5 py-1 text-[11px] font-medium text-[#111318] shadow-[0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-md transition-opacity duration-150 lg:top-3.5 lg:left-3.5 lg:px-3 lg:py-1.5 lg:text-xs dark:border-white/[0.09] dark:bg-[#161920]/88 dark:text-[#f4f5f7] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)]",
            activeLoupeCorner && !loupeOnRight ? "opacity-0" : "opacity-100",
          )}
        >
          {isDetecting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#059669] dark:text-[#10b981]" />
              <span>Finding page edges…</span>
            </>
          ) : selectedCorner ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              <span>{CORNER_META[selectedCorner].short} · Arrow keys to nudge · Shift for 8px</span>
            </>
          ) : isDetected ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              <span>Page edges aligned</span>
            </>
          ) : (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#64748b] dark:bg-[#94a3b8]" />
              <span>Manual frame</span>
            </>
          )}
        </div>

        {/* 2.6x Precision Magnifier Loupe (positioned away from dragged corner) */}
        {activeLoupeCorner ? (
          <div
            className={cn(
              "pointer-events-none absolute top-2.5 z-30 overflow-hidden rounded-2xl border-2 border-white/90 bg-[#111318] ring-1 ring-black/15 shadow-[0_14px_34px_rgba(15,23,42,0.28)] lg:top-3.5 dark:border-white/20 dark:ring-black/50 dark:shadow-[0_16px_38px_rgba(0,0,0,0.65)]",
              loupeOnRight ? "right-2.5 lg:right-3.5" : "left-2.5 lg:left-3.5",
            )}
            style={{ width: LOUPE_SIZE, height: LOUPE_SIZE }}
          >
            <canvas
              ref={loupeCanvasRef}
              className="block h-full w-full"
              style={{ width: LOUPE_SIZE, height: LOUPE_SIZE }}
            />
            <div className="absolute right-1.5 bottom-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#10b981] tabular-nums backdrop-blur-sm">
              {CORNER_META[activeLoupeCorner].short} 2.6×
            </div>
          </div>
        ) : null}

        {/* Zoomable & Pannable Document Stage */}
        <div
          className="relative flex max-h-full max-w-full items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${viewZoom})`,
            transformOrigin: "center center",
          }}
        >
          <div
            ref={overlayRef}
            className="relative inline-flex max-h-[calc(50dvh-5.5rem)] max-w-full items-center justify-center lg:max-h-[calc(100dvh-10.5rem)]"
          >
            <canvas
              ref={displayCanvasRef}
              className="block h-auto max-h-[calc(50dvh-5.5rem)] w-auto max-w-full rounded-[3px] ring-1 ring-black/[0.07] shadow-[0_14px_36px_rgba(15,23,42,0.16),0_2px_6px_rgba(15,23,42,0.08)] lg:max-h-[calc(100dvh-10.5rem)] dark:ring-white/[0.08] dark:shadow-[0_18px_46px_rgba(0,0,0,0.62),0_2px_8px_rgba(0,0,0,0.35)]"
            />

            {/* Subtle Optical Scan-Line Sweep during detection */}
            {isDetecting ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[3px]">
                <div className="rectify-scan-line absolute inset-x-0 top-0 h-[10%] border-b-2 border-[#10b981] bg-gradient-to-b from-transparent to-[#10b981]/20" />
              </div>
            ) : null}

            {/* Pixel-exact SVG Dim Mask, 3x3 Drag Grid, and Emerald Quad Border */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <mask id={maskId}>
                  <rect x="0" y="0" width="1000" height="1000" fill="white" />
                  <polygon points={svgGeometry.polygonPoints} fill="black" />
                </mask>
              </defs>

              <rect
                x="0"
                y="0"
                width="1000"
                height="1000"
                fill="rgba(9, 10, 13, 0.44)"
                mask={`url(#${maskId})`}
              />

              {/* 3x3 alignment grid visible while actively dragging or keyboard-nudging */}
              {showAlignmentGrid
                ? svgGeometry.gridLines.map((line, index) => (
                    <line
                      key={index}
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="rgba(255, 255, 255, 0.42)"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))
                : null}

              <polygon
                points={svgGeometry.polygonPoints}
                fill="none"
                stroke="#10b981"
                strokeWidth={1.85}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* 4 Angled Edge-Midpoint Drag Pills */}
            {!isPanMode
              ? edgeHandles.map(({ edge, midX, midY, angleDeg }) => (
                  <button
                    key={edge}
                    type="button"
                    aria-label={`Adjust ${edge} edge`}
                    onPointerDown={(e) => handleEdgePointerDown(edge, e)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerEnd}
                    onPointerCancel={handlePointerEnd}
                    style={{
                      left: `${midX * 100}%`,
                      top: `${midY * 100}%`,
                      transform: `translate(-50%, -50%) rotate(${angleDeg}deg) scale(${invScale})`,
                    }}
                    className="group absolute z-10 flex h-9 w-12 cursor-grab items-center justify-center touch-none focus-visible:outline-none active:cursor-grabbing"
                  >
                    <span
                      className={cn(
                        "block h-[5px] w-6 rounded-full border border-[#10b981] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.28)] transition-transform",
                        activeDrag?.kind === "edge" && activeDrag.edge === edge
                          ? "scale-115 bg-[#10b981]"
                          : "group-hover:scale-110",
                      )}
                    />
                  </button>
                ))
              : null}

            {/* 4 Hollow Precision Circular Corner Reticles */}
            {!isPanMode
              ? CORNER_ORDER.map((cornerKey) => {
                  const pt = quad[cornerKey];
                  const isSelected = selectedCorner === cornerKey;
                  const isDraggingThis =
                    activeDrag?.kind === "corner" && activeDrag.corner === cornerKey;
                  return (
                    <button
                      key={cornerKey}
                      type="button"
                      aria-label={`Adjust ${CORNER_META[cornerKey].label} corner`}
                      aria-pressed={isSelected}
                      onPointerDown={(e) => handleCornerPointerDown(cornerKey, e)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerEnd}
                      onPointerCancel={handlePointerEnd}
                      style={{
                        left: `${pt.x * 100}%`,
                        top: `${pt.y * 100}%`,
                        transform: `translate(-50%, -50%) scale(${invScale})`,
                      }}
                      className="group absolute z-20 flex h-11 w-11 cursor-move items-center justify-center touch-none focus-visible:outline-none"
                    >
                      <span
                        className={cn(
                          "relative flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-[#10b981] bg-black/25 ring-1 ring-white/85 shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-transform",
                          isDraggingThis
                            ? "scale-115 border-white bg-[#10b981]/35 ring-[#10b981]"
                            : isSelected
                              ? "scale-115 border-white bg-[#10b981]/30 ring-2 ring-[#10b981] shadow-[0_0_0_3px_rgba(255,255,255,0.85),0_2px_8px_rgba(0,0,0,0.35)]"
                              : "group-hover:scale-110",
                        )}
                      >
                        <span className="h-[3px] w-[3px] rounded-full bg-white" />
                      </span>
                    </button>
                  );
                })
              : null}
          </div>
        </div>

        {/* Light-Adaptive Floating Bottom Canvas Toolbar */}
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
            onClick={() => setToolMode("select")}
            title="Select Corners (V)"
            aria-label="Select tool"
            aria-pressed={!isPanMode}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors",
              !isPanMode
                ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                : "text-[#4b5362] hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white",
            )}
          >
            <MousePointer2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setToolMode("hand")}
            title="Hand Pan (H or hold Space)"
            aria-label="Hand pan tool"
            aria-pressed={isPanMode}
            className={cn(
              "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors",
              isPanMode
                ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                : "text-[#4b5362] hover:bg-black/[0.06] hover:text-[#111318] dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white",
            )}
          >
            <Hand className="h-4 w-4" />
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
        </div>
      </div>

      {/* Right Action Rail / Mobile Bottom Control Sheet */}
      <aside className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-[#e2e6ee] bg-[#fafbfc] lg:h-full lg:w-[296px] lg:flex-none lg:border-t-0 lg:border-l dark:border-white/[0.08] dark:bg-[#111318]">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3.5 sm:p-4">
          {/* Page Geometry */}
          <section aria-label="Page geometry" className="space-y-2">
            <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
              Page Geometry
            </h2>
            <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2 lg:gap-2">
              <button
                type="button"
                onClick={onReDetect}
                disabled={isDetecting}
                className="inline-flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-black/[0.08] bg-white px-1.5 py-1.5 text-[10.5px] font-medium text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 lg:h-9 lg:min-h-0 lg:flex-row lg:gap-1.5 lg:px-2.5 lg:py-0 lg:text-xs dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b]"
              >
                <ScanSearch className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10b981]" />
                <span className="truncate">Re-detect</span>
              </button>
              <button
                type="button"
                onClick={onRotate90}
                disabled={isDetecting}
                className="inline-flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-black/[0.08] bg-white px-1.5 py-1.5 text-[10.5px] font-medium text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 lg:h-9 lg:min-h-0 lg:flex-row lg:gap-1.5 lg:px-2.5 lg:py-0 lg:text-xs dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b]"
              >
                <RotateCw className="h-3.5 w-3.5 shrink-0 text-[#5c6472] dark:text-[#9098a6]" />
                <span className="truncate">
                  Rotate<span className="hidden lg:inline"> 90°</span>
                </span>
              </button>
              <button
                type="button"
                onClick={onFullFrame}
                disabled={isDetecting}
                className="inline-flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-black/[0.08] bg-white px-1.5 py-1.5 text-[10.5px] font-medium text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 lg:h-9 lg:min-h-0 lg:flex-row lg:gap-1.5 lg:px-2.5 lg:py-0 lg:text-xs dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b]"
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0 text-[#5c6472] dark:text-[#9098a6]" />
                <span className="truncate">Full Page</span>
              </button>
              <button
                type="button"
                onClick={handleZoomReset}
                className="inline-flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-black/[0.08] bg-white px-1.5 py-1.5 text-[10.5px] font-medium text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-black/[0.16] hover:bg-[#f4f6f9] active:scale-[0.99] lg:h-9 lg:min-h-0 lg:flex-row lg:gap-1.5 lg:px-2.5 lg:py-0 lg:text-xs dark:border-white/[0.09] dark:bg-[#171a21] dark:text-[#f4f5f7] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e222b]"
              >
                <Focus className="h-3.5 w-3.5 shrink-0 text-[#5c6472] dark:text-[#9098a6]" />
                <span className="truncate">
                  Reset<span className="hidden lg:inline"> View</span>
                </span>
              </button>
            </div>
          </section>

          {/* Output Shape */}
          <section aria-label="Output shape" className="space-y-2">
            <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
              Output Shape
            </h2>
            <div
              role="radiogroup"
              aria-label="Output page shape"
              className="grid grid-cols-4 gap-1 rounded-xl border border-black/[0.07] bg-[#eef0f4] p-1 lg:grid-cols-2 dark:border-white/[0.07] dark:bg-[#171a21]"
            >
              {ASPECT_OPTIONS.map((option) => {
                const isActive = aspectPreset === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onAspectPresetChange(option.id)}
                    className={cn(
                      "inline-flex h-8 cursor-pointer items-center justify-center rounded-lg px-2 text-[11px] font-medium transition-all lg:px-2.5 lg:text-xs",
                      isActive
                        ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] dark:bg-[#252a35] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
                        : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Subtle Keyboard Shortcut Hint Strip */}
          <p className="rounded-lg border border-black/[0.06] bg-black/[0.025] px-3 py-2 text-[11px] leading-relaxed text-[#5c6472] lg:py-2.5 lg:text-[11.5px] dark:border-white/[0.06] dark:bg-white/[0.03] dark:text-[#8f97a6]">
            {selectedCorner
              ? `${CORNER_META[selectedCorner].label} · Arrow keys to nudge · Shift for 8px`
              : "Drag corners or edges · Tab + Arrows to fine-tune"}
          </p>
        </div>

        {/* Pinned Bottom Primary CTA */}
        <div className="shrink-0 border-t border-[#e2e6ee] bg-white px-3.5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-[#13161d]">
          <button
            type="button"
            onClick={onProceed}
            disabled={isDetecting || isProcessingProceed}
            className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#111318] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16)] transition-colors hover:bg-[#1f242e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
          >
            {isProcessingProceed ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Straightening…
              </>
            ) : (
              <>
                <span>{normalizedProceedLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
