import {
  configureRectifyAssets as setAssetBaseUrl,
  DEFAULT_RECTIFY_ASSETS_URL,
  getRectifyAssetsBaseUrl,
} from "./asset-config.js";
import {
  computeQuadAreaRatio,
  computeQuadRectangularity,
  DEFAULT_INSET_QUAD,
  detectForegroundSheetQuad,
  detectLocalBestQuad,
  evaluateQuadQuality,
  FULL_FRAME_QUAD,
  inspectQuadGeometry,
  orderQuadClockwise,
  snapQuadEdgesToGradient,
  type CornerDetectionResult,
} from "./perspective.js";
import type { CornerQuad, Point } from "./types.js";

export { DEFAULT_RECTIFY_ASSETS_URL, getRectifyAssetsBaseUrl };

const ML_INFERENCE_TIMEOUT_MS = 8500;
const ML_CIRCUIT_BREAKER_THRESHOLD = 2;

export type HybridDetectionMethod = "hybrid" | "ml" | "foreground" | "classical" | "fallback";

export type HybridSubPath =
  | "onnx-fast"
  | "onnx-verified"
  | "onnx+repair"
  | "onnx+snap"
  | "onnx+repair+snap"
  | "classical-rescue"
  | "classical-override"
  | "full-frame"
  | "full-frame-guard"
  | "classical-fallback";

export interface HybridDetectionResult {
  quad: CornerQuad;
  confidence: number;
  detected: boolean;
  method: HybridDetectionMethod;
  subPath: HybridSubPath;
  repaired: boolean;
  qualityScore: number;
  elapsedMs: number;
}

export interface NeuralCornerCandidate {
  /** Normalized [0..1] 4 corners (any order — will be ordered clockwise). */
  corners: [Point, Point, Point, Point];
  /** Sigmoid document-presence probability in [0..1]. */
  probability: number;
}

type WasmPathsOption = string | { mjs?: string; wasm?: string };

interface ScanicMlModule {
  detectDocumentMl: (
    image: HTMLCanvasElement,
    options?: {
      assetBaseUrl?: string;
      modelUrl?: string;
      wasmPaths?: WasmPathsOption;
      minScore?: number;
      modelFetchTimeoutMs?: number;
      numThreads?: number;
    },
  ) => Promise<{
    success: boolean;
    corners: {
      topLeft: Point;
      topRight: Point;
      bottomRight: Point;
      bottomLeft: Point;
    } | null;
    confidence: number | null;
    score?: number | null;
  }>;
  initializeMl?: (options?: {
    assetBaseUrl?: string;
    wasmPaths?: WasmPathsOption;
    modelFetchTimeoutMs?: number;
    numThreads?: number;
  }) => Promise<void>;
}

// Session-scoped module cache & circuit breaker so a broken WASM environment never stalls repeated scans
let cachedMlModulePromise: Promise<ScanicMlModule> | null = null;
let cachedWasmPathsPromise: Promise<WasmPathsOption> | null = null;
let cachedWasmPathsBaseUrl: string | null = null;
let consecutiveMlFailures = 0;

/**
 * Configures the base URL for Rectify's ONNX Runtime WASM & DocCornerNet model assets.
 * Defaults to `"https://iamabdullah.dev/scanic-ml/"`.
 *
 * Pass a self-hosted path (e.g. `"/scanic-ml/"`) after copying files from
 * `@iamabdullah/rectify-sdk/assets/*` into your public/static directory.
 */
