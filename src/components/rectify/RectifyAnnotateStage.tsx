import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  Eraser,
  EyeOff,
  Grid2x2,
  Loader2,
  PenTool,
  Trash2,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  extractCleanSignatureDataUrl,
  type PageAnnotations,
  type RedactionBox,
  type RedactionStyle,
  type SignatureOverlay,
} from "../../lib/document-scanner/annotations";
import type { TargetFileSizePreset } from "../../lib/document-scanner/size-optimizer";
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
export type AnnotateExportFormat = RectifyExportFormat;

export interface RectifyAnnotateStageProps {
  baseCanvas: HTMLCanvasElement;
  annotations: PageAnnotations;
  onChangeAnnotations: (next: PageAnnotations) => void;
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
  estimatedBytes: number | null;
  isEstimatingSize?: boolean;
  pageCount: number;
  isIdCardWorkflow?: boolean;
  onExportPrimary: () => void;
  onPrint: () => void;
  onCopyImage: () => void;
  isExporting: boolean;
  isCopying: boolean;
  justCopied?: boolean;
  primaryActionLabel: string;
  primaryActionKind?: "download" | "next" | "stitch";
}

type AnnotateTool = RedactionStyle | "sign";
type InkColor = "black" | "blue";

type SelectedItem = { kind: "redaction"; id: string } | { kind: "signature"; id: string } | null;

interface StrokePoint {
  /** Normalized 0..1 inside the signature pad */
  x: number;
  y: number;
  /** Stroke width in logical CSS px */
  w: number;
  t: number;
}

interface DraftRedaction {
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  style: RedactionStyle;
}

interface ActiveTransform {
  pointerId: number;
  kind: "redaction" | "signature";
  mode: "move" | "resize";
  id: string;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
  originW: number;
  originH: number;
  aspectRatio?: number;
  preDragAnnotations: PageAnnotations;
  didMutate: boolean;
}

interface PanDragState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
}

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const MIN_REDACTION_DRAW_DIM = 0.012;
const MIN_REDACTION_RESIZE_DIM = 0.015;
const MIN_SIGNATURE_W = 0.06;
const MIN_SIGNATURE_H = 0.025;
const DEFAULT_SIGNATURE_W = 0.24;
const MAX_UNDO_HISTORY = 32;

const INK_HEX: Record<InkColor, string> = {
  black: "#0b0d10",
  blue: "#1d4ed8",
};