export function configureRectifyAssets(baseUrl: string): void {
  const previous = getRectifyAssetsBaseUrl();
  setAssetBaseUrl(baseUrl);
  if (getRectifyAssetsBaseUrl() !== previous) {
    cachedWasmPathsPromise = null;
    cachedWasmPathsBaseUrl = null;
    consecutiveMlFailures = 0;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function isFinitePoint(p: Point | undefined | null): p is Point {
  return Boolean(p && Number.isFinite(p.x) && Number.isFinite(p.y));
}

async function resolveSelfHostedWasmPaths(): Promise<WasmPathsOption> {
  const baseUrl = getRectifyAssetsBaseUrl();
  if (typeof window === "undefined") return baseUrl;
  if (!cachedWasmPathsPromise || cachedWasmPathsBaseUrl !== baseUrl) {
    cachedWasmPathsBaseUrl = baseUrl;
    cachedWasmPathsPromise = (async () => {
      const mjsUrl = new URL(`${baseUrl}ort-wasm-simd-threaded.mjs`, window.location.origin).href;
      const mjsRes = await fetch(mjsUrl);
      if (!mjsRes.ok) {
        throw new Error(`Failed to fetch ONNX runtime loader (HTTP ${mjsRes.status})`);
      }
      const mjsSource = await mjsRes.text();
      const mjsBlobUrl = URL.createObjectURL(new Blob([mjsSource], { type: "text/javascript" }));
      const wasmUrl = new URL(`${baseUrl}ort-wasm-simd-threaded.wasm`, window.location.origin).href;
      return { mjs: mjsBlobUrl, wasm: wasmUrl };
    })().catch((err) => {
      cachedWasmPathsPromise = null;
      cachedWasmPathsBaseUrl = null;
      throw err;
    });
  }
  return cachedWasmPathsPromise;
}

async function loadSelfHostedMlModule(): Promise<ScanicMlModule> {
  if (!cachedMlModulePromise) {
    cachedMlModulePromise = (
      import("./vendor/scanic-mlDetector.js") as Promise<ScanicMlModule>
    ).catch((err) => {
      cachedMlModulePromise = null;
      throw err;
    });
  }
  return cachedMlModulePromise;
}

/**
 * Non-blocking warm-up for the ONNX WASM & DocCornerNet model (~3.3 MB, cached immutably).
 * Safe to call on modal/step mount; swallows all errors silently.
 */
export function preloadHybridMlModel(): void {
  if (typeof window === "undefined") return;
  if (consecutiveMlFailures >= ML_CIRCUIT_BREAKER_THRESHOLD) return;
  const assetBaseUrl = getRectifyAssetsBaseUrl();
  Promise.all([loadSelfHostedMlModule(), resolveSelfHostedWasmPaths()])
    .then(([mod, wasmPaths]) =>
      mod.initializeMl?.({
        assetBaseUrl,
        wasmPaths,
        modelFetchTimeoutMs: 10000,
        numThreads: 1,
      }),
    )
    .catch(() => {
      // Non-fatal: detection falls back cleanly to classical foreground detector
    });
}

function sampleCornerInwardLuma(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  pt: Point,
  centroid: Point,
): number {
  // Step 6% inward from the corner toward the quad centroid so we sample sheet material, not the 1px border
  const sx = Math.round((pt.x + (centroid.x - pt.x) * 0.06) * (w - 1));
  const sy = Math.round((pt.y + (centroid.y - pt.y) * 0.06) * (h - 1));
  let sum = 0;
  let count = 0;
  for (let dy = -2; dy <= 2; dy++) {
    const py = sy + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const px = sx + dx;
      if (px < 0 || px >= w) continue;
      const idx = (py * w + px) * 4;
      sum += 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      count++;
    }
  }
  return count > 0 ? sum / count : 128;
}

/**
 * Repairs a single clearly-skewed outlier corner from a neural prediction using parallelogram
 * completion when the camera is mostly head-on (opposite corner angle 83.5°–96.5°), while NEVER
 * distorting a genuine symmetric perspective trapezoid or pushing a corner off paper onto a dark desk.
 *
 * Visually proven on white-on-white receipts, thick-banner challans, and partially occluded corners.
 */
export function repairNeuralOutlierCorner(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  quad: CornerQuad,
): { quad: CornerQuad; repaired: boolean } {
  const origPts = [quad.topLeft, quad.topRight, quad.bottomRight, quad.bottomLeft];
  const origRect = computeQuadRectangularity(quad);
  if (origRect >= 0.91) return { quad, repaired: false };

  const pxPts = origPts.map((p) => ({ x: p.x * w, y: p.y * h }));
  const angles = pxPts.map((c, i) => {
    const prev = pxPts[(i + 3) % 4];
    const next = pxPts[(i + 1) % 4];
    const v1x = prev.x - c.x;
    const v1y = prev.y - c.y;
    const v2x = next.x - c.x;
    const v2y = next.y - c.y;
    const denom = (Math.hypot(v1x, v1y) || 1) * (Math.hypot(v2x, v2y) || 1);
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / denom));
    return (Math.acos(cos) * 180) / Math.PI;
  });

  const origArea = computeQuadAreaRatio(quad);
  const origQ = evaluateQuadQuality(rgba, w, h, quad);
  const origCentroid: Point = {
    x: (origPts[0].x + origPts[1].x + origPts[2].x + origPts[3].x) / 4,
    y: (origPts[0].y + origPts[1].y + origPts[2].y + origPts[3].y) / 4,
  };
  const cornerLumas = origPts.map((p) => sampleCornerInwardLuma(rgba, w, h, p, origCentroid));
  let bestQuad = quad;
  let bestGain = 0;

  for (let i = 0; i < 4; i++) {
    const opp = (i + 2) % 4;
    const prev = (i + 3) % 4;
    const next = (i + 1) % 4;

    // Opposite corner must be genuinely ~90° (head-on shot; preserves real perspective trapezoids)
    if (Math.abs(angles[opp] - 90) > 6.5) continue;
    // The candidate outlier corner ITSELF must exhibit sharp angular skew (not mild perspective tilt)
    if (Math.abs(angles[i] - 90) < 14) continue;

    const predX = origPts[prev].x + origPts[next].x - origPts[opp].x;
    const predY = origPts[prev].y + origPts[next].y - origPts[opp].y;
    if (predX < -0.04 || predX > 1.04 || predY < -0.04 || predY > 1.04) continue;

    const shift = Math.hypot(predX - origPts[i].x, predY - origPts[i].y);
    if (shift < 0.055 || shift > 0.42) continue;

    const predPt: Point = { x: clamp01(predX), y: clamp01(predY) };

    // Desk-spill guard: never push a bright paper corner out onto a dark desk/background
    const otherMinLuma = Math.min(cornerLumas[prev], cornerLumas[opp], cornerLumas[next]);
    const predLuma = sampleCornerInwardLuma(rgba, w, h, predPt, origCentroid);
    if (otherMinLuma >= 115 && predLuma < otherMinLuma - 40) continue;

    const candPts = [...origPts];
    candPts[i] = predPt;
    const cand = orderQuadClockwise(candPts);

    // Must expand outward (recovering a corner pulled inward onto a dark header bar or text block)
    const candArea = computeQuadAreaRatio(cand);
    if (candArea <= origArea * 1.03) continue;

    const candRect = computeQuadRectangularity(cand);
    if (candRect < origRect + 0.07) continue;

    const candQ = evaluateQuadQuality(rgba, w, h, cand);
    // If original edges are already well-aligned, require strict photometric improvement
    const meetsQualityGate = origQ >= 70 ? candQ >= origQ + 10 : candQ >= origQ - 6;
    if (meetsQualityGate) {
      const gain = (candRect - origRect) * 100 + (candQ - origQ) * 0.5;
      if (gain > bestGain) {
        bestGain = gain;
        bestQuad = cand;
      }
    }
  }

  return { quad: bestQuad, repaired: bestQuad !== quad };
}

/**
 * Pure, deterministic Hybrid Fusion core (identical in Browser and Node tests):
 *
 *   1. Validates neural geometry (strictly convex, area 4%–99%, angles 36°–146°, rect ≥ 0.45, prob ≥ 0.30).
 *   2. Applies 1-corner parallelogram skew repair if head-on outlier is detected.
 *   3. Applies micro-precision 2-pass RANSAC edge snap ONLY when photometric quality rises ≥ +6 with drift ≤ 4.5%.
 *   4. FAST PATH (~65–70% of scans): If high-confidence ONNX quad already passes strong photometric verification
 *      (prob ≥ 0.85, Q ≥ 122, rect ≥ 0.62), returns immediately WITHOUT running classical segmentation!
 *   5. VERIFICATION & RESCUE PATH: Runs `detectForegroundSheetQuad` only when needed:
 *      - Invalid/low-prob neural quad -> adopts classical rescue if Q ≥ 45, else safe full-frame fallback.
 *      - Valid neural quad -> classical overrides ONLY with overwhelming photometric proof (fgQ ≥ 125 && fgQ ≥ onnxQ + 35)
 *        AND never shrinks a clean high-confidence full-page neural quad down to a smaller interior sub-box!
 *      - Already-cropped / interior-table guard -> rejects weak interior neural box (onnxQ < 20 && prob < 0.88)
 *        when classical finds no sheet.
 */