const TOOL_ITEMS: Array<{
  id: AnnotateTool;
  label: string;
  hint: string;
}> = [
  { id: "blackout", label: "Blackout", hint: "Solid mask" },
  { id: "blur", label: "Blur", hint: "Mosaic veil" },
  { id: "sign", label: "Sign", hint: "Ink overlay" },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100));
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadImageDimensions(dataUrl: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function hasVisibleInkPixels(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return false;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const step = Math.max(1, Math.floor((canvas.width * canvas.height) / 60000));
  for (let i = 0; i < data.length; i += 4 * step) {
    const alpha = data[i + 3];
    if (alpha <= 12) continue;
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (luma <= 212) return true;
  }
  return false;
}

function renderStrokesToPadCanvas(
  canvas: HTMLCanvasElement,
  strokes: StrokePoint[][],
  inkColor: InkColor,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(1, rect.width);
  const cssH = Math.max(1, rect.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetW = Math.max(1, Math.round(cssW * dpr));
  const targetH = Math.max(1, Math.round(cssH * dpr));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const strokeStyle = INK_HEX[inkColor];
  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = strokeStyle;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.length === 0) continue;

    if (stroke.length === 1) {
      const p = stroke[0];
      ctx.beginPath();
      ctx.arc(p.x * cssW, p.y * cssH, Math.max(1, p.w * 0.52), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    if (stroke.length === 2) {
      const p0 = stroke[0];
      const p1 = stroke[1];
      ctx.lineWidth = (p0.w + p1.w) * 0.5;
      ctx.beginPath();
      ctx.moveTo(p0.x * cssW, p0.y * cssH);
      ctx.lineTo(p1.x * cssW, p1.y * cssH);
      ctx.stroke();
      continue;
    }

    // Smooth quadratic Bezier segments through midpoints with tapered width
    let prevMidX = stroke[0].x * cssW;
    let prevMidY = stroke[0].y * cssH;

    for (let i = 1; i < stroke.length; i++) {
      const pPrev = stroke[i - 1];
      const pCurr = stroke[i];
      const cx = pPrev.x * cssW;
      const cy = pPrev.y * cssH;
      const midX = (pPrev.x + pCurr.x) * 0.5 * cssW;
      const midY = (pPrev.y + pCurr.y) * 0.5 * cssH;

      ctx.lineWidth = (pPrev.w + pCurr.w) * 0.5;
      ctx.beginPath();
      ctx.moveTo(prevMidX, prevMidY);
      ctx.quadraticCurveTo(cx, cy, midX, midY);
      ctx.stroke();

      prevMidX = midX;
      prevMidY = midY;
    }

    const last = stroke[stroke.length - 1];
    ctx.lineWidth = last.w;
    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.lineTo(last.x * cssW, last.y * cssH);
    ctx.stroke();
  }
}

export function RectifyAnnotateStage({
  baseCanvas,
  annotations,
  onChangeAnnotations,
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
  estimatedBytes,
  isEstimatingSize = false,
  pageCount,
  isIdCardWorkflow = false,
  onExportPrimary,
  onPrint,
  onCopyImage,
  isExporting,
  isCopying,
  justCopied = false,
  primaryActionLabel,
  primaryActionKind = "download",
}: RectifyAnnotateStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sigPadCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigUploadInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<AnnotateTool>("blackout");
  const [signaturePanelOpen, setSignaturePanelOpen] = useState(false);
  const [inkColor, setInkColor] = useState<InkColor>("black");
  const [hasPadStrokes, setHasPadStrokes] = useState(false);
  const [isPlacingSignature, setIsPlacingSignature] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [viewZoom, setViewZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panDrag, setPanDrag] = useState<PanDragState | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);

  const [selected, setSelected] = useState<SelectedItem>(null);
  const [draftDraw, setDraftDraw] = useState<DraftRedaction | null>(null);
  const [activeTransform, setActiveTransform] = useState<ActiveTransform | null>(null);
  const [undoStack, setUndoStack] = useState<PageAnnotations[]>([]);

  // Mutable refs for high-frequency pointer drawing & latest props
  const padStrokesRef = useRef<StrokePoint[][]>([]);
  const padDrawingPointerIdRef = useRef<number | null>(null);
  const annotationsRef = useRef<PageAnnotations>(annotations);
  annotationsRef.current = annotations;

  const isSignatureExpanded = tool === "sign" || signaturePanelOpen;
  const pageAspect = baseCanvas.width / Math.max(1, baseCanvas.height);

  // Verify selection still points to a live item
  const validSelected = useMemo<SelectedItem>(() => {
    if (!selected) return null;
    if (selected.kind === "redaction") {
      return annotations.redactions.some((r) => r.id === selected.id) ? selected : null;
    }
    return annotations.signatures.some((s) => s.id === selected.id) ? selected : null;
  }, [annotations.redactions, annotations.signatures, selected]);

  // Draw baseCanvas onto display canvas
  useEffect(() => {
    const target = displayCanvasRef.current;
    if (!target) return;
    target.width = baseCanvas.width;
    target.height = baseCanvas.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(baseCanvas, 0, 0);
  }, [baseCanvas]);

  // Reset transient view & history when switching pages / baseCanvas
  useEffect(() => {
    setViewZoom(1);
    setPan({ x: 0, y: 0 });
    setSelected(null);
    setDraftDraw(null);
    setActiveTransform(null);
    setUndoStack([]);
  }, [baseCanvas]);

  // Fit paper stage cleanly to viewport while strictly locking baseCanvas aspect ratio
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const computeStageSize = () => {
      const rect = viewport.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const isCompact = rect.width < 640 || rect.height < 420;
      const padX = isCompact ? 28 : 64;
      const padY = isCompact ? 88 : 116;
      const availW = Math.max(120, rect.width - padX);
      const availH = Math.max(110, rect.height - padY);
      const scale = Math.min(
        availW / Math.max(1, baseCanvas.width),
        availH / Math.max(1, baseCanvas.height),
      );
      setStageSize({
        width: Math.max(80, Math.round(baseCanvas.width * scale)),
        height: Math.max(80, Math.round(baseCanvas.height * scale)),
      });
    };

    computeStageSize();
    const observer = new ResizeObserver(computeStageSize);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [baseCanvas.width, baseCanvas.height]);

  // Non-passive wheel zoom on studio matte viewport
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

  // Keep signature drawing pad crisp across panel expansions, resizes, and ink switches
  useEffect(() => {
    if (!isSignatureExpanded) return;
    const pad = sigPadCanvasRef.current;
    if (!pad) return;

    const redraw = () => {
      renderStrokesToPadCanvas(pad, padStrokesRef.current, inkColor);
    };

    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(pad);
    return () => observer.disconnect();
  }, [isSignatureExpanded, inkColor]);

  const commitAnnotations = useCallback(
    (next: PageAnnotations, recordUndo = true) => {
      if (recordUndo) {
        const snapshot = annotationsRef.current;
        setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snapshot]);
      }
      onChangeAnnotations(next);
    },
    [onChangeAnnotations],
  );

  const removeRedaction = useCallback(
    (id: string) => {
      const current = annotationsRef.current;
      commitAnnotations({
        ...current,
        redactions: current.redactions.filter((box) => box.id !== id),
      });
      setSelected((prev) => (prev?.kind === "redaction" && prev.id === id ? null : prev));
    },
    [commitAnnotations],
  );

  const removeSignature = useCallback(
    (id: string) => {
      const current = annotationsRef.current;
      commitAnnotations({
        ...current,
        signatures: current.signatures.filter((sig) => sig.id !== id),
      });
      setSelected((prev) => (prev?.kind === "signature" && prev.id === id ? null : prev));
    },
    [commitAnnotations],
  );

  const handleUndoLast = useCallback(() => {
    if (undoStack.length > 0) {
      const previous = undoStack[undoStack.length - 1];
      setUndoStack((prev) => prev.slice(0, -1));
      onChangeAnnotations(previous);
      setSelected(null);
      return;
    }

    // Fallback when annotations existed prior to entering this stage
    const current = annotationsRef.current;
    if (current.signatures.length > 0) {
      onChangeAnnotations({
        ...current,
        signatures: current.signatures.slice(0, -1),
      });
      setSelected(null);
    } else if (current.redactions.length > 0) {
      onChangeAnnotations({
        ...current,
        redactions: current.redactions.slice(0, -1),
      });
      setSelected(null);
    }
  }, [onChangeAnnotations, undoStack]);

  const handleClearAll = useCallback(() => {
    const current = annotationsRef.current;
    if (current.redactions.length === 0 && current.signatures.length === 0) return;
    commitAnnotations({ redactions: [], signatures: [] });
    setSelected(null);
  }, [commitAnnotations]);

  // Keyboard shortcuts: Delete / Backspace removes selected markup, Escape deselects, Ctrl/Cmd+Z undoes
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && validSelected) {
        event.preventDefault();
        if (validSelected.kind === "redaction") {
          removeRedaction(validSelected.id);
        } else {
          removeSignature(validSelected.id);
        }
        return;
      }

      if (event.key === "Escape") {
        setSelected(null);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
        const current = annotationsRef.current;
        if (
          undoStack.length > 0 ||
          current.redactions.length > 0 ||
          current.signatures.length > 0
        ) {
          event.preventDefault();
          handleUndoLast();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndoLast, removeRedaction, removeSignature, undoStack.length, validSelected]);

  const getNormalizedCoords = useCallback((clientX: number, clientY: number) => {
    const el = overlayRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
      rectW: rect.width,
      rectH: rect.height,
    };
  }, []);

  // Viewport panning (when zoomed > 1 and clicking matte area or middle button)
  const handleViewportPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        event.target instanceof Element &&
        event.target.closest("button, input, [data-canvas-toolbar]")
      ) {
        return;
      }
      if (event.button === 1 || (viewZoom > 1 && event.target === event.currentTarget)) {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setPanDrag({
          pointerId: event.pointerId,
          startClientX: event.clientX,
          startClientY: event.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        });
        return;
      }
      if (event.target === event.currentTarget) {
        setSelected(null);
      }
    },
    [pan.x, pan.y, viewZoom],
  );

  const handleViewportPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!panDrag || panDrag.pointerId !== event.pointerId) return;
      setPan({
        x: panDrag.startPanX + (event.clientX - panDrag.startClientX),
        y: panDrag.startPanY + (event.clientY - panDrag.startClientY),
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

  // Overlay background pointer handling (draw new redaction box, or pan/deselect in sign mode)
  const handleOverlayPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button === 1) {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        setPanDrag({
          pointerId: event.pointerId,
          startClientX: event.clientX,
          startClientY: event.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        });
        return;
      }
      if (event.button !== 0) return;

      event.stopPropagation();
      setSelected(null);

      if (tool === "blackout" || tool === "blur") {
        const pt = getNormalizedCoords(event.clientX, event.clientY);
        if (!pt) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraftDraw({
          pointerId: event.pointerId,
          startX: pt.x,
          startY: pt.y,
          curX: pt.x,
          curY: pt.y,
          style: tool,
        });
      } else if (viewZoom > 1) {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setPanDrag({
          pointerId: event.pointerId,
          startClientX: event.clientX,
          startClientY: event.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        });
      }
    },
    [getNormalizedCoords, pan.x, pan.y, tool, viewZoom],
  );

  const handleOverlayPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (panDrag && panDrag.pointerId === event.pointerId) {
        setPan({
          x: panDrag.startPanX + (event.clientX - panDrag.startClientX),
          y: panDrag.startPanY + (event.clientY - panDrag.startClientY),
        });
        return;
      }

      if (draftDraw && draftDraw.pointerId === event.pointerId) {
        const pt = getNormalizedCoords(event.clientX, event.clientY);
        if (!pt) return;
        setDraftDraw((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
        return;
      }

      if (activeTransform && activeTransform.pointerId === event.pointerId) {
        const pt = getNormalizedCoords(event.clientX, event.clientY);
        if (!pt) return;

        const dxNorm = (event.clientX - activeTransform.startClientX) / pt.rectW;
        const dyNorm = (event.clientY - activeTransform.startClientY) / pt.rectH;
        const current = annotationsRef.current;

        if (activeTransform.kind === "redaction") {
          const nextRedactions = current.redactions.map((box) => {
            if (box.id !== activeTransform.id) return box;
            if (activeTransform.mode === "move") {
              return {
                ...box,
                x: clamp(activeTransform.originX + dxNorm, 0, Math.max(0, 1 - box.w)),
                y: clamp(activeTransform.originY + dyNorm, 0, Math.max(0, 1 - box.h)),
              };
            }
            const nextW = clamp(
              pt.x - activeTransform.originX,
              MIN_REDACTION_RESIZE_DIM,
              Math.max(MIN_REDACTION_RESIZE_DIM, 1 - activeTransform.originX),
            );
            const nextH = clamp(
              pt.y - activeTransform.originY,
              MIN_REDACTION_RESIZE_DIM,
              Math.max(MIN_REDACTION_RESIZE_DIM, 1 - activeTransform.originY),
            );
            return {
              ...box,
              w: nextW,
              h: nextH,
            };
          });

          if (!activeTransform.didMutate) {
            setActiveTransform((prev) => (prev ? { ...prev, didMutate: true } : null));
          }
          onChangeAnnotations({ ...current, redactions: nextRedactions });
          return;
        }

        // Signature move or aspect-locked resize
        const nextSignatures = current.signatures.map((sig) => {
          if (sig.id !== activeTransform.id) return sig;
          if (activeTransform.mode === "move") {
            return {
              ...sig,
              x: clamp(activeTransform.originX + dxNorm, 0, Math.max(0, 1 - sig.w)),
              y: clamp(activeTransform.originY + dyNorm, 0, Math.max(0, 1 - sig.h)),
            };
          }

          const aspect = activeTransform.aspectRatio ?? sig.aspectRatio;
          const dxPx = Math.max(1, (pt.x - activeTransform.originX) * pt.rectW);
          const dyPx = Math.max(1, (pt.y - activeTransform.originY) * pt.rectH);
          // Project cursor offset onto the aspect-locked diagonal for smooth resizing
          const projectedH = (dxPx * aspect + dyPx) / (aspect * aspect + 1);
          const projectedW = projectedH * aspect;

          const minWFromH = (MIN_SIGNATURE_H * aspect) / pageAspect;
          const maxWFromRight = 1 - activeTransform.originX;
          const maxWFromBottom = ((1 - activeTransform.originY) * aspect) / pageAspect;
          const minW = Math.max(MIN_SIGNATURE_W, minWFromH);
          const maxW = Math.max(minW, Math.min(maxWFromRight, maxWFromBottom));

          const nextW = clamp(projectedW / pt.rectW, minW, maxW);
          const nextH = (nextW * pageAspect) / aspect;

          return {
            ...sig,
            w: nextW,
            h: nextH,
          };
        });

        if (!activeTransform.didMutate) {
          setActiveTransform((prev) => (prev ? { ...prev, didMutate: true } : null));
        }
        onChangeAnnotations({ ...current, signatures: nextSignatures });
      }
    },
    [activeTransform, draftDraw, getNormalizedCoords, onChangeAnnotations, pageAspect, panDrag],
  );

  const handleOverlayPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (panDrag && panDrag.pointerId === event.pointerId) {
        setPanDrag(null);
      }

      if (draftDraw && draftDraw.pointerId === event.pointerId) {
        const x = Math.min(draftDraw.startX, draftDraw.curX);
        const y = Math.min(draftDraw.startY, draftDraw.curY);
        const w = Math.abs(draftDraw.curX - draftDraw.startX);
        const h = Math.abs(draftDraw.curY - draftDraw.startY);

        setDraftDraw(null);
        if (w >= MIN_REDACTION_DRAW_DIM && h >= MIN_REDACTION_DRAW_DIM) {
          const newBox: RedactionBox = {
            id: createId("red"),
            x,
            y,
            w,
            h,
            style: draftDraw.style,
          };
          const current = annotationsRef.current;
          commitAnnotations({
            ...current,
            redactions: [...current.redactions, newBox],
          });
          setSelected({ kind: "redaction", id: newBox.id });
        }
      }

      if (activeTransform && activeTransform.pointerId === event.pointerId) {
        if (activeTransform.didMutate) {
          const snapshot = activeTransform.preDragAnnotations;
          setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snapshot]);
        }
        setActiveTransform(null);
      }
    },
    [activeTransform, commitAnnotations, draftDraw, panDrag],
  );

  const startRedactionTransform = useCallback(
    (event: ReactPointerEvent<HTMLElement>, box: RedactionBox, mode: "move" | "resize") => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      overlayRef.current?.setPointerCapture(event.pointerId);
      setSelected({ kind: "redaction", id: box.id });
      setActiveTransform({
        pointerId: event.pointerId,
        kind: "redaction",
        mode,
        id: box.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originX: box.x,
        originY: box.y,
        originW: box.w,
        originH: box.h,
        preDragAnnotations: annotationsRef.current,
        didMutate: false,
      });
    },
    [],
  );

  const startSignatureTransform = useCallback(
    (event: ReactPointerEvent<HTMLElement>, sig: SignatureOverlay, mode: "move" | "resize") => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      overlayRef.current?.setPointerCapture(event.pointerId);
      setSelected({ kind: "signature", id: sig.id });
      setActiveTransform({
        pointerId: event.pointerId,
        kind: "signature",
        mode,
        id: sig.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originX: sig.x,
        originY: sig.y,
        originW: sig.w,
        originH: sig.h,
        aspectRatio: sig.aspectRatio,
        preDragAnnotations: annotationsRef.current,
        didMutate: false,
      });
    },
    [],
  );

  // Signature Drawing Pad Handlers
  const handlePadPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0) return;
      const pad = sigPadCanvasRef.current;
      if (!pad) return;
      event.preventDefault();
      pad.setPointerCapture(event.pointerId);
      padDrawingPointerIdRef.current = event.pointerId;
      setUploadError(null);

      const rect = pad.getBoundingClientRect();
      const nx = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const ny = clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      const baseWidth =
        event.pointerType === "pen" && event.pressure > 0 ? 1.8 + event.pressure * 2.0 : 2.6;

      padStrokesRef.current.push([{ x: nx, y: ny, w: baseWidth, t: performance.now() }]);
      setHasPadStrokes(true);
      renderStrokesToPadCanvas(pad, padStrokesRef.current, inkColor);
    },
    [inkColor],
  );

  const handlePadPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (padDrawingPointerIdRef.current !== event.pointerId) return;
      const pad = sigPadCanvasRef.current;
      if (!pad) return;

      const strokes = padStrokesRef.current;
      const activeStroke = strokes[strokes.length - 1];
      if (!activeStroke || activeStroke.length === 0) return;

      const rect = pad.getBoundingClientRect();
      const nx = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const ny = clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      const prev = activeStroke[activeStroke.length - 1];

      const dxPx = (nx - prev.x) * rect.width;
      const dyPx = (ny - prev.y) * rect.height;
      const distPx = Math.hypot(dxPx, dyPx);
      if (distPx < 1.1) return;

      const now = performance.now();
      const dt = Math.max(1, now - prev.t);
      const velocity = distPx / dt; // px/ms

      let targetWidth: number;
      if (event.pointerType === "pen" && event.pressure > 0) {
        targetWidth = clamp(1.3 + event.pressure * 2.4, 1.3, 3.8);
      } else {
        targetWidth = clamp(3.15 - velocity * 1.15, 1.45, 3.2);
      }
      const smoothWidth = prev.w * 0.62 + targetWidth * 0.38;

      activeStroke.push({ x: nx, y: ny, w: smoothWidth, t: now });
      renderStrokesToPadCanvas(pad, strokes, inkColor);
    },
    [inkColor],
  );

  const handlePadPointerEnd = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (padDrawingPointerIdRef.current !== event.pointerId) return;
    padDrawingPointerIdRef.current = null;
  }, []);

  const handleClearPad = useCallback(() => {
    padStrokesRef.current = [];
    setHasPadStrokes(false);
    setUploadError(null);
    const pad = sigPadCanvasRef.current;
    if (pad) {
      renderStrokesToPadCanvas(pad, [], inkColor);
    }
  }, [inkColor]);

  const placeExtractedSignature = useCallback(
    async (dataUrl: string) => {
      const dims = await loadImageDimensions(dataUrl);
      if (!dims) {
        setUploadError("Could not read signature image.");
        return;
      }

      const aspectRatio = clamp(dims.width / Math.max(1, dims.height), 0.2, 12);
      let w = DEFAULT_SIGNATURE_W;
      let h = (w * pageAspect) / aspectRatio;
      if (h > 0.32) {
        h = 0.32;
        w = clamp((h * aspectRatio) / pageAspect, MIN_SIGNATURE_W, 0.65);
      }

      const current = annotationsRef.current;
      const stagger = (current.signatures.length % 4) * 0.024;
      const x = clamp(0.92 - w - stagger, 0.04, Math.max(0.04, 1 - w - 0.02));
      const y = clamp(0.9 - h - stagger, 0.04, Math.max(0.04, 1 - h - 0.02));

      const overlay: SignatureOverlay = {
        id: createId("sig"),
        dataUrl,
        x,
        y,
        w,
        h,
        aspectRatio,
      };

      commitAnnotations({
        ...current,
        signatures: [...current.signatures, overlay],
      });
      setSelected({ kind: "signature", id: overlay.id });
    },
    [commitAnnotations, pageAspect],
  );

  const handlePlacePadSignature = useCallback(async () => {
    const pad = sigPadCanvasRef.current;
    if (!pad || !hasPadStrokes) return;
    setIsPlacingSignature(true);
    setUploadError(null);
    try {
      const cleanDataUrl = extractCleanSignatureDataUrl(pad, inkColor);
      await placeExtractedSignature(cleanDataUrl);
    } finally {
      setIsPlacingSignature(false);
    }
  }, [hasPadStrokes, inkColor, placeExtractedSignature]);

  const handleSignaturePhotoUpload = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      setIsPlacingSignature(true);
      setUploadError(null);
      const objectUrl = URL.createObjectURL(file);

      try {
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = objectUrl;
        });

        if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
          setUploadError("Unsupported or unreadable image file.");
          return;
        }

        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const offscreen = document.createElement("canvas");
        offscreen.width = Math.max(16, Math.round(img.naturalWidth * scale));
        offscreen.height = Math.max(16, Math.round(img.naturalHeight * scale));
        const ctx = offscreen.getContext("2d");
        if (!ctx) {
          setUploadError("Canvas context unavailable for signature extraction.");
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, offscreen.width, offscreen.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, offscreen.width, offscreen.height);

        if (!hasVisibleInkPixels(offscreen)) {
          setUploadError("No dark ink strokes detected in photo.");
          return;
        }

        const cleanDataUrl = extractCleanSignatureDataUrl(offscreen, inkColor);
        await placeExtractedSignature(cleanDataUrl);
      } finally {
        URL.revokeObjectURL(objectUrl);
        setIsPlacingSignature(false);
      }
    },
    [inkColor, placeExtractedSignature],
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

  const redactionCount = annotations.redactions.length;
  const signatureCount = annotations.signatures.length;
  const totalMarkupCount = redactionCount + signatureCount;
  const invHandleScale = clamp(1 / viewZoom, 0.55, 1.35);

  const hintText =
    tool === "blackout"
      ? "Drag over text to blackout"
      : tool === "blur"
        ? "Drag over text to blur"
        : "Draw or upload a signature, then drag to position";

  const draftPreviewRect = draftDraw
    ? {
        x: Math.min(draftDraw.startX, draftDraw.curX),
        y: Math.min(draftDraw.startY, draftDraw.curY),
        w: Math.abs(draftDraw.curX - draftDraw.startX),
        h: Math.abs(draftDraw.curY - draftDraw.startY),
        style: draftDraw.style,
      }
    : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Studio Matte Canvas Workbench */}
      <div
        ref={viewportRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerEnd}
        onPointerCancel={handleViewportPointerEnd}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget || e.target === overlayRef.current) {
            handleZoomReset();
          }
        }}
        className={cn(
          "relative flex h-[42dvh] min-h-[236px] max-h-[400px] shrink-0 items-center justify-center overflow-hidden bg-[#eaedf2] p-3 pb-14 select-none touch-none sm:p-5 sm:pb-16 lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1 lg:p-8 lg:pb-16 dark:bg-[#0e1015]",
          panDrag ? "cursor-grabbing" : viewZoom > 1 ? "cursor-grab" : "cursor-default",
        )}
      >
        {/* Top-left Light-Adaptive Contextual Hint Pill */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex max-w-[calc(100%-1.25rem)] items-center gap-2 lg:top-3.5 lg:left-3.5 lg:max-w-[calc(100%-1.75rem)]">
          <div className="inline-flex items-center gap-2 rounded-lg border border-black/[0.08] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#111318] shadow-xs backdrop-blur-md lg:py-1.5 lg:text-xs dark:border-white/[0.1] dark:bg-[#14171d]/90 dark:text-[#f4f5f7]">
            {tool === "blackout" ? (
              <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#5c6370] dark:text-[#9098a6]" />
            ) : tool === "blur" ? (
              <Grid2x2 className="h-3.5 w-3.5 shrink-0 text-[#5c6370] dark:text-[#9098a6]" />
            ) : (
              <PenTool className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10b981]" />
            )}
            <span className="truncate">{hintText}</span>
          </div>
        </div>

        {/* Zoomable Aspect-Locked Document Paper & Interactive Overlay */}
        <div
          className="relative flex items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${viewZoom})`,
            transformOrigin: "center center",
          }}
        >
          <div
            className="relative overflow-visible rounded-[2px] bg-white shadow-[0_12px_36px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.07] dark:shadow-[0_16px_48px_rgba(0,0,0,0.62)] dark:ring-white/[0.09]"
            style={
              stageSize
                ? { width: `${stageSize.width}px`, height: `${stageSize.height}px` }
                : {
                    aspectRatio: `${baseCanvas.width} / ${baseCanvas.height}`,
                    maxHeight: "calc(42dvh - 5.25rem)",
                  }
            }
          >
            <canvas
              ref={displayCanvasRef}
              className="pointer-events-none block h-full w-full rounded-[2px]"
            />

            {/* Identically Positioned Interactive Overlay Layer */}
            <div
              ref={overlayRef}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerEnd}
              onPointerCancel={handleOverlayPointerEnd}
              className={cn(
                "absolute inset-0 touch-none select-none",
                tool === "blackout" || tool === "blur"
                  ? "cursor-crosshair"
                  : panDrag
                    ? "cursor-grabbing"
                    : viewZoom > 1
                      ? "cursor-grab"
                      : "cursor-default",
              )}
            >
              {/* Existing Redaction Boxes */}
              {annotations.redactions.map((box) => {
                const isSelected =
                  validSelected?.kind === "redaction" && validSelected.id === box.id;
                const isBlur = box.style === "blur";

                return (
                  <div
                    key={box.id}
                    role="button"
                    tabIndex={0}
                    aria-label={isBlur ? "Blur redaction box" : "Blackout redaction box"}
                    onPointerDown={(e) => startRedactionTransform(e, box, "move")}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Delete" || e.key === "Backspace") {
                        e.preventDefault();
                        removeRedaction(box.id);
                      }
                    }}
                    style={{
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      width: `${box.w * 100}%`,
                      height: `${box.h * 100}%`,
                    }}
                    className={cn(
                      "group absolute cursor-move transition-[box-shadow,border-color]",
                      isBlur
                        ? "border border-dotted border-black/30 bg-white/35 backdrop-blur-md hover:border-black/55 dark:border-white/40 dark:bg-black/35 dark:hover:border-white/70"
                        : "bg-[#0b0d10]",
                      isSelected &&
                        "z-20 ring-2 ring-[#3b82f6] ring-offset-1 ring-offset-transparent",
                    )}
                  >
                    {/* Delete button */}
                    <button
                      type="button"
                      aria-label="Remove redaction"
                      title="Remove (Delete)"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeRedaction(box.id);
                      }}
                      style={{
                        transform: `translate(50%, -50%) scale(${invHandleScale})`,
                      }}
                      className={cn(
                        "absolute top-0 right-0 z-30 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#111318] text-white shadow-sm transition-opacity hover:bg-[#dc2626]",
                        isSelected
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                      )}
                    >
                      <X className="h-3 w-3 stroke-[2.5]" />
                    </button>

                    {/* Bottom-right Resize Handle */}
                    <div
                      role="presentation"
                      title="Drag to resize"
                      onPointerDown={(e) => startRedactionTransform(e, box, "resize")}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        transform: `translate(50%, 50%) scale(${invHandleScale})`,
                      }}
                      className={cn(
                        "absolute right-0 bottom-0 z-30 h-3.5 w-3.5 cursor-nwse-resize rounded-[3px] border-[1.5px] border-[#3b82f6] bg-white shadow-xs transition-opacity",
                        isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                    />
                  </div>
                );
              })}

              {/* Live Drawing Preview Box */}
              {draftPreviewRect ? (
                <div
                  style={{
                    left: `${draftPreviewRect.x * 100}%`,
                    top: `${draftPreviewRect.y * 100}%`,
                    width: `${draftPreviewRect.w * 100}%`,
                    height: `${draftPreviewRect.h * 100}%`,
                  }}
                  className={cn(
                    "pointer-events-none absolute z-30",
                    draftPreviewRect.style === "blackout"
                      ? "bg-[#0b0d10]/90 ring-1 ring-[#3b82f6]"
                      : "border border-dashed border-[#3b82f6] bg-white/35 backdrop-blur-md dark:bg-black/35",
                  )}
                />
              ) : null}

              {/* Existing Signature Overlays */}
              {annotations.signatures.map((sig) => {
                const isSelected =
                  validSelected?.kind === "signature" && validSelected.id === sig.id;

                return (
                  <div
                    key={sig.id}
                    role="button"
                    tabIndex={0}
                    aria-label="Placed signature"
                    onPointerDown={(e) => startSignatureTransform(e, sig, "move")}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Delete" || e.key === "Backspace") {
                        e.preventDefault();
                        removeSignature(sig.id);
                      }
                    }}
                    style={{
                      left: `${sig.x * 100}%`,
                      top: `${sig.y * 100}%`,
                      width: `${sig.w * 100}%`,
                      height: `${sig.h * 100}%`,
                    }}
                    className={cn(
                      "group absolute cursor-move rounded-[2px] transition-colors",
                      isSelected
                        ? "z-20 border-[1.5px] border-dashed border-[#10b981] bg-[#10b981]/[0.04]"
                        : "border border-dashed border-transparent hover:border-[#10b981]/60",
                    )}
                  >
                    <img
                      src={sig.dataUrl}
                      alt="Ink signature"
                      draggable={false}
                      className="pointer-events-none h-full w-full select-none object-fill"
                    />

                    {/* Delete button */}
                    <button
                      type="button"
                      aria-label="Remove signature"
                      title="Remove (Delete)"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSignature(sig.id);
                      }}
                      style={{
                        transform: `translate(50%, -50%) scale(${invHandleScale})`,
                      }}
                      className={cn(
                        "absolute top-0 right-0 z-30 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#111318] text-white shadow-sm transition-opacity hover:bg-[#dc2626]",
                        isSelected
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                      )}
                    >
                      <X className="h-3 w-3 stroke-[2.5]" />
                    </button>

                    {/* Aspect-Locked Bottom-right Resize Handle */}
                    <div
                      role="presentation"
                      title="Drag to resize signature"
                      onPointerDown={(e) => startSignatureTransform(e, sig, "resize")}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        transform: `translate(50%, 50%) scale(${invHandleScale})`,
                      }}
                      className={cn(
                        "absolute right-0 bottom-0 z-30 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-[1.5px] border-[#10b981] bg-white shadow-xs transition-opacity",
                        isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Floating Light-Adaptive Zoom & Markup Counter Toolbar */}
        <div
          data-canvas-toolbar="true"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="absolute bottom-2.5 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 rounded-xl border border-black/[0.08] bg-white/92 px-1.5 py-1 text-[#111318] shadow-lg backdrop-blur-md lg:bottom-3.5 dark:border-white/[0.1] dark:bg-[#14171d]/92 dark:text-white/85"
        >
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={viewZoom <= MIN_ZOOM}
            title="Zoom Out"
            aria-label="Zoom out"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.06] disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomReset}
            title="Reset Zoom"
            className="inline-flex h-8 min-w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-1 font-mono text-[10.5px] font-medium tabular-nums transition-colors hover:bg-black/[0.06] sm:min-w-[46px] sm:px-1.5 sm:text-[11px] dark:hover:bg-white/10 dark:hover:text-white"
          >
            {Math.round(viewZoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={viewZoom >= MAX_ZOOM}
            title="Zoom In"
            aria-label="Zoom in"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.06] disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          {totalMarkupCount > 0 ? (
            <>
              <span
                className="mx-0.5 h-4 w-px shrink-0 bg-black/10 dark:bg-white/12"
                aria-hidden="true"
              />
              <div className="flex items-center gap-1.5 truncate px-1.5 font-mono text-[10.5px] whitespace-nowrap text-[#5c6370] tabular-nums sm:px-2 sm:text-[11px] dark:text-[#9aa3b2]">
                <span>
                  {redactionCount} {redactionCount === 1 ? "redaction" : "redactions"}
                </span>
                <span className="text-black/25 dark:text-white/25" aria-hidden="true">
                  ·
                </span>
                <span>
                  {signatureCount} {signatureCount === 1 ? "sign" : "signs"}
                </span>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Right Action Rail / Mobile Bottom Control Sheet */}
      <aside className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-[#e4e7ec] bg-white lg:h-full lg:w-[312px] lg:flex-none lg:border-t-0 lg:border-l dark:border-white/[0.09] dark:bg-[#12151a]">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3.5 sm:p-4">
          {/* Tool Mode Switcher */}
          <section aria-label="Annotation tools" className="space-y-2.5">
            <h2 className="text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
              Redact &amp; Sign
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {TOOL_ITEMS.map((item) => {
                const isActive = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTool(item.id);
                      if (item.id === "sign") {
                        setSignaturePanelOpen(true);
                      }
                    }}
                    aria-pressed={isActive}
                    className={cn(
                      "flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-colors",
                      isActive
                        ? "border-[#111318] bg-[#111318] text-white dark:border-[#f4f5f7] dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                        : "border-[#e4e7ec] bg-[#f7f8fa] text-[#111318] hover:border-[#cbd1dc] hover:bg-[#f1f3f6] dark:border-white/[0.09] dark:bg-[#181c23] dark:text-[#f4f5f7] dark:hover:border-white/[0.18] dark:hover:bg-[#1e232c]",
                    )}
                  >
                    {item.id === "blackout" ? (
                      <EyeOff className="h-4 w-4" />
                    ) : item.id === "blur" ? (
                      <Grid2x2 className="h-4 w-4" />
                    ) : (
                      <PenTool className="h-4 w-4" />
                    )}
                    <span className="text-xs font-medium leading-none">{item.label}</span>
                    <span
                      className={cn(
                        "text-[10px] leading-none",
                        isActive
                          ? "text-white/70 dark:text-[#0b0d10]/65"
                          : "text-[#5c6370] dark:text-[#9098a6]",
                      )}
                    >
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {tool === "blur" ? (
              <p className="text-[11px] leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                Masked regions are irreversibly downsampled and blurred in exported pixels.
              </p>
            ) : tool === "blackout" ? (
              <p className="text-[11px] leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                Drag on the page to cover sensitive text with solid opaque ink.
              </p>
            ) : null}
          </section>

          {/* Signature Creator Card */}
          <section
            aria-label="Ink signature creator"
            className="rounded-xl border border-[#e4e7ec] bg-[#f7f8fa] dark:border-white/[0.09] dark:bg-[#161920]"
          >
            <button
              type="button"
              onClick={() => setSignaturePanelOpen((prev) => !prev)}
              aria-expanded={isSignatureExpanded}
              disabled={tool === "sign"}
              className={cn(
                "flex w-full items-center justify-between px-3 py-2.5 text-left",
                tool === "sign" ? "cursor-default" : "cursor-pointer",
              )}
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-[#111318] dark:text-[#f4f5f7]">
                <PenTool className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                Ink Signature
              </span>
              {tool !== "sign" ? (
                isSignatureExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                )
              ) : null}
            </button>

            {isSignatureExpanded ? (
              <div className="space-y-3 border-t border-[#e4e7ec] p-3 dark:border-white/[0.08]">
                {/* High-DPI White Drawing Pad */}
                <div className="relative overflow-hidden rounded-xl border border-[#d9dde4] bg-white dark:border-white/[0.14]">
                  {/* Baseline guide */}
                  <div
                    className="pointer-events-none absolute right-4 bottom-6 left-4 border-b border-dashed border-black/12"
                    aria-hidden="true"
                  />
                  {!hasPadStrokes ? (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#9aa3b2] select-none">
                      Sign here
                    </div>
                  ) : null}
                  <canvas
                    ref={sigPadCanvasRef}
                    onPointerDown={handlePadPointerDown}
                    onPointerMove={handlePadPointerMove}
                    onPointerUp={handlePadPointerEnd}
                    onPointerCancel={handlePadPointerEnd}
                    className="relative z-10 block h-32 w-full cursor-crosshair touch-none"
                  />
                </div>

                {/* Ink Color Selector */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#5c6370] dark:text-[#9098a6]">
                    Ink
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInkColor("black")}
                      aria-pressed={inkColor === "black"}
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors",
                        inkColor === "black"
                          ? "border-[#111318] bg-white text-[#111318] shadow-2xs dark:border-white/50 dark:bg-[#232833] dark:text-[#f4f5f7]"
                          : "border-[#e4e7ec] bg-transparent text-[#5c6370] hover:text-[#111318] dark:border-white/[0.08] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-[#0b0d10] ring-1 ring-black/15 dark:ring-white/25"
                        aria-hidden="true"
                      />
                      Black Ink
                    </button>
                    <button
                      type="button"
                      onClick={() => setInkColor("blue")}
                      aria-pressed={inkColor === "blue"}
                      className={cn(
                        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors",
                        inkColor === "blue"
                          ? "border-[#1d4ed8] bg-white text-[#111318] shadow-2xs dark:border-[#3b82f6] dark:bg-[#232833] dark:text-[#f4f5f7]"
                          : "border-[#e4e7ec] bg-transparent text-[#5c6370] hover:text-[#111318] dark:border-white/[0.08] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1d4ed8]" aria-hidden="true" />
                      Blue Pen
                    </button>
                  </div>
                </div>

                {/* Pad Actions: Clear + Place on Page */}
                <div className="grid grid-cols-[auto_1fr] gap-2">
                  <button
                    type="button"
                    onClick={handleClearPad}
                    disabled={!hasPadStrokes}
                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-2.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#f1f3f6] disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.09] dark:bg-[#1e232c] dark:text-[#f4f5f7] dark:hover:bg-[#252b36]"
                  >
                    <Eraser className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePlacePadSignature()}
                    disabled={!hasPadStrokes || isPlacingSignature}
                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3b82f6] px-3 text-xs font-medium text-white transition-colors hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isPlacingSignature ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    <span>Place on Page</span>
                  </button>
                </div>

                {/* Upload Signature Photo */}
                <div>
                  <input
                    ref={sigUploadInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleSignaturePhotoUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => sigUploadInputRef.current?.click()}
                    disabled={isPlacingSignature}
                    className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#cfd5df] bg-white/70 px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#9aa3b2] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.14] dark:bg-[#1b2028] dark:text-[#f4f5f7] dark:hover:border-white/[0.26] dark:hover:bg-[#222833]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#5c6370] dark:text-[#9098a6]" />
                    <span>Upload Signature Photo</span>
                  </button>
                  {uploadError ? (
                    <p className="mt-1.5 text-[11px] text-[#dc2626] dark:text-[#f87171]">
                      {uploadError}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          {/* Applied Markup Summary */}
          {totalMarkupCount > 0 ? (
            <section
              aria-label="Applied markup"
              className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-xl border border-[#e4e7ec] bg-[#f7f8fa] px-3 py-2 dark:border-white/[0.09] dark:bg-[#161920]"
            >
              <div className="font-mono text-[11px] text-[#5c6370] tabular-nums dark:text-[#9aa3b2]">
                {redactionCount} {redactionCount === 1 ? "redaction" : "redactions"} ·{" "}
                {signatureCount} {signatureCount === 1 ? "sign" : "signs"}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndoLast}
                  title="Undo Last (Ctrl+Z)"
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#111318] transition-colors hover:bg-black/[0.06] dark:text-[#f4f5f7] dark:hover:bg-white/10"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>Undo Last</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  title="Clear all redactions and signatures"
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#b91c1c] transition-colors hover:bg-red-500/10 dark:text-[#f87171]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear All</span>
                </button>
              </div>
            </section>
          ) : null}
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
          primaryActionLabel={primaryActionLabel}
          primaryActionKind={primaryActionKind}
        />
      </aside>
    </div>
  );
}