export function fuseNeuralAndClassicalQuad(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  mlCandidate: NeuralCornerCandidate | null,
  options?: { forceMlOnly?: boolean },
): HybridDetectionResult {
  const t0 = performance.now();
  const forceMlOnly = Boolean(options?.forceMlOnly);

  let onnxQuad: CornerQuad | null = null;
  let repaired = false;
  let snapped = false;
  const prob = mlCandidate?.probability ?? 0;

  if (mlCandidate && mlCandidate.corners.length === 4 && mlCandidate.corners.every(isFinitePoint)) {
    const clamped = mlCandidate.corners.map((p) => ({
      x: clamp01(p.x),
      y: clamp01(p.y),
    }));
    const ordered = orderQuadClockwise(clamped);
    const geom = inspectQuadGeometry(ordered, w, h);
    const area = computeQuadAreaRatio(ordered);
    const rect = computeQuadRectangularity(ordered);

    const minProb = forceMlOnly ? 0.2 : 0.3;
    const isGeometricallyValid =
      prob >= minProb &&
      geom.convex &&
      area >= 0.04 &&
      area <= 0.99 &&
      geom.minAngle >= 36 &&
      geom.maxAngle <= 146 &&
      rect >= 0.45;

    if (isGeometricallyValid) {
      onnxQuad = ordered;

      // Step A: 1-corner skew repair
      const rep = repairNeuralOutlierCorner(rgba, w, h, onnxQuad);
      if (rep.repaired) {
        onnxQuad = rep.quad;
        repaired = true;
      }

      // Step B: Micro-precision RANSAC edge snap (strict quality & drift guards)
      const qBefore = evaluateQuadQuality(rgba, w, h, onnxQuad);
      const tightRadius = Math.max(10, Math.round(Math.min(w, h) * 0.025));
      const snapCand = snapQuadEdgesToGradient(rgba, w, h, onnxQuad, tightRadius);
      const qAfter = evaluateQuadQuality(rgba, w, h, snapCand);
      const origC = [
        onnxQuad.topLeft,
        onnxQuad.topRight,
        onnxQuad.bottomRight,
        onnxQuad.bottomLeft,
      ];
      const snapC = [
        snapCand.topLeft,
        snapCand.topRight,
        snapCand.bottomRight,
        snapCand.bottomLeft,
      ];
      const maxShift = Math.max(
        ...origC.map((o, i) => Math.hypot(o.x - snapC[i].x, o.y - snapC[i].y)),
      );
      if (qAfter >= qBefore + 6 && maxShift <= 0.045) {
        onnxQuad = snapCand;
        snapped = true;
      }
    }
  }

  const onnxQ = onnxQuad ? evaluateQuadQuality(rgba, w, h, onnxQuad) : 0;
  const onnxRect = onnxQuad ? computeQuadRectangularity(onnxQuad) : 0;

  const onnxSubPath: HybridSubPath =
    repaired && snapped
      ? "onnx+repair+snap"
      : repaired
        ? "onnx+repair"
        : snapped
          ? "onnx+snap"
          : "onnx-fast";

  // Forced ML mode (user explicitly clicked "ডিপ স্ক্যান (AI)")
  if (forceMlOnly && onnxQuad) {
    return {
      quad: onnxQuad,
      confidence: prob,
      detected: true,
      method: "ml",
      subPath: onnxSubPath,
      repaired,
      qualityScore: onnxQ,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  // FAST PATH (~65-70% of real scans): skip expensive classical segmentation completely!
  if (onnxQuad && prob >= 0.85 && onnxQ >= 122 && onnxRect >= 0.62) {
    return {
      quad: onnxQuad,
      confidence: prob,
      detected: true,
      method: "hybrid",
      subPath: onnxSubPath,
      repaired,
      qualityScore: onnxQ,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  // VERIFICATION & RESCUE PATH: run proven classical foreground sheet detector
  const fgQuad = detectForegroundSheetQuad(rgba, w, h);
  const fgQ = fgQuad ? evaluateQuadQuality(rgba, w, h, fgQuad) : 0;

  if (!onnxQuad) {
    if (fgQuad && fgQ >= 45) {
      return {
        quad: fgQuad,
        confidence: 0.85,
        detected: true,
        method: "foreground",
        subPath: "classical-rescue",
        repaired: false,
        qualityScore: fgQ,
        elapsedMs: Math.round(performance.now() - t0),
      };
    }
    return {
      quad: { ...FULL_FRAME_QUAD },
      confidence: 0,
      detected: false,
      method: "fallback",
      subPath: "full-frame",
      repaired: false,
      qualityScore: 0,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  // Classical overrides ONNX ONLY with overwhelming photometric proof AND without shrinking a clean full-page ONNX quad
  const onnxArea = computeQuadAreaRatio(onnxQuad);
  const fgArea = fgQuad ? computeQuadAreaRatio(fgQuad) : 0;
  const isShrinkSubBox = prob >= 0.9 && onnxRect >= 0.82 && fgArea < onnxArea * 0.82;

  if (fgQuad && !isShrinkSubBox && fgQ >= 125 && fgQ >= onnxQ + 35) {
    return {
      quad: fgQuad,
      confidence: 0.88,
      detected: true,
      method: "foreground",
      subPath: "classical-override",
      repaired: false,
      qualityScore: fgQ,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  // Guard against false interior-table crops on already-cropped full-frame scans
  if (!fgQuad && onnxQ < 20 && prob < 0.88) {
    return {
      quad: { ...FULL_FRAME_QUAD },
      confidence: 0,
      detected: false,
      method: "fallback",
      subPath: "full-frame-guard",
      repaired: false,
      qualityScore: 0,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  return {
    quad: onnxQuad,
    confidence: prob,
    detected: true,
    method: "hybrid",
    subPath: repaired || snapped ? onnxSubPath : "onnx-verified",
    repaired,
    qualityScore: onnxQ,
    elapsedMs: Math.round(performance.now() - t0),
  };
}

async function runSelfHostedMlWithTimeout(
  canvas: HTMLCanvasElement,
): Promise<NeuralCornerCandidate | null> {
  if (consecutiveMlFailures >= ML_CIRCUIT_BREAKER_THRESHOLD) {
    return null;
  }

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  try {
    const [mlModule, wasmPaths] = await Promise.all([
      loadSelfHostedMlModule(),
      resolveSelfHostedWasmPaths(),
    ]);

    const detectPromise = mlModule.detectDocumentMl(canvas, {
      assetBaseUrl: getRectifyAssetsBaseUrl(),
      wasmPaths,
      minScore: 0.2,
      modelFetchTimeoutMs: 7500,
      numThreads: 1,
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error("Hybrid ML inference timed out")),
        ML_INFERENCE_TIMEOUT_MS,
      );
    });

    const res = await Promise.race([detectPromise, timeoutPromise]);
    consecutiveMlFailures = 0;

    if (!res.corners) return null;
    const { topLeft, topRight, bottomRight, bottomLeft } = res.corners;
    const w = Math.max(1, canvas.width);
    const h = Math.max(1, canvas.height);

    return {
      corners: [
        { x: topLeft.x / w, y: topLeft.y / h },
        { x: topRight.x / w, y: topRight.y / h },
        { x: bottomRight.x / w, y: bottomRight.y / h },
        { x: bottomLeft.x / w, y: bottomLeft.y / h },
      ],
      probability: res.score ?? res.confidence ?? 0,
    };
  } catch (err) {
    consecutiveMlFailures++;
    console.warn("[Hybrid Scanner ML Fallback]:", err);
    return null;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

function toHybridFromLegacy(res: CornerDetectionResult, elapsedMs: number): HybridDetectionResult {
  return {
    quad: res.detected ? res.quad : { ...DEFAULT_INSET_QUAD },
    confidence: res.confidence,
    detected: res.detected,
    method: res.detector,
    subPath: "classical-fallback",
    repaired: Boolean(res.repairedCorner),
    qualityScore: res.qualityScore,
    elapsedMs,
  };
}

/**
 * Primary browser entry point for the Hybrid Document Scanner:
 *   - Runs self-hosted `DocCornerNet` ONNX WASM (~20–50ms, zero external CDN calls)
 *   - Fuses with 1-corner skew repair, RANSAC edge snap, and classical foreground guard
 *   - Guarantees a non-throwing result with automatic fallback if WASM fails or times out
 */
export async function detectHybridDocumentQuad(
  canvas: HTMLCanvasElement,
  options?: { forceMlOnly?: boolean },
): Promise<HybridDetectionResult> {
  const t0 = performance.now();

  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || canvas.width < 16 || canvas.height < 16) {
      return {
        quad: { ...FULL_FRAME_QUAD },
        confidence: 0,
        detected: false,
        method: "fallback",
        subPath: "full-frame",
        repaired: false,
        qualityScore: 0,
        elapsedMs: Math.round(performance.now() - t0),
      };
    }

    const mlCandidate = await runSelfHostedMlWithTimeout(canvas);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // If ML failed completely (e.g. WASM unsupported) and not forced ML, fall back to full local best (foreground + scanic classical)
    if (!mlCandidate && !options?.forceMlOnly) {
      const fallback = await detectLocalBestQuad(canvas);
      return toHybridFromLegacy(fallback, Math.round(performance.now() - t0));
    }

    const fused = fuseNeuralAndClassicalQuad(
      imgData.data,
      canvas.width,
      canvas.height,
      mlCandidate,
      options,
    );
    return {
      ...fused,
      elapsedMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    console.warn("[Hybrid Scanner Fatal Fallback]:", err);
    try {
      const legacy = await detectLocalBestQuad(canvas);
      return toHybridFromLegacy(legacy, Math.round(performance.now() - t0));
    } catch {
      return {
        quad: { ...DEFAULT_INSET_QUAD },
        confidence: 0,
        detected: false,
        method: "fallback",
        subPath: "full-frame",
        repaired: false,
        qualityScore: 0,
        elapsedMs: Math.round(performance.now() - t0),
      };
    }
  }
}
