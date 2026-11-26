import { getRectifyAssetsBaseUrl } from "./asset-config.js";
import type { CornerQuad, DocumentAspectPreset, Point, PortraitCropState } from "./types.js";

type CornerPoints = {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
};

type ScanicDetectorKind = "classical" | "ml";
type ScanicMlOptions = {
  assetBaseUrl?: string;
  modelFetchTimeoutMs?: number;
};

export const DEFAULT_INSET_QUAD: CornerQuad = {
  topLeft: { x: 0.06, y: 0.06 },
  topRight: { x: 0.94, y: 0.06 },
  bottomRight: { x: 0.94, y: 0.94 },
  bottomLeft: { x: 0.06, y: 0.94 },
};

export const FULL_FRAME_QUAD: CornerQuad = {
  topLeft: { x: 0, y: 0 },
  topRight: { x: 1, y: 0 },
  bottomRight: { x: 1, y: 1 },
  bottomLeft: { x: 0, y: 1 },
};

export interface LoadedImageCanvases {
  exportCanvas: HTMLCanvasElement;
  previewCanvas: HTMLCanvasElement;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
}

export interface CornerDetectionResult {
  quad: CornerQuad;
  confidence: number;
  detected: boolean;
  detector: "classical" | "ml" | "foreground" | "fallback";
  repairedCorner?: keyof CornerQuad | null;
  qualityScore: number;
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Ensures any 4 points are deterministically ordered clockwise around their centroid:
 * topLeft, topRight, bottomRight, bottomLeft.
 * Works cleanly at arbitrary rotations (including 35-55 degree tilted diamond sheets) without duplicate corners.
 */
export function orderQuadClockwise(points: Point[]): CornerQuad {
  if (points.length !== 4) return { ...DEFAULT_INSET_QUAD };
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;

  const sorted = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );

  // Rotate so topLeft (closest to top-left corner) is first
  let bestStart = 0;
  let minSum = Infinity;
  for (let i = 0; i < 4; i++) {
    const sum = sorted[i].x + sorted[i].y;
    if (sum < minSum) {
      minSum = sum;
      bestStart = i;
    }
  }

  return {
    topLeft: { x: clamp01(sorted[bestStart].x), y: clamp01(sorted[bestStart].y) },
    topRight: {
      x: clamp01(sorted[(bestStart + 1) % 4].x),
      y: clamp01(sorted[(bestStart + 1) % 4].y),
    },
    bottomRight: {
      x: clamp01(sorted[(bestStart + 2) % 4].x),
      y: clamp01(sorted[(bestStart + 2) % 4].y),
    },
    bottomLeft: {
      x: clamp01(sorted[(bestStart + 3) % 4].x),
      y: clamp01(sorted[(bestStart + 3) % 4].y),
    },
  };
}

export function isFullFrameQuad(quad: CornerQuad, tolerance = 0.008): boolean {
  return (
    quad.topLeft.x <= tolerance &&
    quad.topLeft.y <= tolerance &&
    quad.topRight.x >= 1 - tolerance &&
    quad.topRight.y <= tolerance &&
    quad.bottomRight.x >= 1 - tolerance &&
    quad.bottomRight.y >= 1 - tolerance &&
    quad.bottomLeft.x <= tolerance &&
    quad.bottomLeft.y >= 1 - tolerance
  );
}

function createScaledCanvasFromDrawable(
  drawable: ImageBitmap | HTMLImageElement,
  srcW: number,
  srcH: number,
  maxDim: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable, 0, 0, w, h);
  }
  return canvas;
}

/**
 * Loads an image File with EXIF orientation auto-corrected and generates bounded
 * export & fast-preview canvases in browser memory.
 */
export async function loadNormalizedImageCanvases(
  file: File,
  maxExportDim = 2000,
  maxPreviewDim = 960,
): Promise<LoadedImageCanvases> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      try {
        return {
          exportCanvas: createScaledCanvasFromDrawable(
            bitmap,
            bitmap.width,
            bitmap.height,
            maxExportDim,
          ),
          previewCanvas: createScaledCanvasFromDrawable(
            bitmap,
            bitmap.width,
            bitmap.height,
            maxPreviewDim,
          ),
          originalWidth: bitmap.width,
          originalHeight: bitmap.height,
          originalBytes: file.size,
        };
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement loader for older browsers / edge image types
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load image in browser"));
      el.src = objectUrl;
    });
    return {
      exportCanvas: createScaledCanvasFromDrawable(
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        maxExportDim,
      ),
      previewCanvas: createScaledCanvasFromDrawable(
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        maxPreviewDim,
      ),
      originalWidth: img.naturalWidth || img.width,
      originalHeight: img.naturalHeight || img.height,
      originalBytes: file.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Rotates a canvas by 90 degrees clockwise or counter-clockwise.
 */
export function rotateCanvas90(source: HTMLCanvasElement, clockwise = true): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = source.height;
  out.height = source.width;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  ctx.save();
  if (clockwise) {
    ctx.translate(out.width, 0);
    ctx.rotate(Math.PI / 2);
  } else {
    ctx.translate(0, out.height);
    ctx.rotate(-Math.PI / 2);
  }
  ctx.drawImage(source, 0, 0);
  ctx.restore();
  return out;
}

function samplePixelRgb(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  xNorm: number,
  yNorm: number,
): [number, number, number] {
  const x = Math.max(0, Math.min(w - 1, Math.round(xNorm * (w - 1))));
  const y = Math.max(0, Math.min(h - 1, Math.round(yNorm * (h - 1))));
  const idx = (y * w + x) * 4;
  return [data[idx], data[idx + 1], data[idx + 2]];
}

function samplePixelLuma(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  xPx: number,
  yPx: number,
): number {
  const x = Math.max(0, Math.min(w - 1, Math.round(xPx)));
  const y = Math.max(0, Math.min(h - 1, Math.round(yPx)));
  const idx = (y * w + x) * 4;
  return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
}

function samplePixelRgbPx(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  xPx: number,
  yPx: number,
): [number, number, number] {
  const x = Math.max(0, Math.min(w - 1, Math.round(xPx)));
  const y = Math.max(0, Math.min(h - 1, Math.round(yPx)));
  const idx = (y * w + x) * 4;
  return [data[idx], data[idx + 1], data[idx + 2]];
}

function edgeContrastAlongSegment(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  p1: Point,
  p2: Point,
): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1e-4;
  // Automatic perpendicular edge normal so rotated 45-deg edges are sampled cleanly
  const stepPx = 3.5;
  const nx = (-dy / len) * (stepPx / w);
  const ny = (dx / len) * (stepPx / h);

  const samples = 24;
  let score = 0;
  let strongCount = 0;
  for (let i = 2; i <= samples - 2; i++) {
    const t = i / samples;
    const x = p1.x + dx * t;
    const y = p1.y + dy * t;
    const a = samplePixelRgb(data, w, h, x + nx, y + ny);
    const b = samplePixelRgb(data, w, h, x - nx, y - ny);
    const diff = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    score += Math.min(diff, 160);
    if (diff > 32) strongCount++;
  }
  return score / samples + strongCount * 2;
}

export function computeQuadAreaRatio(quad: CornerQuad): number {
  const pts = [quad.topLeft, quad.topRight, quad.bottomRight, quad.bottomLeft];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function computeQuadRectangularity(quad: CornerQuad): number {
  const topLen = dist(quad.topLeft, quad.topRight);
  const bottomLen = dist(quad.bottomLeft, quad.bottomRight);
  const leftLen = dist(quad.topLeft, quad.bottomLeft);
  const rightLen = dist(quad.topRight, quad.bottomRight);

  const horizRatio = Math.min(topLen, bottomLen) / Math.max(0.01, topLen, bottomLen);
  const vertRatio = Math.min(leftLen, rightLen) / Math.max(0.01, leftLen, rightLen);
  return Math.min(horizRatio, vertRatio);
}

/**
 * Checks strict convexity and computes the 4 interior corner angles (in degrees) in pixel space.
 */
export function inspectQuadGeometry(
  quad: CornerQuad,
  w: number,
  h: number,
): { convex: boolean; minAngle: number; maxAngle: number; aspect: number } {
  const pts = [
    { x: quad.topLeft.x * w, y: quad.topLeft.y * h },
    { x: quad.topRight.x * w, y: quad.topRight.y * h },
    { x: quad.bottomRight.x * w, y: quad.bottomRight.y * h },
    { x: quad.bottomLeft.x * w, y: quad.bottomLeft.y * h },
  ];

  let sign = 0;
  let convex = true;
  let minAngle = 180;
  let maxAngle = 0;

  for (let i = 0; i < 4; i++) {
    const prev = pts[(i + 3) % 4];
    const curr = pts[i];
    const next = pts[(i + 1) % 4];
    const v1x = prev.x - curr.x,
      v1y = prev.y - curr.y;
    const v2x = next.x - curr.x,
      v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 4 || len2 < 4) return { convex: false, minAngle: 0, maxAngle: 180, aspect: 0 };

    const cross = v1x * v2y - v1y * v2x;
    if (Math.abs(cross) < 1e-4) convex = false;
    else {
      const s = cross > 0 ? 1 : -1;
      if (sign === 0) sign = s;
      else if (s !== sign) convex = false;
    }

    const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (len1 * len2)));
    const deg = (Math.acos(cosA) * 180) / Math.PI;
    if (deg < minAngle) minAngle = deg;
    if (deg > maxAngle) maxAngle = deg;
  }

  const avgW = (dist(pts[0], pts[1]) + dist(pts[3], pts[2])) * 0.5;
  const avgH = (dist(pts[0], pts[3]) + dist(pts[1], pts[2])) * 0.5;
  const aspect = avgW / Math.max(1, avgH);
  return { convex, minAngle, maxAngle, aspect };
}

/** Bilinear interpolation inside a quad for (u, v) in [0, 1]^2 (in pixel coordinates). */
function quadBilinearPx(
  quad: CornerQuad,
  w: number,
  h: number,
  u: number,
  v: number,
): [number, number] {
  const tl = quad.topLeft,
    tr = quad.topRight,
    br = quad.bottomRight,
    bl = quad.bottomLeft;
  const x = (1 - u) * (1 - v) * tl.x + u * (1 - v) * tr.x + u * v * br.x + (1 - u) * v * bl.x;
  const y = (1 - u) * (1 - v) * tl.y + u * (1 - v) * tr.y + u * v * br.y + (1 - u) * v * bl.y;
  return [x * (w - 1), y * (h - 1)];
}

/**
 * Evaluates a candidate quadrilateral using true photometric & geometric visual fit:
 *  1. Strict convexity & perspective-friendly angle/aspect guards (NO 90° MABR bias —
 *     tilted perspective trapezoids score equally well as flat rectangles!).
 *  2. Signed paper→desk transition along ALL 4 edges (emphasizing weakest edges so a quad
 *     with even 1 floating edge in empty desk or cutting across bright paper scores poorly).
 *  3. Corner-pocket purity (catches loose MABR/hull corners sticking out into the dark desk).
 *  4. Interior purity vs exterior document leakage (penalizes swallowing dark desk OR
 *     cutting off part of the bright document).
 *  5. Frame-border hugging penalty (penalizes latching onto objects cropped at the frame edge).
 */
export function evaluateQuadQuality(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  quad: CornerQuad,
  detectorConf = 0.7,
): number {
  const area = computeQuadAreaRatio(quad);
  const rect = computeQuadRectangularity(quad);
  if (area < 0.12 || area > 0.96 || rect < 0.48) return 0;

  const geom = inspectQuadGeometry(quad, w, h);
  if (
    !geom.convex ||
    geom.minAngle < 38 ||
    geom.maxAngle > 142 ||
    geom.aspect < 0.22 ||
    geom.aspect > 4.5
  ) {
    return 0;
  }

  const minDim = Math.min(w, h);
  const d1 = Math.max(3, minDim * 0.006);
  const d2 = Math.max(7, minDim * 0.015);
  const corners = [quad.topLeft, quad.topRight, quad.bottomRight, quad.bottomLeft];
  const qcx = (corners[0].x + corners[1].x + corners[2].x + corners[3].x) * 0.25 * w;
  const qcy = (corners[0].y + corners[1].y + corners[2].y + corners[3].y) * 0.25 * h;

  // 1. Signed paper-to-desk edge evaluation across all 4 edges
  const hitFracs: number[] = [];
  const stepMags: number[] = [];
  const floatFracs: number[] = [];
  const cutFracs: number[] = [];
  const edgeOnFrame: boolean[] = [];
  const clipRimFracs: number[] = [];
  const clipFloatDrops: number[] = [];
  const extSamples: Array<{ l: number; r: number; g: number; b: number }> = [];
  const EDGE_SAMPLES = 26;
  const d3 = Math.max(14, minDim * 0.032);
  const d4 = Math.max(22, minDim * 0.052);
  const d5 = Math.max(34, minDim * 0.085);
  const perEdgeExt: Array<
    Array<{
      inL: number;
      outL: number;
      outRgb: [number, number, number];
      outL3: number;
      outRgb3: [number, number, number];
      outL4: number;
      outRgb4: [number, number, number];
      outL5: number;
      outRgb5: [number, number, number];
      isClippedRim: boolean;
    }>
  > = [];

  // Count how many corners sit directly on the image frame border (e.g. 1 slightly cropped corner on a tilted sheet)
  let onFrameCorners = 0;
  for (const c of corners) {
    if (c.x <= 0.012 || c.x >= 0.988 || c.y <= 0.012 || c.y >= 0.988) onFrameCorners++;
  }

  for (let ei = 0; ei < 4; ei++) {
    const p1 = corners[ei];
    const p2 = corners[(ei + 1) % 4];
    const edgeTouchesFrame =
      p1.x <= 0.012 ||
      p1.x >= 0.988 ||
      p1.y <= 0.012 ||
      p1.y >= 0.988 ||
      p2.x <= 0.012 ||
      p2.x >= 0.988 ||
      p2.y <= 0.012 ||
      p2.y >= 0.988;
    edgeOnFrame.push(edgeTouchesFrame);
    const x1 = p1.x * (w - 1),
      y1 = p1.y * (h - 1);
    const x2 = p2.x * (w - 1),
      y2 = p2.y * (h - 1);
    const ex = x2 - x1,
      ey = y2 - y1;
    const elen = Math.hypot(ex, ey) || 1;

    // Outward unit normal pointing away from quad centroid
    let nx = -ey / elen;
    let ny = ex / elen;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    if (nx * (mx - qcx) + ny * (my - qcy) < 0) {
      nx = -nx;
      ny = -ny;
    }

    let hits = 0;
    let stepSum = 0;
    let floats = 0;
    let cuts = 0;
    let clipRims = 0;
    let clipRimFloats = 0;
    let validSamples = 0;
    const edgeOut: Array<{
      inL: number;
      outL: number;
      outRgb: [number, number, number];
      outL3: number;
      outRgb3: [number, number, number];
      outL4: number;
      outRgb4: [number, number, number];
      outL5: number;
      outRgb5: [number, number, number];
      isClippedRim: boolean;
    }> = [];

    for (let si = 0; si < EDGE_SAMPLES; si++) {
      const t = 0.07 + (si / (EDGE_SAMPLES - 1)) * 0.86;
      const sx = x1 + ex * t;
      const sy = y1 + ey * t;

      const ox2 = sx + nx * d2;
      const oy2 = sy + ny * d2;
      if (ox2 < 1 || ox2 > w - 2 || oy2 < 1 || oy2 > h - 2) {
        validSamples++;
        floats += 0.55;
        continue;
      }

      const inL1 = samplePixelLuma(data, w, h, sx - nx * d1, sy - ny * d1);
      const inL2 = samplePixelLuma(data, w, h, sx - nx * d2, sy - ny * d2);
      const outL1 = samplePixelLuma(data, w, h, sx + nx * d1, sy + ny * d1);
      const outL2 = samplePixelLuma(data, w, h, ox2, oy2);

      const inL = 0.55 * inL1 + 0.45 * inL2;
      const outL = 0.55 * outL1 + 0.45 * outL2;
      const signedStep = inL - outL;

      const inRgb = samplePixelRgbPx(data, w, h, sx - nx * d1, sy - ny * d1);
      const outRgb = samplePixelRgbPx(data, w, h, sx + nx * d1, sy + ny * d1);
      const outRgb2 = samplePixelRgbPx(data, w, h, ox2, oy2);

      const rawOx3 = sx + nx * d3,
        rawOy3 = sy + ny * d3;
      const inBounds3 = rawOx3 >= 1 && rawOx3 <= w - 2 && rawOy3 >= 1 && rawOy3 <= h - 2;
      const outRgb3: [number, number, number] = inBounds3
        ? samplePixelRgbPx(data, w, h, rawOx3, rawOy3)
        : [0, 0, 0];
      const outL3 = inBounds3 ? 0.299 * outRgb3[0] + 0.587 * outRgb3[1] + 0.114 * outRgb3[2] : 0;

      const rawOx4 = sx + nx * d4,
        rawOy4 = sy + ny * d4;
      const inBounds4 = rawOx4 >= 1 && rawOx4 <= w - 2 && rawOy4 >= 1 && rawOy4 <= h - 2;
      const outRgb4: [number, number, number] = inBounds4
        ? samplePixelRgbPx(data, w, h, rawOx4, rawOy4)
        : [0, 0, 0];
      const outL4 = inBounds4 ? 0.299 * outRgb4[0] + 0.587 * outRgb4[1] + 0.114 * outRgb4[2] : 0;

      // At d5 (8.5% outside), take the brightest pixel in a small 5-point cross (±5px) so thin printed
      // text/watermarks inside a continuing document page don't hide the underlying white paper!
      // NEVER clamp out-of-bounds coordinates back onto the image border (avoids false penalties on slightly clipped sheets!).
      const rawOx5 = sx + nx * d5,
        rawOy5 = sy + ny * d5;
      const inBounds5 = rawOx5 >= 6 && rawOx5 <= w - 7 && rawOy5 >= 6 && rawOy5 <= h - 7;
      let outRgb5: [number, number, number] = [0, 0, 0];
      let outL5 = 0;
      if (inBounds5) {
        const crossOffsets: Array<[number, number]> = [
          [0, 0],
          [-5, 0],
          [5, 0],
          [0, -5],
          [0, 5],
        ];
        for (const [dx, dy] of crossOffsets) {
          const c = samplePixelRgbPx(data, w, h, rawOx5 + dx, rawOy5 + dy);
          const cl = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
          if (cl > outL5) {
            outL5 = cl;
            outRgb5 = c;
          }
        }
      }
      const colorStep =
        Math.abs(inRgb[0] - outRgb[0]) +
        Math.abs(inRgb[1] - outRgb[1]) +
        Math.abs(inRgb[2] - outRgb[2]);

      // Clipped-corner paper rim: when one corner of a tilted sheet sits slightly off-frame and is clamped
      // to the image border, the chord to that clamped corner runs slightly inside the thin white paper lip
      // while d5 (8.5% outside) is already dark desk or off-frame (NEVER continuing white paper!).
      const isClippedRim =
        edgeTouchesFrame && inL >= 145 && outL >= 135 && (!inBounds5 || inL - outL5 >= 45);

      validSamples++;
      edgeOut.push({
        inL,
        outL: outL2,
        outRgb: outRgb2,
        outL3,
        outRgb3,
        outL4,
        outRgb4,
        outL5,
        outRgb5,
        isClippedRim,
      });
      extSamples.push({ l: outL2, r: outRgb2[0], g: outRgb2[1], b: outRgb2[2] });

      // True paper→desk boundary hit (bright inside, darker outside — OR strong color step on colored header/card)
      const isHit = signedStep >= 15 || (colorStep >= 40 && inL >= 65 && signedStep >= -10);

      if (isHit) {
        hits++;
        stepSum += Math.min(1, Math.max(signedStep / 85, colorStep / 170));
      } else {
        if (isClippedRim) clipRims++;
        if (outL >= inL - 18 && outL >= 138 && inL >= 138 && outL5 >= 135 && colorStep < 34) {
          // Both sides AND deeper exterior (d5) are bright paper → genuinely cutting across the interior of a document
          cuts++;
        } else if (Math.abs(signedStep) < 14 && colorStep < 26) {
          // Both sides have identical appearance → floating edge (recorded separately if clipped rim so
          // valid 1-clipped-corner sheets don't get falsely penalized as desk floats!)
          floats++;
          if (isClippedRim) clipRimFloats++;
        }
      }
    }

    const denom = Math.max(1, validSamples);
    hitFracs.push(hits / denom);
    stepMags.push(stepSum / denom);
    floatFracs.push(floats / denom);
    cutFracs.push(cuts / denom);
    clipRimFracs.push(clipRims / denom);
    clipFloatDrops.push(clipRimFloats / denom);
    perEdgeExt.push(edgeOut);
  }

  // Strictly validate whether this quad is a genuine 1-clipped-corner document (e.g. a tilted sheet whose
  // single bottom corner was slightly cropped off the camera frame, like 8a7c8678):
  //   1. Exactly 1 corner sits on the image border
  //   2. Both non-frame edges are crisp paper→desk hits (>= 0.85)
  //   3. Both frame-touching edges have clean paper-to-desk/frame transitions (realHit + clipRim >= 0.88)
  // This NEVER triggers on glare-leaked corners (7382da4c, d1c9ac41) where non-frame or glare edges have gaps!
  let isValidClippedCornerSheet = onFrameCorners === 1;
  if (isValidClippedCornerSheet) {
    for (let ei = 0; ei < 4; ei++) {
      if (!edgeOnFrame[ei]) {
        if (hitFracs[ei] < 0.85) {
          isValidClippedCornerSheet = false;
          break;
        }
      } else {
        if (hitFracs[ei] + clipRimFracs[ei] < 0.88) {
          isValidClippedCornerSheet = false;
          break;
        }
      }
    }
  }
  if (isValidClippedCornerSheet) {
    for (let ei = 0; ei < 4; ei++) {
      if (edgeOnFrame[ei] && clipRimFracs[ei] > 0) {
        hitFracs[ei] = Math.min(1, hitFracs[ei] + clipRimFracs[ei] * 0.72);
        stepMags[ei] = Math.min(1, stepMags[ei] + clipRimFracs[ei] * 0.45);
        floatFracs[ei] = Math.max(0, floatFracs[ei] - clipFloatDrops[ei]);
      }
    }
  }

  const sortedHits = [...hitFracs].sort((a, b) => a - b);
  const meanStepMag = (stepMags[0] + stepMags[1] + stepMags[2] + stepMags[3]) * 0.25;
  const maxFloat = Math.max(...floatFracs);
  const meanFloat = (floatFracs[0] + floatFracs[1] + floatFracs[2] + floatFracs[3]) * 0.25;
  const meanCut = (cutFracs[0] + cutFracs[1] + cutFracs[2] + cutFracs[3]) * 0.25;
  const maxCut = Math.max(...cutFracs);

  // Emphasize the weakest edges so a quad with 3 good edges and 1 floating edge loses to 4 good edges
  const edgeScore =
    (sortedHits[0] * 0.38 + sortedHits[1] * 0.3 + sortedHits[2] * 0.19 + sortedHits[3] * 0.13) *
      105 +
    meanStepMag * 28;

  let edgePenalty = 0;
  if (sortedHits[0] < 0.45) edgePenalty -= 42 * ((0.45 - sortedHits[0]) / 0.45);
  if (sortedHits[1] < 0.55) edgePenalty -= 30 * ((0.55 - sortedHits[1]) / 0.55);
  edgePenalty -= maxFloat * 28 + meanFloat * 18;
  edgePenalty -= maxCut * 48 + meanCut * 25;

  // 2. Color-aware interior purity & corner-pocket desk-inclusion check
  const coreSamples: Array<{ l: number; rgb: [number, number, number] }> = [];
  const allInterior: Array<{ l: number; rgb: [number, number, number] }> = [];
  for (let iy = 0; iy < 8; iy++) {
    const v = 0.08 + (iy / 7) * 0.84;
    for (let ix = 0; ix < 8; ix++) {
      const u = 0.08 + (ix / 7) * 0.84;
      const [px, py] = quadBilinearPx(quad, w, h, u, v);
      const rgb = samplePixelRgbPx(data, w, h, px, py);
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      allInterior.push({ l: lum, rgb });
      if (ix >= 2 && ix <= 5 && iy >= 2 && iy <= 5) coreSamples.push({ l: lum, rgb });
    }
  }
  coreSamples.sort((a, b) => a.l - b.l);
  const docRef = coreSamples[Math.floor(coreSamples.length * 0.72)] ?? {
    l: 180,
    rgb: [180, 180, 180] as [number, number, number],
  };
  const docLuma = docRef.l;
  const docSum = docRef.rgb[0] + docRef.rgb[1] + docRef.rgb[2] + 1;
  const docNr = docRef.rgb[0] / docSum;
  const docNg = docRef.rgb[1] / docSum;
  const docNb = docRef.rgb[2] / docSum;

  // Estimate desk background luminance AND median RGB from the darker half of exterior ring samples
  let bgLuma = 60;
  let bgR = 60,
    bgG = 60,
    bgB = 60;
  if (extSamples.length >= 8) {
    const byLuma = [...extSamples].sort((a, b) => a.l - b.l);
    const refIdx = Math.floor(byLuma.length * 0.35);
    bgLuma = byLuma[refIdx].l;
    const darkHalf = byLuma.slice(0, Math.max(4, Math.floor(byLuma.length * 0.55)));
    const rs = darkHalf.map((s) => s.r).sort((a, b) => a - b);
    const gs = darkHalf.map((s) => s.g).sort((a, b) => a - b);
    const bs = darkHalf.map((s) => s.b).sort((a, b) => a - b);
    const mid = Math.floor(darkHalf.length / 2);
    bgR = rs[mid];
    bgG = gs[mid];
    bgB = bs[mid];
  }

  let purityPenalty = 0;
  const gap = docLuma - bgLuma;
  if (gap > 22) {
    const midL = bgLuma + gap * 0.42;

    // Helper: is a pixel genuinely desk-like (dark AND color-consistent with desk, NOT a vivid blue/red header)?
    const isDeskLike = (rgb: [number, number, number], lum: number): boolean => {
      if (lum >= midL) return false;
      const chroma = Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]);
      const bgChroma = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
      const colorDiff = Math.abs(rgb[0] - bgR) + Math.abs(rgb[1] - bgG) + Math.abs(rgb[2] - bgB);
      // Vivid colored document headers (e.g. blue ID header or red clinic title) differ strongly from desk!
      if (chroma >= 36 && chroma > bgChroma + 20 && colorDiff >= 55) return false;
      return true;
    };

    // A) Corner-pocket check: sample 6 interior points close to each of the 4 corners.
    const cornerConfigs: Array<[number, number]> = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const pocketOffsets: Array<[number, number]> = [
      [0.05, 0.05],
      [0.1, 0.05],
      [0.05, 0.1],
      [0.12, 0.08],
      [0.08, 0.12],
      [0.14, 0.14],
    ];
    for (const [cu, cv] of cornerConfigs) {
      let deskInPocket = 0;
      for (const [du, dv] of pocketOffsets) {
        const u = cu === 0 ? du : 1 - du;
        const v = cv === 0 ? dv : 1 - dv;
        const [px, py] = quadBilinearPx(quad, w, h, u, v);
        const rgb = samplePixelRgbPx(data, w, h, px, py);
        const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        if (isDeskLike(rgb, lum)) deskInPocket++;
      }
      if (deskInPocket >= 4) {
        purityPenalty -= (deskInPocket - 3) * 8;
      }
    }

    // B) Whole-interior desk fraction (ignoring vivid colored headers/stamps)
    let deskInterior = 0;
    for (const pt of allInterior) {
      if (isDeskLike(pt.rgb, pt.l)) deskInterior++;
    }
    const deskFrac = deskInterior / allInterior.length;
    if (deskFrac > 0.22) {
      purityPenalty -= Math.min(48, (deskFrac - 0.22) * 115);
    }

    // C) Exterior document leakage:
    //    1. Near bright paper continuation at d2 (1.5% out)
    //    2. Vivid NON-WOOD colored banner continuation at d2 & d3 (blue/cyan/green/vivid-red only —
    //       NEVER false-triggers on warm reddish-brown wood desks!)
    //    3. Same-paper continuation past a table header / divider line at d4 (5.2%) or d5 (10.5%):
    //       If an edge landed on an interior gray table header or printed title bar, the exact same
    //       bright paper brightness & chromaticity resumes past it across >60% of the edge!
    const isNonWoodVividColor = (rgb: [number, number, number], lum: number) => {
      if (lum < 30) return false;
      const [r, g, b] = rgb;
      const isCoolBlueOrGreen = b - r >= 22 || g - r >= 22;
      const isVividRed = r - g >= 40 && r - b >= 40;
      if (!isCoolBlueOrGreen && !isVividRed) return false;
      const cd = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      return cd >= 50;
    };
    const matchesSamePaper = (rgb: [number, number, number], lum: number, inL: number) => {
      if (inL < docLuma - 45 || lum < docLuma - 38 || lum < bgLuma + gap * 0.62) return false;
      const sum = rgb[0] + rgb[1] + rgb[2] + 1;
      const chromDiff =
        Math.abs(rgb[0] / sum - docNr) +
        Math.abs(rgb[1] / sum - docNg) +
        Math.abs(rgb[2] / sum - docNb);
      return chromDiff < 0.042;
    };

    for (let ei = 0; ei < 4; ei++) {
      const outs = perEdgeExt[ei];
      if (outs.length < 6) continue;
      let brightOutside = 0;
      let coloredOutside = 0;
      let samePaperPastLine = 0;
      for (const s of outs) {
        // Only treat as bright-paper continuation if BOTH d2 AND d4 are still bright paper
        // and this is NOT a validated clipped-corner paper lip exiting straight to dark desk / frame border!
        if (
          !(isValidClippedCornerSheet && s.isClippedRim) &&
          s.outL >= bgLuma + gap * 0.58 &&
          s.outL >= s.inL - 22 &&
          s.outL4 >= bgLuma + gap * 0.5
        ) {
          brightOutside++;
        }
        // Check d3 (3.2%) or d4 (5.2%) for vivid non-wood colored header banners:
        // completely past any thin 2% decorative card edge stripe, right in the middle of real banners (0f083878, 7382da4c)!
        if (isNonWoodVividColor(s.outRgb3, s.outL3) || isNonWoodVividColor(s.outRgb4, s.outL4)) {
          coloredOutside++;
        }
        // Check d5 (8.5%) for exact same paper continuing past an interior table header or title bar
        // (far enough to jump over 45px gray table headers and clear bowed outer edges!)
        if (matchesSamePaper(s.outRgb5, s.outL5, s.inL)) {
          samePaperPastLine++;
        }
      }
      const brightLeak = brightOutside / outs.length;
      if (brightLeak > 0.48) {
        purityPenalty -= Math.min(45, (brightLeak - 0.48) * 80);
      }
      const colorLeak = coloredOutside / outs.length;
      if (colorLeak > 0.35) {
        purityPenalty -= Math.min(80, (colorLeak - 0.35) * 150);
      }
      const samePaperLeak = samePaperPastLine / outs.length;
      if (samePaperLeak > 0.56) {
        purityPenalty -= Math.min(75, (samePaperLeak - 0.56) * 165);
      }
    }
  }

  // 3. Perspective-friendly geometry score (NO 90° MABR bias, but reject degenerate triangles < 0.58!)
  const rectScore = Math.min(1, (rect - 0.48) / 0.16) * 10;
  const rectPenalty = rect < 0.58 ? -26 * ((0.58 - rect) / 0.1) : 0;
  let anglePenalty = 0;
  if (geom.minAngle < 56) anglePenalty -= (56 - geom.minAngle) * 1.1;
  if (geom.maxAngle > 124) anglePenalty -= (geom.maxAngle - 124) * 1.1;

  // Moderate area preference: prefer full document (~0.30-0.55) over partial sub-region (~0.15-0.21)
  const areaScore = Math.min(1, area / 0.38) * 24;
  const outerFramePenalty = area > 0.88 ? -20 * ((area - 0.88) / 0.12) : 0;

  // Frame-hugging penalty: corners pinned to the photo frame border usually mean cropped background objects
  let framePenalty = 0;
  for (const c of corners) {
    const onX = c.x < 0.01 || c.x > 0.99;
    const onY = c.y < 0.01 || c.y > 0.99;
    if (onX && onY) framePenalty -= 16;
    else if (onX || onY) framePenalty -= 7;
  }

  const confScore = Math.max(0, Math.min(1, detectorConf)) * 4;

  return Math.max(
    0,
    edgeScore +
      areaScore +
      rectScore +
      rectPenalty +
      confScore +
      edgePenalty +
      purityPenalty +
      anglePenalty +
      outerFramePenalty +
      framePenalty,
  );
}

function convexHull(points: Point[]): Point[] {
  if (points.length <= 3) return points;
  const pts = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Point[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

// ---------------------------------------------------------------------------
// Shadow-Invariant Foreground Sheet Detector — Helper Functions
// ---------------------------------------------------------------------------

/**
 * Exact O(N) separable morphological dilate/erode using 1D sliding window counts.
 * 5-10x faster than nested kernel loops at any radius.
 */
function fgsMorphSep(
  mask: Uint8Array,
  w: number,
  h: number,
  dilate: boolean,
  radius: number,
): Uint8Array {
  if (radius <= 0) return mask;
  const target = dilate ? 1 : 0;
  const horiz = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);

  // Horizontal 1D pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let count = 0;
    const initEnd = Math.min(w - 1, radius);
    for (let x = 0; x <= initEnd; x++) {
      if (mask[row + x] === target) count++;
    }
    for (let x = 0; x < w; x++) {
      horiz[row + x] = count > 0 ? target : 1 - target;
      const outX = x - radius;
      const inX = x + radius + 1;
      if (outX >= 0 && mask[row + outX] === target) count--;
      if (inX < w && mask[row + inX] === target) count++;
    }
  }

  // Vertical 1D pass
  for (let x = 0; x < w; x++) {
    let count = 0;
    const initEnd = Math.min(h - 1, radius);
    for (let y = 0; y <= initEnd; y++) {
      if (horiz[y * w + x] === target) count++;
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = count > 0 ? target : 1 - target;
      const outY = y - radius;
      const inY = y + radius + 1;
      if (outY >= 0 && horiz[outY * w + x] === target) count--;
      if (inY < h && horiz[inY * w + x] === target) count++;
    }
  }

  return out;
}

/** Compute Otsu threshold on a Uint8 value array, optionally restricted to values >= minVal (2-level Otsu!). */
function fgsOtsu(vals: Uint8Array, minVal = 0): number {
  const hist = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    if (v >= minVal) {
      hist[v]++;
      total++;
    }
  }
  if (total === 0) return Math.min(255, Math.max(minVal, 128));
  let sumAll = 0;
  for (let i = minVal; i < 256; i++) sumAll += i * hist[i];
  let sumB = 0,
    wB = 0,
    bestVar = -1,
    otsuSum = 0,
    otsuCount = 0;
  for (let t = minVal; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > bestVar + 1e-6) {
      bestVar = v;
      otsuSum = t;
      otsuCount = 1;
    } else if (Math.abs(v - bestVar) <= 1e-6) {
      otsuSum += t;
      otsuCount++;
    }
  }
  return otsuCount > 0 ? otsuSum / otsuCount : Math.min(255, Math.max(minVal, 128));
}

/**
 * Fits a bilinear illumination surface Z(u,v) = c0 + cx·u + cy·v + cxy·u·v to the desk
 * background using tile 20th-percentiles and asymmetric IRLS.
 */
function fgsEstimateDeskPlane(
  vals: Uint8Array,
  w: number,
  h: number,
): (x: number, y: number) => number {
  const GX = 8,
    GY = 8;
  const samples: Array<{ u: number; v: number; lum: number; w: number }> = [];
  for (let gy = 0; gy < GY; gy++) {
    const y0 = Math.floor((gy * h) / GY);
    const y1 = Math.floor(((gy + 1) * h) / GY);
    for (let gx = 0; gx < GX; gx++) {
      const x0 = Math.floor((gx * w) / GX);
      const x1 = Math.floor(((gx + 1) * w) / GX);
      const tile: number[] = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) tile.push(vals[y * w + x]);
      if (!tile.length) continue;
      tile.sort((a, b) => a - b);
      const p20 = tile[Math.floor(tile.length * 0.2)];
      const isBorder = gx === 0 || gx === GX - 1 || gy === 0 || gy === GY - 1;
      samples.push({
        u: (gx + 0.5) / GX - 0.5,
        v: (gy + 0.5) / GY - 0.5,
        lum: p20,
        w: isBorder ? 3.0 : 0.6,
      });
    }
  }
  let weights = samples.map((s) => s.w);
  let coeffs = [100, 0, 0, 0];
  for (let iter = 0; iter < 3; iter++) {
    const A = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const b = [0, 0, 0, 0];
    for (let si = 0; si < samples.length; si++) {
      const s = samples[si];
      const wgt = weights[si];
      const feat = [1, s.u, s.v, s.u * s.v];
      for (let i = 0; i < 4; i++) {
        b[i] += wgt * feat[i] * s.lum;
        for (let j = 0; j < 4; j++) A[i][j] += wgt * feat[i] * feat[j];
      }
    }
    for (let i = 0; i < 4; i++) A[i][i] += 1e-4;
    for (let col = 0; col < 4; col++) {
      let piv = col;
      for (let r = col + 1; r < 4; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      [A[col], A[piv]] = [A[piv], A[col]];
      [b[col], b[piv]] = [b[piv], b[col]];
      const div = A[col][col] || 1e-6;
      for (let r = col + 1; r < 4; r++) {
        const fac = A[r][col] / div;
        b[r] -= fac * b[col];
        for (let c = col; c < 4; c++) A[r][c] -= fac * A[col][c];
      }
    }
    const sol = [0, 0, 0, 0];
    for (let r = 3; r >= 0; r--) {
      let acc = b[r];
      for (let c = r + 1; c < 4; c++) acc -= A[r][c] * sol[c];
      sol[r] = acc / (A[r][r] || 1e-6);
    }
    coeffs = sol;
    weights = samples.map((s) => {
      const pred = coeffs[0] + coeffs[1] * s.u + coeffs[2] * s.v + coeffs[3] * s.u * s.v;
      const resid = s.lum - pred;
      if (resid > 14) return s.w * 0.05;
      if (resid < -25) return s.w * 0.4;
      return s.w;
    });
  }
  return (x: number, y: number) => {
    const u = x / Math.max(1, w - 1) - 0.5;
    const v = y / Math.max(1, h - 1) - 0.5;
    return coeffs[0] + coeffs[1] * u + coeffs[2] * v + coeffs[3] * u * v;
  };
}

/**
 * Minimum-Area Circumscribing Convex Quadrilateral via iterative edge-extension reduction.
 *
 * Starting from the convex hull polygon P[0..n-1], repeatedly removes the edge whose
 * elimination (by extending its two neighboring edges to intersect) adds the smallest
 * exterior triangle area — until exactly 4 edges remain.
 *
 * Unlike MABR (which forces 90° corners and ruins perspective trapezoids), this preserves
 * ANY true perspective quadrilateral while smoothly extrapolating rounded corners (ID cards,
 * passports) to their exact virtual corner intersections!
 */
function extractQuadByEdgeExtension(hull: Point[]): CornerQuad | null {
  if (hull.length < 4) return null;
  if (hull.length === 4) return orderQuadClockwise(hull);

  // Ensure consistent CCW orientation (positive signed area)
  let signedArea = 0;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i],
      b = hull[(i + 1) % hull.length];
    signedArea += a.x * b.y - b.x * a.y;
  }
  const poly = signedArea >= 0 ? [...hull] : [...hull].reverse();

  while (poly.length > 4) {
    const n = poly.length;
    let bestIdx = -1;
    let bestAddedArea = Infinity;
    let bestIntersect: Point | null = null;

    for (let i = 0; i < n; i++) {
      const pPrev = poly[(i - 1 + n) % n];
      const pA = poly[i];
      const pB = poly[(i + 1) % n];
      const pNext = poly[(i + 2) % n];

      // Line 1: pPrev -> pA, Line 2: pB -> pNext
      const d1x = pA.x - pPrev.x,
        d1y = pA.y - pPrev.y;
      const d2x = pNext.x - pB.x,
        d2y = pNext.y - pB.y;
      const denom = d1x * d2y - d1y * d2x;
      if (Math.abs(denom) < 1e-9) continue;

      // Intersection: pA + t * d1 = pB + u * d2 (we want t >= 0 and u <= 0 so rays extend outward across edge pA->pB)
      const rx = pB.x - pA.x,
        ry = pB.y - pA.y;
      const t = (rx * d2y - ry * d2x) / denom;
      const u = (rx * d1y - ry * d1x) / denom;
      if (t < -1e-4 || u > 1e-4) continue;

      const ix = pA.x + t * d1x;
      const iy = pA.y + t * d1y;
      if (ix < -0.25 || ix > 1.25 || iy < -0.25 || iy > 1.25) continue;

      const addedArea = 0.5 * Math.abs((pB.x - pA.x) * (iy - pA.y) - (ix - pA.x) * (pB.y - pA.y));
      if (addedArea < bestAddedArea) {
        bestAddedArea = addedArea;
        bestIdx = i;
        bestIntersect = { x: ix, y: iy };
      }
    }

    if (bestIdx === -1 || !bestIntersect) {
      // Fallback: remove vertex with smallest triangle area
      let minTri = Infinity,
        rem = 0;
      for (let i = 0; i < n; i++) {
        const a = poly[(i - 1 + n) % n],
          b = poly[i],
          c = poly[(i + 1) % n];
        const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
        if (area < minTri) {
          minTri = area;
          rem = i;
        }
      }
      poly.splice(rem, 1);
    } else {
      // Replace pA (bestIdx) and pB ((bestIdx+1)%n) with bestIntersect
      const nextIdx = (bestIdx + 1) % n;
      if (nextIdx > bestIdx) {
        poly.splice(bestIdx, 2, bestIntersect);
      } else {
        // Wrap-around: bestIdx === n - 1, nextIdx === 0
        poly[bestIdx] = bestIntersect;
        poly.splice(0, 1);
      }
    }
  }

  return orderQuadClockwise(poly);
}

/**
 * Inscribed minimum-triangle vertex-removal quad reduction from a convex hull.
 */
function extractQuadByVertexRemoval(hull: Point[]): CornerQuad | null {
  if (hull.length < 4) return null;
  const poly = [...hull];
  while (poly.length > 4) {
    let minArea = Infinity,
      removeIdx = 0;
    const pn = poly.length;
    for (let i = 0; i < pn; i++) {
      const a = poly[(i - 1 + pn) % pn],
        b = poly[i],
        c = poly[(i + 1) % pn];
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
      if (area < minArea) {
        minArea = area;
        removeIdx = i;
      }
    }
    poly.splice(removeIdx, 1);
  }
  return orderQuadClockwise(poly);
}

/**
 * Fits Huber-IRLS straight lines directly to the component's actual boundary pixels
 * near each of the 4 sides of an initial quad, then intersects adjacent lines.
 *
 * Naturally ignores curled paper corners, small protrusions, and rounded ID card corners
 * while locking onto the exact straight edges of any perspective trapezoid.
 */
function refineQuadToBoundaryPixels(initQuad: CornerQuad, boundary: Point[]): CornerQuad | null {
  if (boundary.length < 24) return null;
  const corners = [initQuad.topLeft, initQuad.topRight, initQuad.bottomRight, initQuad.bottomLeft];

  // Assign each boundary pixel to its closest edge if within a tight band & away from corner tips
  const edgePts: Point[][] = [[], [], [], []];
  const edgeMeta = corners.map((p1, ei) => {
    const p2 = corners[(ei + 1) % 4];
    const ex = p2.x - p1.x,
      ey = p2.y - p1.y;
    const len = Math.hypot(ex, ey) || 1e-4;
    return { p1, p2, ex, ey, len, ux: ex / len, uy: ey / len };
  });

  for (const pt of boundary) {
    let bestEi = -1;
    let bestDist = 0.045;
    for (let ei = 0; ei < 4; ei++) {
      const m = edgeMeta[ei];
      const rx = pt.x - m.p1.x,
        ry = pt.y - m.p1.y;
      const proj = (rx * m.ux + ry * m.uy) / m.len;
      // Ignore extreme 10% near corners (rounded corners / curled tips)
      if (proj < 0.1 || proj > 0.9) continue;
      const perp = Math.abs(rx * m.uy - ry * m.ux);
      if (perp < bestDist) {
        bestDist = perp;
        bestEi = ei;
      }
    }
    if (bestEi >= 0) edgePts[bestEi].push(pt);
  }

  // Fit Huber-IRLS line to each side
  const lines: Array<{ px: number; py: number; dx: number; dy: number }> = [];
  for (let ei = 0; ei < 4; ei++) {
    const pts = edgePts[ei];
    const m = edgeMeta[ei];
    if (pts.length < 8) {
      lines.push({ px: (m.p1.x + m.p2.x) * 0.5, py: (m.p1.y + m.p2.y) * 0.5, dx: m.ux, dy: m.uy });
      continue;
    }

    const weights = new Float64Array(pts.length).fill(1);
    let px = (m.p1.x + m.p2.x) * 0.5;
    let py = (m.p1.y + m.p2.y) * 0.5;
    let dx = m.ux,
      dy = m.uy;

    for (let iter = 0; iter < 4; iter++) {
      let sw = 0,
        sx = 0,
        sy = 0;
      for (let i = 0; i < pts.length; i++) {
        const wi = weights[i];
        sw += wi;
        sx += wi * pts[i].x;
        sy += wi * pts[i].y;
      }
      if (sw < 1e-6) break;
      px = sx / sw;
      py = sy / sw;

      let cxx = 0,
        cxy = 0,
        cyy = 0;
      for (let i = 0; i < pts.length; i++) {
        const wi = weights[i];
        const rx = pts[i].x - px,
          ry = pts[i].y - py;
        cxx += wi * rx * rx;
        cxy += wi * rx * ry;
        cyy += wi * ry * ry;
      }
      const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
      dx = Math.cos(theta);
      dy = Math.sin(theta);

      // Huber reweighting: sharply suppress curled-corner / protrusion outliers (> 0.008 away)
      const delta = 0.006;
      for (let i = 0; i < pts.length; i++) {
        const perp = Math.abs((pts[i].x - px) * dy - (pts[i].y - py) * dx);
        weights[i] = perp <= delta ? 1.0 : delta / (perp * perp * 80 + delta);
      }
    }
    lines.push({ px, py, dx, dy });
  }

  // Intersect adjacent lines
  const outCorners: Point[] = [];
  for (let ei = 0; ei < 4; ei++) {
    const l1 = lines[ei];
    const l2 = lines[(ei + 1) % 4];
    const denom = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(denom) < 1e-7) return null;
    const rx = l2.px - l1.px,
      ry = l2.py - l1.py;
    const t = (rx * l2.dy - ry * l2.dx) / denom;
    const ix = l1.px + t * l1.dx;
    const iy = l1.py + t * l1.dy;
    if (ix < -0.15 || ix > 1.15 || iy < -0.15 || iy > 1.15) return null;
    outCorners.push({ x: clamp01(ix), y: clamp01(iy) });
  }

  return orderQuadClockwise(outCorners);
}

/**
 * Flood-fills background from image borders to fill any true interior holes inside `compSet`
 * (e.g., dark printed headers, portraits, or heavy tables) WITHOUT absorbing external objects.
 */
function fillInteriorHoles(compSet: Uint8Array, w: number, h: number, qBuf: Int32Array): void {
  const total = w * h;
  const ext = new Uint8Array(total);
  let head = 0,
    tail = 0;

  // Seed flood fill from all 4 image borders where compSet === 0
  for (let x = 0; x < w; x++) {
    if (!compSet[x] && !ext[x]) {
      ext[x] = 1;
      qBuf[tail++] = x;
    }
    const b = (h - 1) * w + x;
    if (!compSet[b] && !ext[b]) {
      ext[b] = 1;
      qBuf[tail++] = b;
    }
  }
  for (let y = 1; y < h - 1; y++) {
    const l = y * w;
    if (!compSet[l] && !ext[l]) {
      ext[l] = 1;
      qBuf[tail++] = l;
    }
    const r = l + w - 1;
    if (!compSet[r] && !ext[r]) {
      ext[r] = 1;
      qBuf[tail++] = r;
    }
  }

  while (head < tail) {
    const cur = qBuf[head++];
    const cx = cur % w,
      cy = Math.floor(cur / w);
    if (cx > 0 && !compSet[cur - 1] && !ext[cur - 1]) {
      ext[cur - 1] = 1;
      qBuf[tail++] = cur - 1;
    }
    if (cx < w - 1 && !compSet[cur + 1] && !ext[cur + 1]) {
      ext[cur + 1] = 1;
      qBuf[tail++] = cur + 1;
    }
    if (cy > 0 && !compSet[cur - w] && !ext[cur - w]) {
      ext[cur - w] = 1;
      qBuf[tail++] = cur - w;
    }
    if (cy < h - 1 && !compSet[cur + w] && !ext[cur + w]) {
      ext[cur + w] = 1;
      qBuf[tail++] = cur + w;
    }
  }

  for (let i = 0; i < total; i++) {
    if (!ext[i]) compSet[i] = 1;
  }
}

/**
 * Extracts candidate true-perspective quadrilaterals from the top 3 valid connected components
 * of a binary mask.
 *
 * Key fixes over previous versions:
 *  - Evaluates top 3 components (area >= 10%) so an ID card sitting near a larger notebook
 *    at the edge of the frame is still extracted as its own clean candidate.
 *  - NEVER absorbs external objects via a blind centroid radius (fixes notebook-merging bug).
 *  - Uses border flood-fill to close interior holes (photos, dark headers, tables).
 *  - Fits TRUE perspective quads (edge-extension + Huber-IRLS boundary fit + vertex removal),
 *    NEVER forcing 90° MABR rectangles onto perspective trapezoids!
 */
function fgsExtractQuads(
  initMask: Uint8Array,
  w: number,
  h: number,
  closeRadius: number,
  preErode = 0,
): CornerQuad[] {
  const total = w * h;
  let mask: Uint8Array = initMask;

  if (preErode > 0) {
    mask = fgsMorphSep(mask, w, h, false, preErode);
    mask = fgsMorphSep(mask, w, h, true, preErode);
  }

  if (closeRadius > 0) {
    mask = fgsMorphSep(mask, w, h, true, closeRadius);
    mask = fgsMorphSep(mask, w, h, false, closeRadius);
  }
  // Remove salt noise
  mask = fgsMorphSep(mask, w, h, false, 1);
  mask = fgsMorphSep(mask, w, h, true, 1);

  const visited = new Uint8Array(total);
  const qBuf = new Int32Array(total);
  const components: Array<{
    pixels: number[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }> = [];

  for (let i = 0; i < total; i++) {
    if (!mask[i] || visited[i]) continue;
    let head = 0,
      tail = 0;
    qBuf[tail++] = i;
    visited[i] = 1;
    const comp: number[] = [];
    let minX = w,
      maxX = 0,
      minY = h,
      maxY = 0;
    while (head < tail) {
      const cur = qBuf[head++];
      comp.push(cur);
      const cx = cur % w,
        cy = Math.floor(cur / w);
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
      if (cx > 0 && mask[cur - 1] && !visited[cur - 1]) {
        visited[cur - 1] = 1;
        qBuf[tail++] = cur - 1;
      }
      if (cx < w - 1 && mask[cur + 1] && !visited[cur + 1]) {
        visited[cur + 1] = 1;
        qBuf[tail++] = cur + 1;
      }
      if (cy > 0 && mask[cur - w] && !visited[cur - w]) {
        visited[cur - w] = 1;
        qBuf[tail++] = cur - w;
      }
      if (cy < h - 1 && mask[cur + w] && !visited[cur + w]) {
        visited[cur + w] = 1;
        qBuf[tail++] = cur + w;
      }
    }
    if (comp.length >= total * 0.08) {
      components.push({ pixels: comp, minX, maxX, minY, maxY });
    }
  }

  if (!components.length) return [];
  components.sort((a, b) => b.pixels.length - a.pixels.length);

  const quads: CornerQuad[] = [];
  const maxComps = Math.min(3, components.length);

  for (let ci = 0; ci < maxComps; ci++) {
    const primary = components[ci];
    const areaFrac = primary.pixels.length / total;
    if (areaFrac < 0.1 || areaFrac > 0.96) continue;

    const compSet = new Uint8Array(total);
    for (const idx of primary.pixels) compSet[idx] = 1;

    // Only absorb secondary components whose bounding box lies almost completely INSIDE primary's bbox
    // (true interior document islands, never external pens/notebooks!)
    for (let cj = 0; cj < components.length; cj++) {
      if (cj === ci) continue;
      const other = components[cj];
      if (
        other.minX >= primary.minX + 2 &&
        other.maxX <= primary.maxX - 2 &&
        other.minY >= primary.minY + 2 &&
        other.maxY <= primary.maxY - 2
      ) {
        for (const idx of other.pixels) compSet[idx] = 1;
      }
    }

    // Fill true interior holes cleanly via border flood-fill
    fillInteriorHoles(compSet, w, h, qBuf);

    const boundary: Point[] = [];
    for (let idx = 0; idx < total; idx++) {
      if (!compSet[idx]) continue;
      const x = idx % w,
        y = Math.floor(idx / w);
      if (
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        !compSet[idx - 1] ||
        !compSet[idx + 1] ||
        !compSet[idx - w] ||
        !compSet[idx + w]
      ) {
        boundary.push({ x: x / (w - 1), y: y / (h - 1) });
      }
    }

    const hull = convexHull(boundary);
    if (hull.length < 4) continue;

    // Candidate 1: Circumscribing edge-extension perspective quad (exact for trapezoids & rounded corners)
    const extQuad = extractQuadByEdgeExtension(hull);
    if (extQuad && computeQuadAreaRatio(extQuad) >= 0.12) {
      quads.push(extQuad);

      // Candidate 2: Huber-IRLS straight-line fit on actual boundary pixels (ignores curled corners & bumps)
      const irlsQuad = refineQuadToBoundaryPixels(extQuad, boundary);
      if (irlsQuad && computeQuadAreaRatio(irlsQuad) >= 0.12) {
        quads.push(irlsQuad);
      }
    }

    // Candidate 3: Inscribed vertex-removal quad (helps if a flap protrudes outward)
    const remQuad = extractQuadByVertexRemoval(hull);
    if (remQuad && computeQuadAreaRatio(remQuad) >= 0.12) {
      quads.push(remQuad);
    }
  }

  return quads;
}

/**
 * Fast Gradient-Directed Hough 4-Line Quad Detector (~3ms on 320px grid).
 *
 * Excels where pure luminance thresholding struggles:
 *   - White document sitting on a white desk or touching a white spiral notebook (b1b155c8)
 *   - Heavy specular lamp glare on glossy wood desks matching paper brightness (c8f63747, 3ef03c57, d1c9ac41)
 *   - Colored ID card headers with low luma contrast against a dark desk (0f083878)
 *
 * Computes color+luma Sobel gradients on a 3x3 smoothed image, votes each strong edge pixel
 * directly along its gradient normal into a (theta, rho) accumulator, extracts the top
 * non-maximum-suppressed straight lines, and forms valid perspective 4-line intersections.
 */
function detectHoughLineQuads(
  rArr: Uint8Array,
  gArr: Uint8Array,
  bArr: Uint8Array,
  luma: Uint8Array,
  w: number,
  h: number,
): CornerQuad[] {
  const total = w * h;
  const diag = Math.hypot(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;

  // 5x5 box blur on luma (via O(N) integral) + 3x3 on RGB suppresses fine text/MRZ rows while keeping outer document edges crisp
  const sL = new Float32Array(total);
  const sR = new Float32Array(total);
  const sG = new Float32Array(total);
  const sB = new Float32Array(total);
  const intW = w + 1;
  const intL = new Float64Array(intW * (h + 1));
  for (let y = 0; y < h; y++) {
    let rs = 0;
    const src = y * w,
      dst = (y + 1) * intW,
      prev = y * intW;
    for (let x = 0; x < w; x++) {
      rs += luma[src + x];
      intL[dst + x + 1] = intL[prev + x + 1] + rs;
    }
  }
  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const p = row + x;
      sL[p] =
        (intL[(y + 3) * intW + (x + 3)] -
          intL[(y - 2) * intW + (x + 3)] -
          intL[(y + 3) * intW + (x - 2)] +
          intL[(y - 2) * intW + (x - 2)]) /
        25;
      sR[p] =
        (rArr[p - w - 1] +
          rArr[p - w] +
          rArr[p - w + 1] +
          rArr[p - 1] +
          rArr[p] +
          rArr[p + 1] +
          rArr[p + w - 1] +
          rArr[p + w] +
          rArr[p + w + 1]) /
        9;
      sG[p] =
        (gArr[p - w - 1] +
          gArr[p - w] +
          gArr[p - w + 1] +
          gArr[p - 1] +
          gArr[p] +
          gArr[p + 1] +
          gArr[p + w - 1] +
          gArr[p + w] +
          gArr[p + w + 1]) /
        9;
      sB[p] =
        (bArr[p - w - 1] +
          bArr[p - w] +
          bArr[p - w + 1] +
          bArr[p - 1] +
          bArr[p] +
          bArr[p + 1] +
          bArr[p + w - 1] +
          bArr[p + w] +
          bArr[p + w + 1]) /
        9;
    }
  }

  // Gradient-directed Hough accumulator: theta in [0, pi) -> 90 bins (2 deg), rho in [-diag/2, +diag/2] -> RHO_BINS
  const THETA_BINS = 90;
  const RHO_STEP = 2.5;
  const RHO_HALF = Math.ceil((diag * 0.55) / RHO_STEP);
  const RHO_BINS = RHO_HALF * 2 + 1;
  const acc = new Float32Array(THETA_BINS * RHO_BINS);

  const cosT = new Float32Array(THETA_BINS);
  const sinT = new Float32Array(THETA_BINS);
  for (let ti = 0; ti < THETA_BINS; ti++) {
    const ang = (ti * Math.PI) / THETA_BINS;
    cosT[ti] = Math.cos(ang);
    sinT[ti] = Math.sin(ang);
  }

  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const p = row + x;
      const gxL =
        -sL[p - w - 1] -
        2 * sL[p - 1] -
        sL[p + w - 1] +
        sL[p - w + 1] +
        2 * sL[p + 1] +
        sL[p + w + 1];
      const gyL =
        -sL[p - w - 1] -
        2 * sL[p - w] -
        sL[p - w + 1] +
        sL[p + w - 1] +
        2 * sL[p + w] +
        sL[p + w + 1];
      const magL = Math.hypot(gxL, gyL);

      // Also capture chromatic edges (blue/red ID headers on dark desks!)
      const gxR = -sR[p - 1] + sR[p + 1],
        gyR = -sR[p - w] + sR[p + w];
      const gxG = -sG[p - 1] + sG[p + 1],
        gyG = -sG[p - w] + sG[p + w];
      const gxB = -sB[p - 1] + sB[p + 1],
        gyB = -sB[p - w] + sB[p + w];
      const magC = (Math.hypot(gxR, gyR) + Math.hypot(gxG, gyG) + Math.hypot(gxB, gyB)) * 1.4;

      const mag = Math.max(magL, magC);
      if (mag < 32) continue;

      // Dominant gradient direction (use strongest channel if chromatic edge dominates)
      let gx = gxL,
        gy = gyL;
      if (magC > magL * 1.15) {
        const mR = Math.hypot(gxR, gyR),
          mG = Math.hypot(gxG, gyG),
          mB = Math.hypot(gxB, gyB);
        if (mB >= mR && mB >= mG) {
          gx = gxB;
          gy = gyB;
        } else if (mR >= mG) {
          gx = gxR;
          gy = gyR;
        } else {
          gx = gxG;
          gy = gyG;
        }
      }

      let ang = Math.atan2(gy, gx);
      if (ang < 0) ang += Math.PI;
      if (ang >= Math.PI) ang -= Math.PI;
      const tCenter = Math.round((ang / Math.PI) * THETA_BINS) % THETA_BINS;

      const weight = Math.min(3.0, mag / 55);
      const rx = x - cx,
        ry = y - cy;

      // Vote into tCenter and ±1 neighbor bin for smooth peak formation
      for (let dt = -1; dt <= 1; dt++) {
        const ti = (tCenter + dt + THETA_BINS) % THETA_BINS;
        const rho = rx * cosT[ti] + ry * sinT[ti];
        const ri = Math.round(rho / RHO_STEP) + RHO_HALF;
        if (ri >= 0 && ri < RHO_BINS) {
          acc[ti * RHO_BINS + ri] += dt === 0 ? weight : weight * 0.45;
        }
      }
    }
  }

  // Extract top 16 non-maximum-suppressed lines
  interface HoughLine {
    ti: number;
    theta: number;
    rho: number; // relative to image center (cx, cy)
    cos: number;
    sin: number;
    votes: number;
  }
  const peaks: HoughLine[] = [];
  for (let ti = 0; ti < THETA_BINS; ti++) {
    const base = ti * RHO_BINS;
    for (let ri = 2; ri < RHO_BINS - 2; ri++) {
      const v = acc[base + ri];
      if (v < 18) continue;
      // 3x5 local maximum check
      let isMax = true;
      for (let dt = -1; dt <= 1 && isMax; dt++) {
        const nti = (ti + dt + THETA_BINS) % THETA_BINS;
        const nbase = nti * RHO_BINS;
        for (let dr = -2; dr <= 2; dr++) {
          if (dt === 0 && dr === 0) continue;
          if (acc[nbase + ri + dr] > v) {
            isMax = false;
            break;
          }
        }
      }
      if (!isMax) continue;
      peaks.push({
        ti,
        theta: (ti * Math.PI) / THETA_BINS,
        rho: (ri - RHO_HALF) * RHO_STEP,
        cos: cosT[ti],
        sin: sinT[ti],
        votes: v,
      });
    }
  }

  peaks.sort((a, b) => b.votes - a.votes);
  // Deduplicate close lines with angle-sector diversity (at most 6 lines per 30° sector so one
  // group of text/table lines can never crowd out perpendicular document edges!)
  const sectorCounts = new Uint8Array(6);
  const lines: HoughLine[] = [];
  for (const pk of peaks) {
    if (lines.length >= 24) break;
    const sector = Math.min(5, Math.floor((pk.ti / THETA_BINS) * 6));
    if (sectorCounts[sector] >= 6) continue;
    const tooClose = lines.some((l) => {
      let dAng = Math.abs(l.theta - pk.theta);
      if (dAng > Math.PI * 0.5) dAng = Math.PI - dAng;
      if (dAng > 0.13) return false; // > 7.5 deg apart
      const sameSign = Math.abs(l.theta - pk.theta) <= Math.PI * 0.5;
      const dRho = Math.abs(l.rho - (sameSign ? pk.rho : -pk.rho));
      return dRho < diag * 0.04;
    });
    if (!tooClose) {
      lines.push(pk);
      sectorCounts[sector]++;
    }
  }

  if (lines.length < 4) return [];

  // Intersect two Hough lines (x-cx)*cos + (y-cy)*sin = rho -> normalized [0,1] coords
  const intersect = (a: HoughLine, b: HoughLine): Point | null => {
    const det = a.cos * b.sin - a.sin * b.cos;
    if (Math.abs(det) < 0.25) return null; // avoid near-parallel intersections (< ~14 deg)
    const x = cx + (a.rho * b.sin - b.rho * a.sin) / det;
    const y = cy + (a.cos * b.rho - b.cos * a.rho) / det;
    if (x < -w * 0.08 || x > w * 1.08 || y < -h * 0.08 || y > h * 1.08) return null;
    return { x: clamp01(x / (w - 1)), y: clamp01(y / (h - 1)) };
  };

  // Build valid pairs of roughly-opposite lines (angle diff <= 34 deg, well-separated in rho)
  const pairs: Array<{ a: HoughLine; b: HoughLine; ang: number; votes: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i],
        b = lines[j];
      let dAng = Math.abs(a.theta - b.theta);
      const wrapped = dAng > Math.PI * 0.5;
      if (wrapped) dAng = Math.PI - dAng;
      if (dAng > 0.6) continue; // > 34 deg
      const sep = Math.abs(a.rho - (wrapped ? -b.rho : b.rho));
      if (sep < diag * 0.14) continue;
      pairs.push({ a, b, ang: a.theta, votes: a.votes + b.votes });
    }
  }
  pairs.sort((p, q) => q.votes - p.votes);

  // Combine pairs from roughly perpendicular orientations (40..140 deg apart) -> perspective quads!
  const scoredQuads: Array<{ quad: CornerQuad; votes: number }> = [];
  const maxPairs = Math.min(42, pairs.length);
  for (let p1 = 0; p1 < maxPairs; p1++) {
    for (let p2 = p1 + 1; p2 < maxPairs; p2++) {
      let dAng = Math.abs(pairs[p1].ang - pairs[p2].ang);
      if (dAng > Math.PI * 0.5) dAng = Math.PI - dAng;
      if (dAng < 0.66) continue; // < 38 deg between edge families

      const { a: a1, b: a2 } = pairs[p1];
      const { a: b1, b: b2 } = pairs[p2];
      const c1 = intersect(a1, b1);
      const c2 = intersect(a1, b2);
      const c3 = intersect(a2, b2);
      const c4 = intersect(a2, b1);
      if (!c1 || !c2 || !c3 || !c4) continue;

      const q = orderQuadClockwise([c1, c2, c3, c4]);
      const area = computeQuadAreaRatio(q);
      const rect = computeQuadRectangularity(q);
      if (area < 0.14 || area > 0.9 || rect < 0.5) continue;
      const geom = inspectQuadGeometry(q, w, h);
      if (!geom.convex || geom.minAngle < 42 || geom.maxAngle > 138) continue;
      scoredQuads.push({ quad: q, votes: pairs[p1].votes + pairs[p2].votes });
    }
  }

  scoredQuads.sort((a, b) => b.votes - a.votes);
  return scoredQuads.slice(0, 140).map((item) => item.quad);
}

/**
 * Foreground sheet quad detector — fast (~250-500ms), shadow-invariant, and exact for
 * steeply tilted perspective trapezoids, laminated ID cards, curled paper, and cluttered desks.
 *
 * Generates complementary masks:
 *   A. Raw luma Otsu & strict Otsu (strips bright wood-desk glare)
 *   B. Illumination-plane-corrected luma excess & strict excess (shadow-invariant)
 *   C. Chroma-aware excess & saturation masks (colored NID/ID cards & red/blue headers)
 *   D. Gradient-cut mask (slices bridges between touching bright objects like an ID card on a white notebook!)
 *
 * Extracts true perspective quadrilaterals from the top 3 components of each mask,
 * scores all candidates with photometric 4-edge + corner-purity evaluation, and refines
 * the top candidates with 2-pass RANSAC line-fitting edge snap!
 */
export function detectForegroundSheetQuad(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
): CornerQuad | null {
  const maxGrid = 320;
  const scale = Math.min(1, maxGrid / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));
  const total = w * h;

  // Downsample & extract luma + RGB channels
  const rArr = new Uint8Array(total);
  const gArr = new Uint8Array(total);
  const bArr = new Uint8Array(total);
  const luma = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y / h) * srcH));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / w) * srcW));
      const idx = (sy * srcW + sx) * 4;
      const r = rgba[idx],
        g = rgba[idx + 1],
        b = rgba[idx + 2];
      const p = y * w + x;
      rArr[p] = r;
      gArr[p] = g;
      bArr[p] = b;
      luma[p] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
  }

  // Mask A1, A2, A3 — Raw luma Otsu, Strict Otsu, AND 2-Level Otsu (separates white paper from bright desk glare!)
  const rawOtsu = fgsOtsu(luma);
  const rawThresh = Math.max(55, rawOtsu - 6);
  const rawStrictThresh = Math.min(235, Math.max(70, rawOtsu + 14));
  const rawHiThresh = Math.min(
    242,
    Math.max(rawStrictThresh + 8, Math.round(fgsOtsu(luma, Math.round(rawOtsu)))),
  );
  const rawMask = new Uint8Array(total);
  const rawStrictMask = new Uint8Array(total);
  const rawHiMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    rawMask[i] = luma[i] >= rawThresh ? 1 : 0;
    rawStrictMask[i] = luma[i] >= rawStrictThresh ? 1 : 0;
    rawHiMask[i] = luma[i] >= rawHiThresh ? 1 : 0;
  }

  // Fit bilinear desk illumination planes per channel
  const deskL = fgsEstimateDeskPlane(luma, w, h);
  const deskR = fgsEstimateDeskPlane(rArr, w, h);
  const deskG = fgsEstimateDeskPlane(gArr, w, h);
  const deskB = fgsEstimateDeskPlane(bArr, w, h);

  // Mask B1/B2/B3 — Plane-corrected luma excess (shadow-invariant) & Mask C — Chroma-aware excess
  const lumEx = new Uint8Array(total);
  const chrEx = new Uint8Array(total);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const bg = deskL(x, y);
      const dl = Math.max(0, (luma[p] - bg) * 1.5);
      lumEx[p] = Math.min(255, Math.round(dl));

      const illumScale = Math.min(2, Math.max(0.5, luma[p] / Math.max(15, bg)));
      const chromaShift =
        Math.hypot(
          rArr[p] - deskR(x, y) * illumScale,
          gArr[p] - deskG(x, y) * illumScale,
          bArr[p] - deskB(x, y) * illumScale,
        ) * 0.7;
      chrEx[p] = Math.min(255, Math.round(Math.max(dl, chromaShift + Math.max(-15, dl * 0.4))));
    }
  }

  const lumExOtsu = fgsOtsu(lumEx);
  const lumExThresh = Math.max(22, lumExOtsu - 6);
  const lumExStrictThresh = Math.min(230, Math.max(36, lumExOtsu + 16));
  const lumExHiThresh = Math.min(
    240,
    Math.max(lumExStrictThresh + 10, Math.round(fgsOtsu(lumEx, Math.round(lumExOtsu)))),
  );
  const lumExMask = new Uint8Array(total);
  const lumExStrictMask = new Uint8Array(total);
  const lumExHiMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    lumExMask[i] = lumEx[i] >= lumExThresh ? 1 : 0;
    lumExStrictMask[i] = lumEx[i] >= lumExStrictThresh ? 1 : 0;
    lumExHiMask[i] = lumEx[i] >= lumExHiThresh ? 1 : 0;
  }

  const chrExThresh = Math.max(26, fgsOtsu(chrEx) - 6);
  const chrExMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) chrExMask[i] = chrEx[i] >= chrExThresh ? 1 : 0;

  // Mask D — Saturation-boosted mask & High-Luma + Vivid-Non-Wood-Banner Union:
  //   Unifies bright white card bodies with dark-navy blue or vivid red headers (0f083878, 7382da4c)
  //   while stripping neutral gray desk glare!
  const satArr = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = rArr[i],
      g = gArr[i],
      b = bArr[i];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    satArr[i] = luma[i] > 32 ? Math.min(255, chroma * 3.5 + Math.max(0, luma[i] - 95)) : 0;
  }
  const satThresh = Math.max(18, fgsOtsu(satArr) - 4);
  const satMask = new Uint8Array(total);
  const rawOrSatMask = new Uint8Array(total);
  const hiOrBannerMask = new Uint8Array(total);
  // Also compute an 80th-percentile luminance threshold to cleanly strip medium-bright gray desk glare
  // while keeping crisp white card bodies + vivid blue/red banners unified (e.g. 0f083878!)
  const lumaHist = new Uint32Array(256);
  for (let i = 0; i < total; i++) lumaHist[luma[i]]++;
  let p78Thresh = 185;
  let accCnt = 0;
  for (let v = 0; v < 256; v++) {
    accCnt += lumaHist[v];
    if (accCnt >= total * 0.72) {
      p78Thresh = Math.max(178, v);
      break;
    }
  }
  const hiBannerTightMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = rArr[i],
      g = gArr[i],
      b = bArr[i];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const isVividBanner =
      luma[i] >= 32 && (b - r >= 22 || g - r >= 22 || (r - g >= 40 && r - b >= 40));
    satMask[i] = satArr[i] >= satThresh ? 1 : 0;
    rawOrSatMask[i] = rawMask[i] || satMask[i] || (chroma >= 36 && luma[i] >= 32) ? 1 : 0;
    hiOrBannerMask[i] = rawHiMask[i] || isVividBanner ? 1 : 0;
    hiBannerTightMask[i] = luma[i] >= p78Thresh || isVividBanner ? 1 : 0;
  }

  // Mask E — Intersection of raw + luma-excess (tight core — strips both glare and shadow bleed)
  const intersectMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) intersectMask[i] = rawMask[i] && lumExMask[i] ? 1 : 0;

  // Mask F1, F2, F3 — Seam-Cut & Pure Chromaticity Masks (ZERO closeRadius so physical cuts stay open!):
  //   1. Pure chromaticity-distance mask: invariant to specular intensity glare on wood desks AND
  //      catches dark-blue/red document headers (0f083878) as one unified document!
  //   2. 5x5 smoothed gradient-cut mask: dissolves fine text/notebook lines while slicing crisp
  //      card rims & paper boundaries away from glare or adjacent notebooks (c8f63747, b1b155c8, d1c9ac41)!
  //   3. Dark-valley seam-cut mask: removes local dark crease pixels along overlapping card rims!
  const borderNrs: number[] = [];
  const borderNgs: number[] = [];
  const borderNbs: number[] = [];
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      if (x > w * 0.12 && x < w * 0.88 && y > h * 0.12 && y < h * 0.88) continue;
      const p = y * w + x;
      const sum = rArr[p] + gArr[p] + bArr[p] + 1;
      borderNrs.push(rArr[p] / sum);
      borderNgs.push(gArr[p] / sum);
      borderNbs.push(bArr[p] / sum);
    }
  }
  borderNrs.sort((a, b) => a - b);
  borderNgs.sort((a, b) => a - b);
  borderNbs.sort((a, b) => a - b);
  const bMid = Math.floor(borderNrs.length / 2);
  const deskNr = borderNrs[bMid] ?? 0.35;
  const deskNg = borderNgs[bMid] ?? 0.33;
  const deskNb = borderNbs[bMid] ?? 0.32;

  const chromDistArr = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const sum = rArr[i] + gArr[i] + bArr[i] + 1;
    const d =
      Math.abs(rArr[i] / sum - deskNr) +
      Math.abs(gArr[i] / sum - deskNg) +
      Math.abs(bArr[i] / sum - deskNb);
    chromDistArr[i] = Math.min(255, Math.round(d * 600));
  }
  const chromDistThresh = Math.max(18, fgsOtsu(chromDistArr) - 4);
  const pureChromaMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) pureChromaMask[i] = chromDistArr[i] >= chromDistThresh ? 1 : 0;

  // Fast 5x5 box-smoothed luma via 2D integral image (O(N))
  const intW = w + 1;
  const integ = new Float64Array(intW * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const srcRow = y * w;
    const dstRow = (y + 1) * intW;
    const prevRow = y * intW;
    for (let x = 0; x < w; x++) {
      rowSum += luma[srcRow + x];
      integ[dstRow + x + 1] = integ[prevRow + x + 1] + rowSum;
    }
  }
  const boxMean = (x: number, y: number, r: number): number => {
    const x0 = Math.max(0, x - r),
      y0 = Math.max(0, y - r);
    const x1 = Math.min(w - 1, x + r),
      y1 = Math.min(h - 1, y + r);
    const sum =
      integ[(y1 + 1) * intW + (x1 + 1)] -
      integ[y0 * intW + (x1 + 1)] -
      integ[(y1 + 1) * intW + x0] +
      integ[y0 * intW + x0];
    return sum / ((x1 - x0 + 1) * (y1 - y0 + 1));
  };

  const smooth5 = new Float32Array(total);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) smooth5[y * w + x] = boxMean(x, y, 2);
  }

  const gradCutRawMask = new Uint8Array(total);
  const gradCutLumExMask = new Uint8Array(total);
  const valleyCutMask = new Uint8Array(total);
  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const p = row + x;
      if (!rawMask[p] && !lumExMask[p]) continue;
      const gx =
        -smooth5[p - w - 1] -
        2 * smooth5[p - 1] -
        smooth5[p + w - 1] +
        smooth5[p - w + 1] +
        2 * smooth5[p + 1] +
        smooth5[p + w + 1];
      const gy =
        -smooth5[p - w - 1] -
        2 * smooth5[p - w] -
        smooth5[p - w + 1] +
        smooth5[p + w - 1] +
        2 * smooth5[p + w] +
        smooth5[p + w + 1];
      const gmag = Math.abs(gx) + Math.abs(gy);
      if (rawMask[p] && gmag < 52) gradCutRawMask[p] = 1;
      if (lumExMask[p] && gmag < 56) gradCutLumExMask[p] = 1;
      // Dark-valley seam cut: keeps bright card pixels intact while slicing dark drop-shadow creases
      const localM = boxMean(x, y, 5);
      if (rawMask[p] && luma[p] >= localM - 6 && gmag < 72) valleyCutMask[p] = 1;
    }
  }

  // Evaluate curated mask × morph combinations (seam-cut masks use close=0 so cuts NEVER re-bridge!)
  const configs: Array<{ mask: Uint8Array; preErodes: number[]; closes: number[] }> = [
    { mask: rawMask, preErodes: [0, 2, 4], closes: [2, 5] },
    { mask: rawStrictMask, preErodes: [0, 2], closes: [2, 5] },
    { mask: rawHiMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: lumExMask, preErodes: [0, 2, 4], closes: [2, 5] },
    { mask: lumExStrictMask, preErodes: [0, 2], closes: [2, 5] },
    { mask: lumExHiMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: chrExMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: pureChromaMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: satMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: rawOrSatMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: hiOrBannerMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: hiBannerTightMask, preErodes: [0, 2], closes: [3, 6] },
    { mask: intersectMask, preErodes: [0, 3], closes: [2, 5] },
    { mask: gradCutRawMask, preErodes: [0, 1], closes: [0] },
    { mask: gradCutLumExMask, preErodes: [0, 1], closes: [0] },
    { mask: valleyCutMask, preErodes: [0], closes: [0] },
  ];

  // Keep the top 5 diverse candidates so RANSAC edge-snapping can refine each and pick the true winner
  const topCandidates: Array<{ quad: CornerQuad; score: number }> = [];
  const pushCandidate = (quad: CornerQuad, score: number) => {
    if (score <= 0) return;
    // Deduplicate near-identical quads
    for (let i = 0; i < topCandidates.length; i++) {
      const c = topCandidates[i].quad;
      const diff =
        dist(c.topLeft, quad.topLeft) +
        dist(c.topRight, quad.topRight) +
        dist(c.bottomRight, quad.bottomRight) +
        dist(c.bottomLeft, quad.bottomLeft);
      if (diff < 0.04) {
        if (score > topCandidates[i].score) topCandidates[i] = { quad, score };
        return;
      }
    }
    topCandidates.push({ quad, score });
    topCandidates.sort((a, b) => b.score - a.score);
    if (topCandidates.length > 5) topCandidates.pop();
  };

  for (const cfg of configs) {
    for (const preErode of cfg.preErodes) {
      for (const cr of cfg.closes) {
        const quads = fgsExtractQuads(cfg.mask, w, h, cr, preErode);
        for (const q of quads) {
          const s = evaluateQuadQuality(rgba, srcW, srcH, q);
          pushCandidate(q, s);
        }
      }
    }
  }

  // Also run fast Gradient-Directed Hough 4-Line detector to catch white-on-white,
  // card-on-notebook, and heavy-glare documents where intensity masks merge objects!
  const houghQuads = detectHoughLineQuads(rArr, gArr, bArr, luma, w, h);
  for (const q of houghQuads) {
    const s = evaluateQuadQuality(rgba, srcW, srcH, q);
    pushCandidate(q, s);
  }

  if (!topCandidates.length) return null;

  // Refine top candidates with 2-pass RANSAC line-fitting gradient snap and pick the overall highest-scoring quad
  let bestQuad = topCandidates[0].quad;
  let bestScore = topCandidates[0].score;

  for (const cand of topCandidates) {
    const snapped = snapQuadEdgesToGradient(rgba, srcW, srcH, cand.quad);
    const snapScore = evaluateQuadQuality(rgba, srcW, srcH, snapped);
    if (snapScore > bestScore) {
      bestScore = snapScore;
      bestQuad = snapped;
    }
  }

  // Post-refinement boundary probe:
  //   1. If an edge accidentally stopped at an interior header/table divider, probe shifting that edge
  //      outward (6%, 12%, 18%, 25%) + RANSAC snap to recover the full document (0f083878, b1b155c8, 7382da4c)!
  //   2. If an edge is pinned on the image frame border (glare leak like d1c9ac41), probe pulling it
  //      inward (-6%, -12%, -18%, -24%) + RANSAC snap to lock onto the true document border!
  //   Each probe is ONLY adopted if photometric `evaluateQuadQuality` strictly improves!
  const shiftSingleEdge = (
    q: CornerQuad,
    edgeIdx: number,
    fracOfDiag: number,
  ): CornerQuad | null => {
    const pts = [{ ...q.topLeft }, { ...q.topRight }, { ...q.bottomRight }, { ...q.bottomLeft }];
    const i1 = edgeIdx;
    const i2 = (edgeIdx + 1) % 4;
    const p1 = pts[i1],
      p2 = pts[i2];
    const prev = pts[(edgeIdx + 3) % 4];
    const next = pts[(edgeIdx + 2) % 4];
    const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) * 0.25;
    const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) * 0.25;

    // Outward normal of edge (p1 -> p2) in normalized coordinates
    const ex = p2.x - p1.x,
      ey = p2.y - p1.y;
    const elen = Math.hypot(ex, ey) || 1e-4;
    let nx = -ey / elen,
      ny = ex / elen;
    if (nx * ((p1.x + p2.x) * 0.5 - cx) + ny * ((p1.y + p2.y) * 0.5 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }

    // Shift edge line parallel by `fracOfDiag` along outward normal, then re-intersect with adjacent side lines
    // so perspective taper is preserved!
    const spx = (p1.x + p2.x) * 0.5 + nx * fracOfDiag;
    const spy = (p1.y + p2.y) * 0.5 + ny * fracOfDiag;
    const sdx = ex / elen,
      sdy = ey / elen;

    const intersectRay = (a: Point, b: Point): Point | null => {
      const rx = b.x - a.x,
        ry = b.y - a.y;
      const denom = rx * sdy - ry * sdx;
      if (Math.abs(denom) < 1e-6) return null;
      const t = ((spx - a.x) * sdy - (spy - a.y) * sdx) / denom;
      const ix = a.x + t * rx,
        iy = a.y + t * ry;
      if (ix < -0.02 || ix > 1.02 || iy < -0.02 || iy > 1.02) return null;
      return { x: clamp01(ix), y: clamp01(iy) };
    };

    const np1 = intersectRay(prev, p1);
    const np2 = intersectRay(next, p2);
    if (!np1 || !np2) return null;
    pts[i1] = np1;
    pts[i2] = np2;
    return orderQuadClockwise(pts);
  };

  // Only run boundary probes when the best quad isn't already near-perfect (saves time on crisp scenes!)
  // Probe top 2 distinct candidates (with snapshot baseQuad so earlier shifts don't corrupt later shift distances!)
  if (bestScore < 155) {
    const probeSeeds: CornerQuad[] = [bestQuad];
    for (const c of topCandidates) {
      if (probeSeeds.length >= 2) break;
      const diff =
        dist(c.quad.topLeft, bestQuad.topLeft) +
        dist(c.quad.topRight, bestQuad.topRight) +
        dist(c.quad.bottomRight, bestQuad.bottomRight) +
        dist(c.quad.bottomLeft, bestQuad.bottomLeft);
      if (diff >= 0.08) probeSeeds.push(c.quad);
    }

    for (const seed of probeSeeds) {
      let curBest = seed;
      for (let ei = 0; ei < 4; ei++) {
        const baseQuad = curBest;
        const pts = [
          baseQuad.topLeft,
          baseQuad.topRight,
          baseQuad.bottomRight,
          baseQuad.bottomLeft,
        ];
        const p1 = pts[ei],
          p2 = pts[(ei + 1) % 4];
        const touchesFrame =
          p1.x < 0.015 ||
          p1.x > 0.985 ||
          p1.y < 0.015 ||
          p1.y > 0.985 ||
          p2.x < 0.015 ||
          p2.x > 0.985 ||
          p2.y < 0.015 ||
          p2.y > 0.985;

        const shifts = touchesFrame
          ? [-0.06, -0.12, -0.18, -0.24, 0.08, 0.16, 0.25]
          : [0.06, 0.12, 0.19, 0.28, 0.42];

        for (const sh of shifts) {
          const shifted = shiftSingleEdge(baseQuad, ei, sh);
          if (!shifted) continue;
          const shScore = evaluateQuadQuality(rgba, srcW, srcH, shifted);
          if (shScore > bestScore + 2) {
            bestScore = shScore;
            bestQuad = shifted;
            curBest = shifted;
          }
          const snapped = snapQuadEdgesToGradient(rgba, srcW, srcH, shifted);
          const snapScore = evaluateQuadQuality(rgba, srcW, srcH, snapped);
          if (snapScore > bestScore + 2) {
            bestScore = snapScore;
            bestQuad = snapped;
            curBest = snapped;
          }
        }
      }
    }
  }

  return bestQuad;
}

// ---------------------------------------------------------------------------
// CamScanner-Style RANSAC Line-Fitting Edge-Gradient Corner Snap (2-Pass)
// ---------------------------------------------------------------------------

/**
 * Refines a coarse quad by detecting full-resolution paper→desk boundary points along
 * 44 perpendicular strips on each of the 4 sides, fitting a RANSAC + weighted least-squares
 * straight line (both position AND rotation angle!) to each side, and intersecting the 4 lines.
 *
 * Key properties:
 *  - Correct inward Sobel sign: gradient points dark→bright (inward into paper), so
 *    `-(gx*nx + gy*ny) > 0` matches true bright-paper → dark-desk boundaries!
 *  - Wide region contrast check (`±5px` and `±10px`) rejects thin printed lines, table borders,
 *    and text strokes where both sides are bright white paper.
 *  - RANSAC line fitting rotates AND translates each edge simultaneously, fixing perspective
 *    tilt errors while ignoring curled corners, staples, shadows, or nearby pens.
 */
export function snapQuadEdgesToGradient(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  quad: CornerQuad,
  searchPx?: number,
): CornerQuad {
  const minDim = Math.min(srcW, srcH);

  const getLuma = (x: number, y: number): number => {
    const xi = Math.max(0, Math.min(srcW - 1, Math.round(x)));
    const yi = Math.max(0, Math.min(srcH - 1, Math.round(y)));
    const idx = (yi * srcW + xi) * 4;
    return 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  };

  const getRgb = (x: number, y: number): [number, number, number] => {
    const xi = Math.max(0, Math.min(srcW - 1, Math.round(x)));
    const yi = Math.max(0, Math.min(srcH - 1, Math.round(y)));
    const idx = (yi * srcW + xi) * 4;
    return [rgba[idx], rgba[idx + 1], rgba[idx + 2]];
  };

  // Sobel gradient [gx, gy] pointing in direction of INCREASING luminance (dark → bright)
  const getSobelXY = (x: number, y: number): [number, number] => {
    const gx =
      -getLuma(x - 1, y - 1) -
      2 * getLuma(x - 1, y) -
      getLuma(x - 1, y + 1) +
      getLuma(x + 1, y - 1) +
      2 * getLuma(x + 1, y) +
      getLuma(x + 1, y + 1);
    const gy =
      -getLuma(x - 1, y - 1) -
      2 * getLuma(x, y - 1) -
      getLuma(x + 1, y - 1) +
      getLuma(x - 1, y + 1) +
      2 * getLuma(x, y + 1) +
      getLuma(x + 1, y + 1);
    return [gx, gy];
  };

  /** Fits d(s) = a + b*s via deterministic RANSAC + weighted least-squares on inliers. */
  function fitEdgeLineRansac(
    pts: Array<{ s: number; d: number; w: number }>,
    elen: number,
    maxSlope: number,
    inlierTol: number,
  ): { a: number; b: number; inlierCount: number } | null {
    const n = pts.length;
    if (n < 8) return null;

    // Subsample evenly if many points so pair checks stay super fast (< 200 pairs)
    const step = n > 22 ? Math.ceil(n / 22) : 1;
    const minSepS = elen * 0.22;

    let bestA = 0;
    let bestB = 0;
    let bestWeight = -1;
    let bestCount = 0;

    for (let i = 0; i < n; i += step) {
      for (let j = i + step; j < n; j += step) {
        const ds = pts[j].s - pts[i].s;
        if (Math.abs(ds) < minSepS) continue;
        const b = (pts[j].d - pts[i].d) / ds;
        if (Math.abs(b) > maxSlope) continue;
        const a = pts[i].d - b * pts[i].s;

        let wSum = 0;
        let cnt = 0;
        for (let k = 0; k < n; k++) {
          const err = Math.abs(pts[k].d - (a + b * pts[k].s));
          if (err <= inlierTol) {
            wSum += pts[k].w * (1 - 0.3 * (err / inlierTol));
            cnt++;
          }
        }
        if (wSum > bestWeight) {
          bestWeight = wSum;
          bestA = a;
          bestB = b;
          bestCount = cnt;
        }
      }
    }

    if (bestCount < Math.max(6, Math.floor(n * 0.35))) return null;

    // Refine (a, b) via weighted least squares on the RANSAC inliers
    let sw = 0,
      ss = 0,
      sd = 0,
      sss = 0,
      ssd = 0;
    for (let k = 0; k < n; k++) {
      const err = Math.abs(pts[k].d - (bestA + bestB * pts[k].s));
      if (err > inlierTol) continue;
      const wi = pts[k].w;
      sw += wi;
      ss += wi * pts[k].s;
      sd += wi * pts[k].d;
      sss += wi * pts[k].s * pts[k].s;
      ssd += wi * pts[k].s * pts[k].d;
    }

    const det = sw * sss - ss * ss;
    if (Math.abs(det) < 1e-6) return { a: bestA, b: bestB, inlierCount: bestCount };
    const a = (sd * sss - ss * ssd) / det;
    const b = Math.max(-maxSlope, Math.min(maxSlope, (sw * ssd - ss * sd) / det));
    return { a, b, inlierCount: bestCount };
  }

  function snapPass(
    inputQuad: CornerQuad,
    searchRadius: number,
    maxSlope: number,
    inlierTol: number,
  ): CornerQuad {
    const sr = Math.max(6, Math.round(searchRadius));
    const corners = [
      inputQuad.topLeft,
      inputQuad.topRight,
      inputQuad.bottomRight,
      inputQuad.bottomLeft,
    ];
    const qcx = (corners[0].x + corners[1].x + corners[2].x + corners[3].x) * 0.25 * srcW;
    const qcy = (corners[0].y + corners[1].y + corners[2].y + corners[3].y) * 0.25 * srcH;

    const fittedLines: Array<{ px: number; py: number; dx: number; dy: number }> = [];
    const regionStep1 = Math.max(4, Math.round(minDim * 0.006));
    const regionStep2 = Math.max(8, Math.round(minDim * 0.014));

    for (let ei = 0; ei < 4; ei++) {
      const p1 = corners[ei];
      const p2 = corners[(ei + 1) % 4];
      const x1 = p1.x * srcW,
        y1 = p1.y * srcH;
      const x2 = p2.x * srcW,
        y2 = p2.y * srcH;
      const ex = x2 - x1,
        ey = y2 - y1;
      const elen = Math.hypot(ex, ey) || 1;
      const tx = ex / elen,
        ty = ey / elen;

      // Outward normal pointing away from document center
      let nx = -ty,
        ny = tx;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      if (nx * (mx - qcx) + ny * (my - qcy) < 0) {
        nx = -nx;
        ny = -ny;
      }

      // Sample 44 perpendicular strips skipping extreme 8% rounded-corner tips
      const N = 44;
      const stripHits: Array<{ s: number; d: number; w: number }> = [];

      for (let si = 0; si < N; si++) {
        const t = 0.08 + (si / (N - 1)) * 0.84;
        const s = (t - 0.5) * elen;
        const sx = x1 + ex * t;
        const sy = y1 + ey * t;

        let bestScore = 0;
        let bestD = 0;

        for (let d = -sr; d <= sr; d++) {
          const px = sx + d * nx;
          const py = sy + d * ny;
          if (px < 2 || px >= srcW - 2 || py < 2 || py >= srcH - 2) continue;

          const [gx, gy] = getSobelXY(px, py);
          const gradMag = Math.hypot(gx, gy);
          if (gradMag < 18) continue;

          // Sobel points dark → bright. For a bright-paper (inward) to dark-desk (outward) edge,
          // the gradient points INWARD (-nx, -ny), so `-(gx*nx + gy*ny) / gradMag` is POSITIVE!
          const inwardDot = -(gx * nx + gy * ny) / gradMag;
          const absDot = Math.abs(inwardDot);
          if (absDot < 0.45) continue;

          // Verify true region boundary (not a thin printed line or table border inside white paper!)
          const inL =
            0.55 * getLuma(px - nx * regionStep1, py - ny * regionStep1) +
            0.45 * getLuma(px - nx * regionStep2, py - ny * regionStep2);
          const outL =
            0.55 * getLuma(px + nx * regionStep1, py + ny * regionStep1) +
            0.45 * getLuma(px + nx * regionStep2, py + ny * regionStep2);
          const lumaStep = inL - outL;

          let boundaryStrength = 0;
          if (inwardDot >= 0.45 && lumaStep >= 14) {
            boundaryStrength = gradMag * inwardDot * Math.min(1.5, lumaStep / 45);
          } else {
            // Support colored document borders on neutral gray desks (e.g., NID / passport borders)
            const inRgb = getRgb(px - nx * regionStep1, py - ny * regionStep1);
            const outRgb = getRgb(px + nx * regionStep1, py + ny * regionStep1);
            const rgbDist =
              Math.abs(inRgb[0] - outRgb[0]) +
              Math.abs(inRgb[1] - outRgb[1]) +
              Math.abs(inRgb[2] - outRgb[2]);
            if (rgbDist >= 42 && inL >= 75 && lumaStep >= -8) {
              boundaryStrength = gradMag * absDot * 0.75 * Math.min(1.3, rgbDist / 120);
            }
          }

          if (boundaryStrength <= 0) continue;

          // Gentle proximity weight keeps snap on the nearest true paper boundary (avoids jumping to pens)
          const prox = 1.0 - 0.28 * (Math.abs(d) / sr);
          const score = boundaryStrength * prox;
          if (score > bestScore) {
            bestScore = score;
            bestD = d;
          }
        }

        if (bestScore >= 16) {
          stripHits.push({ s, d: bestD, w: Math.min(4, bestScore / 60) });
        }
      }

      const fit = fitEdgeLineRansac(stripHits, elen, maxSlope, inlierTol);
      if (fit) {
        const clampedA = Math.max(-sr * 0.9, Math.min(sr * 0.75, fit.a));
        const px = mx + clampedA * nx;
        const py = my + clampedA * ny;
        const ldx = tx + fit.b * nx;
        const ldy = ty + fit.b * ny;
        const llen = Math.hypot(ldx, ldy) || 1;
        fittedLines.push({ px, py, dx: ldx / llen, dy: ldy / llen });
      } else {
        fittedLines.push({ px: mx, py: my, dx: tx, dy: ty });
      }
    }

    // Intersect adjacent fitted lines to compute refined corners
    const newCorners: Point[] = [];
    for (let ei = 0; ei < 4; ei++) {
      const l1 = fittedLines[ei];
      const l2 = fittedLines[(ei + 1) % 4];
      const denom = l1.dx * l2.dy - l1.dy * l2.dx;
      if (Math.abs(denom) < 1e-6) {
        newCorners.push(corners[(ei + 1) % 4]);
        continue;
      }
      const rx = l2.px - l1.px,
        ry = l2.py - l1.py;
      const t = (rx * l2.dy - ry * l2.dx) / denom;
      newCorners.push({
        x: clamp01((l1.px + t * l1.dx) / srcW),
        y: clamp01((l1.py + t * l1.dy) / srcH),
      });
    }

    const result = orderQuadClockwise(newCorners);

    // Safety checks: reject degenerate or wildly drifted snaps
    const origArea = computeQuadAreaRatio(inputQuad);
    const snapArea = computeQuadAreaRatio(result);
    const snapRect = computeQuadRectangularity(result);
    if (
      snapArea < 0.1 ||
      snapRect < 0.42 ||
      snapArea < origArea * 0.55 ||
      snapArea > origArea * 1.25
    ) {
      return inputQuad;
    }

    const origCorners = [
      inputQuad.topLeft,
      inputQuad.topRight,
      inputQuad.bottomRight,
      inputQuad.bottomLeft,
    ];
    const snapCorners = [result.topLeft, result.topRight, result.bottomRight, result.bottomLeft];
    const maxCornerDrift = Math.max(
      ...origCorners.map((o, i) =>
        Math.hypot((o.x - snapCorners[i].x) * srcW, (o.y - snapCorners[i].y) * srcH),
      ),
    );
    if (maxCornerDrift > sr * 2.4) return inputQuad;

    return result;
  }

  // Pass 1: Coarse RANSAC line snap (4.5% of minDim by default, allows ±12° tilt correction)
  const coarseRadius = searchPx && searchPx > 0 ? searchPx : minDim * 0.045;
  const pass1 = snapPass(quad, coarseRadius, 0.22, Math.max(2.5, minDim * 0.004));
  // Pass 2: Fine RANSAC sub-pixel snap (1.4% of minDim, allows ±6° micro-rotation)
  const pass2 = snapPass(pass1, minDim * 0.014, 0.1, Math.max(1.5, minDim * 0.002));

  return pass2;
}

/**
 * Detects and repairs a single corner blown outward by bright light glare / white surface reflections,
 * while preserving genuine symmetrical perspective tilts (trapezoids).
 */
export function refineGlareOutlierCorner(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  quad: CornerQuad,
): { quad: CornerQuad; repairedCorner: keyof CornerQuad | null } {
  const keys: Array<keyof CornerQuad> = ["topLeft", "topRight", "bottomRight", "bottomLeft"];
  const diag = (dist(quad.topLeft, quad.bottomRight) + dist(quad.topRight, quad.bottomLeft)) / 2;
  const areaBefore = computeQuadAreaRatio(quad);
  if (diag < 0.05 || areaBefore < 0.14) return { quad, repairedCorner: null };

  const rectBefore = computeQuadRectangularity(quad);

  for (let i = 0; i < 4; i++) {
    const key = keys[i];
    const prevKey = keys[(i + 3) % 4];
    const nextKey = keys[(i + 1) % 4];
    const oppKey = keys[(i + 2) % 4];

    const c = quad[key];
    const prev = quad[prevKey];
    const next = quad[nextKey];
    const opp = quad[oppKey];

    const ratioPrev = dist(c, prev) / Math.max(0.01, dist(next, opp));
    const ratioNext = dist(c, next) / Math.max(0.01, dist(prev, opp));
    const pExp = {
      x: prev.x + next.x - opp.x,
      y: prev.y + next.y - opp.y,
    };
    const drift = dist(c, pExp) / diag;

    const isAsymmetricOutlier =
      drift > 0.065 &&
      ((ratioPrev > 1.12 && ratioNext > 1.04) || (ratioNext > 1.12 && ratioPrev > 1.04));

    if (!isAsymmetricOutlier) continue;

    const vFromPrev = { x: pExp.x - prev.x, y: pExp.y - prev.y };
    const lenPrev = Math.hypot(vFromPrev.x, vFromPrev.y) || 0.1;
    const uPrev = { x: vFromPrev.x / lenPrev, y: vFromPrev.y / lenPrev };

    const vFromNext = { x: pExp.x - next.x, y: pExp.y - next.y };
    const lenNext = Math.hypot(vFromNext.x, vFromNext.y) || 0.1;
    const uNext = { x: vFromNext.x / lenNext, y: vFromNext.y / lenNext };

    let bestShiftA = 0;
    let bestScoreA = -Infinity;
    for (let s = -0.02; s <= 0.06; s += 0.01) {
      const cand = {
        x: pExp.x + uPrev.x * s * lenPrev,
        y: pExp.y + uPrev.y * s * lenPrev,
      };
      const score = edgeContrastAlongSegment(data, w, h, next, cand) - Math.abs(s) * 25;
      if (score > bestScoreA) {
        bestScoreA = score;
        bestShiftA = s;
      }
    }

    let bestShiftB = 0;
    let bestScoreB = -Infinity;
    for (let s = -0.02; s <= 0.06; s += 0.01) {
      const cand = {
        x: pExp.x + uNext.x * s * lenNext,
        y: pExp.y + uNext.y * s * lenNext,
      };
      const score = edgeContrastAlongSegment(data, w, h, prev, cand) - Math.abs(s) * 25;
      if (score > bestScoreB) {
        bestScoreB = score;
        bestShiftB = s;
      }
    }

    const refinedPoint = {
      x: clamp01(pExp.x + uPrev.x * bestShiftA * lenPrev + uNext.x * bestShiftB * lenNext),
      y: clamp01(pExp.y + uPrev.y * bestShiftA * lenPrev + uNext.y * bestShiftB * lenNext),
    };
    const nextQuad = { ...quad, [key]: refinedPoint };
    const rectAfter = computeQuadRectangularity(nextQuad);
    const areaAfter = computeQuadAreaRatio(nextQuad);

    if (rectAfter > rectBefore + 0.05 && areaAfter >= Math.max(0.14, areaBefore * 0.58)) {
      return { quad: nextQuad, repairedCorner: key };
    }
  }

  return { quad, repairedCorner: null };
}

interface MlDetectResponse {
  success: boolean;
  corners: CornerPoints | null;
  confidence?: number | null;
  score?: number | null;
}

/**
 * Dynamically loads Scanic WASM (or static-served ML detector) to detect document corners
 * and automatically repairs single-corner glare skew using parallelogram geometry + edge contrast.
 */
export async function detectCornersWithScanic(
  canvas: HTMLCanvasElement,
  detector: ScanicDetectorKind = "classical",
): Promise<CornerDetectionResult> {
  try {
    let result: MlDetectResponse;

    if (detector === "ml") {
      const mlModule = await import("./vendor/scanic-mlDetector.js");
      result = await mlModule.detectDocumentMl(canvas, {
        assetBaseUrl: getRectifyAssetsBaseUrl(),
        modelFetchTimeoutMs: 8000,
      });
    } else {
      const { scanDocument } = await import("./vendor/scanic-classical.js");
      result = await scanDocument(canvas, {
        mode: "detect",
        detector: "classical",
        maxProcessingDimension: 1000,
        minDetectionConfidence: 0.3,
        minDocumentCoverageRatio: 0.16,
        maxDocumentAspectRatio: 3.5,
      });
    }

    if (result.success && result.corners) {
      const { topLeft, topRight, bottomRight, bottomLeft } = result.corners;
      let normalized = orderQuadClockwise([
        { x: topLeft.x / canvas.width, y: topLeft.y / canvas.height },
        { x: topRight.x / canvas.width, y: topRight.y / canvas.height },
        { x: bottomRight.x / canvas.width, y: bottomRight.y / canvas.height },
        { x: bottomLeft.x / canvas.width, y: bottomLeft.y / canvas.height },
      ]);

      // Reject tiny false detections (e.g. light reflections / small strips)
      const detectedArea = computeQuadAreaRatio(normalized);
      if (detectedArea < 0.14) {
        return {
          quad: { ...DEFAULT_INSET_QUAD },
          confidence: 0,
          detected: false,
          detector: "fallback",
          repairedCorner: null,
          qualityScore: 0,
        };
      }

      let repairedCorner: keyof CornerQuad | null = null;
      let qualityScore = (result.confidence ?? 0.75) * 60;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const baseScore = evaluateQuadQuality(
          imgData.data,
          canvas.width,
          canvas.height,
          normalized,
          result.confidence ?? 0.75,
        );
        qualityScore = baseScore;

        // Only adopt glare-outlier repair if it strictly improves photometric quality
        const refined = refineGlareOutlierCorner(
          imgData.data,
          canvas.width,
          canvas.height,
          normalized,
        );
        if (refined.repairedCorner) {
          const refScore = evaluateQuadQuality(
            imgData.data,
            canvas.width,
            canvas.height,
            refined.quad,
            result.confidence ?? 0.75,
          );
          if (refScore > qualityScore + 4) {
            normalized = refined.quad;
            repairedCorner = refined.repairedCorner;
            qualityScore = refScore;
          }
        }

        // Apply RANSAC line-fitting edge snap to Scanic results when it improves edge alignment
        const snapped = snapQuadEdgesToGradient(
          imgData.data,
          canvas.width,
          canvas.height,
          normalized,
        );
        const snapScore = evaluateQuadQuality(
          imgData.data,
          canvas.width,
          canvas.height,
          snapped,
          result.confidence ?? 0.75,
        );
        if (snapScore > qualityScore) {
          normalized = snapped;
          qualityScore = snapScore;
        }
      }

      return {
        quad: normalized,
        confidence: result.confidence ?? 0.75,
        detected: true,
        detector: detector === "ml" ? "ml" : "classical",
        repairedCorner,
        qualityScore,
      };
    }
  } catch (err) {
    console.warn("[Scanic Corner Detection Fallback]:", err);
  }

  return {
    quad: { ...DEFAULT_INSET_QUAD },
    confidence: 0,
    detected: false,
    detector: "fallback",
    repairedCorner: null,
    qualityScore: 0,
  };
}

/**
 * Runs both fast local detectors (Scanic Classical + Foreground Sheet Segmentation)
 * and selects whichever achieves stronger true 4-edge photometric alignment.
 */
export async function detectLocalBestQuad(
  canvas: HTMLCanvasElement,
): Promise<CornerDetectionResult> {
  const classical = await detectCornersWithScanic(canvas, "classical");
  const ctx = canvas.getContext("2d");
  if (!ctx) return classical;

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const fgRaw = detectForegroundSheetQuad(imgData.data, canvas.width, canvas.height);

  if (!fgRaw) {
    return classical;
  }

  let fgQuad = fgRaw;
  let fgRepaired: keyof CornerQuad | null = null;
  let fgScore = evaluateQuadQuality(imgData.data, canvas.width, canvas.height, fgQuad, 0.85);

  // Only adopt glare-outlier repair if it genuinely improves photometric quality (never bend a valid trapezoid!)
  const fgGlare = refineGlareOutlierCorner(imgData.data, canvas.width, canvas.height, fgQuad);
  if (fgGlare.repairedCorner) {
    const glareScore = evaluateQuadQuality(
      imgData.data,
      canvas.width,
      canvas.height,
      fgGlare.quad,
      0.85,
    );
    if (glareScore > fgScore + 5) {
      fgQuad = fgGlare.quad;
      fgRepaired = fgGlare.repairedCorner;
      fgScore = glareScore;
    }
  }

  // Prefer foreground unless Scanic classical achieves a genuinely stronger photometric fit (+8 pts)
  if (!classical.detected || fgScore >= classical.qualityScore - 8) {
    return {
      quad: fgQuad,
      confidence: 0.85,
      detected: true,
      detector: "foreground",
      repairedCorner: fgRepaired,
      qualityScore: fgScore,
    };
  }

  return classical;
}

/**
 * Solves an 8x8 linear system via Gaussian elimination with partial pivoting
 * to compute the 3x3 projective homography matrix mapping `src` points -> `dst` points.
 */
export function solveHomography(
  src: [Point, Point, Point, Point],
  dst: [Point, Point, Point, Point],
): number[] {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;

    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);

    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(A[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }

    if (maxVal < 1e-10) {
      return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    }

    if (maxRow !== col) {
      [A[col], A[maxRow]] = [A[maxRow], A[col]];
      [b[col], b[maxRow]] = [b[maxRow], b[col]];
    }

    const pivot = A[col][col];
    for (let k = col; k < n; k++) {
      A[col][k] /= pivot;
    }
    b[col] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      if (Math.abs(factor) < 1e-12) continue;
      for (let k = col; k < n; k++) {
        A[row][k] -= factor * A[col][k];
      }
      b[row] -= factor * b[col];
    }
  }

  return [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1];
}

/**
 * Recovers the true physical width/height aspect ratio of a perspective-foreshortened
 * rectangular document using the Zhang & He (2007) 3D projective geometry formulation.
 * Prevents tall A4 pages or long receipts photographed at an angle from squashing into a square.
 */
export function estimateDocumentAspectRatio(
  quadPx: CornerQuad,
  imageW: number,
  imageH: number,
): number {
  const widthTop = dist(quadPx.topLeft, quadPx.topRight);
  const widthBottom = dist(quadPx.bottomLeft, quadPx.bottomRight);
  const heightLeft = dist(quadPx.topLeft, quadPx.bottomLeft);
  const heightRight = dist(quadPx.topRight, quadPx.bottomRight);

  const naiveW = Math.max(1, (widthTop + widthBottom) / 2);
  const naiveH = Math.max(1, (heightLeft + heightRight) / 2);
  const naiveRatio = naiveW / naiveH;

  // Principal point centered at image optical center
  const cx = imageW / 2;
  const cy = imageH / 2;

  const m1: [number, number, number] = [quadPx.topLeft.x - cx, quadPx.topLeft.y - cy, 1];
  const m2: [number, number, number] = [quadPx.topRight.x - cx, quadPx.topRight.y - cy, 1];
  const m3: [number, number, number] = [quadPx.bottomLeft.x - cx, quadPx.bottomLeft.y - cy, 1];
  const m4: [number, number, number] = [quadPx.bottomRight.x - cx, quadPx.bottomRight.y - cy, 1];

  const cross = (
    a: [number, number, number],
    b: [number, number, number],
  ): [number, number, number] => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: [number, number, number], b: [number, number, number]): number =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const m1xm4 = cross(m1, m4);
  const m2xm4 = cross(m2, m4);
  const m3xm4 = cross(m3, m4);

  const d2 = dot(m2xm4, m3);
  const d3 = dot(m3xm4, m2);
  if (Math.abs(d2) < 1e-6 || Math.abs(d3) < 1e-6) return naiveRatio;

  const k2 = dot(m1xm4, m3) / d2;
  const k3 = dot(m1xm4, m2) / d3;

  const n2: [number, number, number] = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 * m2[2] - m1[2]];
  const n3: [number, number, number] = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 * m3[2] - m1[2]];

  // Near-parallel in BOTH axes (head-on shot): naive edge lengths already reflect true physical aspect
  if (Math.abs(n2[2]) < 0.015 && Math.abs(n3[2]) < 0.015) {
    return naiveRatio;
  }

  const maxDim = Math.max(imageW, imageH);
  // Default focal length (~26mm eq. smartphone camera) for 1-axis tilts where one edge pair is parallel
  let f2 = maxDim * maxDim;

  const denom = n2[2] * n3[2];
  if (Math.abs(denom) >= 1e-5) {
    // 2-axis perspective tilt: solve exact focal length from 3D edge orthogonality (n2 · n3 = 0)
    const solvedF2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / denom;
    if (Number.isFinite(solvedF2) && solvedF2 > 0) {
      const solvedF = Math.sqrt(solvedF2);
      if (solvedF >= maxDim * 0.45 && solvedF <= maxDim * 3.5) {
        f2 = solvedF2;
      }
    }
  }

  const numSq = n2[0] * n2[0] + n2[1] * n2[1] + f2 * n2[2] * n2[2];
  const denSq = n3[0] * n3[0] + n3[1] * n3[1] + f2 * n3[2] * n3[2];
  if (denSq <= 1e-9 || numSq <= 1e-9) return naiveRatio;

  const recovered = Math.sqrt(numSq / denSq);
  // Guard against extreme distortion from slightly misaligned manual corners
  if (
    !Number.isFinite(recovered) ||
    recovered < 0.42 ||
    recovered > 2.4 ||
    recovered / naiveRatio > 1.75 ||
    naiveRatio / recovered > 1.75
  ) {
    return naiveRatio;
  }

  return recovered;
}

export function resolveDocumentOutputDimensions(
  quadPx: CornerQuad,
  imageW: number,
  imageH: number,
  aspectPreset: DocumentAspectPreset = "auto",
  maxOutputDim = 2200,
): { width: number; height: number } {
  const widthTop = dist(quadPx.topLeft, quadPx.topRight);
  const widthBottom = dist(quadPx.bottomLeft, quadPx.bottomRight);
  const heightLeft = dist(quadPx.topLeft, quadPx.bottomLeft);
  const heightRight = dist(quadPx.topRight, quadPx.bottomRight);

  const maxEdgeW = Math.max(16, Math.max(widthTop, widthBottom));
  const maxEdgeH = Math.max(16, Math.max(heightLeft, heightRight));
  const rawAspect = maxEdgeW / maxEdgeH;
  const recoveredAspect = estimateDocumentAspectRatio(quadPx, imageW, imageH);

  let targetAspect: number;
  if (aspectPreset === "original") {
    targetAspect = rawAspect;
  } else if (aspectPreset === "a4") {
    targetAspect = recoveredAspect >= 1 ? Math.SQRT2 : 1 / Math.SQRT2;
  } else if (aspectPreset === "id-card") {
    targetAspect = recoveredAspect >= 1 ? 1.586 : 1 / 1.586;
  } else {
    targetAspect = recoveredAspect;
  }

  // Anchor on the longer physical edge so text resolution is never degraded
  let outW: number;
  let outH: number;
  if (targetAspect >= 1) {
    outW = Math.max(maxEdgeW, maxEdgeH * targetAspect);
    outH = outW / targetAspect;
  } else {
    outH = Math.max(maxEdgeH, maxEdgeW / targetAspect);
    outW = outH * targetAspect;
  }

  const scale = Math.min(1, maxOutputDim / Math.max(outW, outH));
  return {
    width: Math.max(16, Math.round(outW * scale)),
    height: Math.max(16, Math.round(outH * scale)),
  };
}

/**
 * Pure TypeScript bilinear inverse-map perspective warp.
 * Uses true 3D aspect ratio recovery (or explicit paper preset) so angled documents never squash.
 */
export function warpImageDataPure(
  srcData: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  quadPx: CornerQuad,
  maxOutputDim = 2200,
  aspectPreset: DocumentAspectPreset = "auto",
): { data: Uint8ClampedArray; width: number; height: number } {
  const { width: outW, height: outH } = resolveDocumentOutputDimensions(
    quadPx,
    srcW,
    srcH,
    aspectPreset,
    maxOutputDim,
  );

  // Inverse mapping: destination rect -> source quad coordinates
  const H = solveHomography(
    [
      { x: 0, y: 0 },
      { x: outW - 1, y: 0 },
      { x: outW - 1, y: outH - 1 },
      { x: 0, y: outH - 1 },
    ],
    [quadPx.topLeft, quadPx.topRight, quadPx.bottomRight, quadPx.bottomLeft],
  );

  const out = new Uint8ClampedArray(outW * outH * 4);
  const h0 = H[0],
    h1 = H[1],
    h2 = H[2];
  const h3 = H[3],
    h4 = H[4],
    h5 = H[5];
  const h6 = H[6],
    h7 = H[7],
    h8 = H[8];

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h6 * x + h7 * y + h8;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;

      const dstIdx = (y * outW + x) * 4;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);

      if (x0 < 0 || y0 < 0 || x0 >= srcW - 1 || y0 >= srcH - 1) {
        const cx = Math.max(0, Math.min(srcW - 1, Math.round(sx)));
        const cy = Math.max(0, Math.min(srcH - 1, Math.round(sy)));
        const cIdx = (cy * srcW + cx) * 4;
        out[dstIdx] = srcData[cIdx];
        out[dstIdx + 1] = srcData[cIdx + 1];
        out[dstIdx + 2] = srcData[cIdx + 2];
        out[dstIdx + 3] = 255;
        continue;
      }

      const fx = sx - x0;
      const fy = sy - y0;
      const fx1 = 1 - fx;
      const fy1 = 1 - fy;

      const w00 = fx1 * fy1;
      const w10 = fx * fy1;
      const w01 = fx1 * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + srcW * 4;
      const i11 = i01 + 4;

      out[dstIdx] =
        srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
      out[dstIdx + 1] =
        srcData[i00 + 1] * w00 +
        srcData[i10 + 1] * w10 +
        srcData[i01 + 1] * w01 +
        srcData[i11 + 1] * w11;
      out[dstIdx + 2] =
        srcData[i00 + 2] * w00 +
        srcData[i10 + 2] * w10 +
        srcData[i01 + 2] * w01 +
        srcData[i11 + 2] * w11;
      out[dstIdx + 3] = 255;
    }
  }

  return { data: out, width: outW, height: outH };
}

function clampCanvasMaxDimension(canvas: HTMLCanvasElement, maxDim = 2200): HTMLCanvasElement {
  const maxSide = Math.max(canvas.width, canvas.height);
  if (maxSide <= maxDim) return canvas;
  const scale = maxDim / maxSide;
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(canvas.width * scale));
  out.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = out.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
  }
  return out;
}

/**
 * Perspective-unwarps a source canvas with true 3D aspect-ratio recovery (or explicit
 * paper preset) so angled A4 pages, tall receipts, and ID cards preserve their real proportions.
 */
export async function warpDocumentCanvas(
  sourceCanvas: HTMLCanvasElement,
  normalizedQuad: CornerQuad,
  aspectPreset: DocumentAspectPreset = "auto",
  maxOutputDim = 2200,
): Promise<HTMLCanvasElement> {
  if (isFullFrameQuad(normalizedQuad) && (aspectPreset === "auto" || aspectPreset === "original")) {
    const copy = document.createElement("canvas");
    copy.width = sourceCanvas.width;
    copy.height = sourceCanvas.height;
    const ctx = copy.getContext("2d");
    if (ctx) ctx.drawImage(sourceCanvas, 0, 0);
    return clampCanvasMaxDimension(copy, maxOutputDim);
  }

  const pixelCorners: CornerPoints = {
    topLeft: {
      x: normalizedQuad.topLeft.x * sourceCanvas.width,
      y: normalizedQuad.topLeft.y * sourceCanvas.height,
    },
    topRight: {
      x: normalizedQuad.topRight.x * sourceCanvas.width,
      y: normalizedQuad.topRight.y * sourceCanvas.height,
    },
    bottomRight: {
      x: normalizedQuad.bottomRight.x * sourceCanvas.width,
      y: normalizedQuad.bottomRight.y * sourceCanvas.height,
    },
    bottomLeft: {
      x: normalizedQuad.bottomLeft.x * sourceCanvas.width,
      y: normalizedQuad.bottomLeft.y * sourceCanvas.height,
    },
  };

  // Use exact homography warp directly onto the recovered physical aspect dimensions
  // (avoids scanic's naive max(w) x max(h) squashing on perspective-tilted documents)
  const srcCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!srcCtx) return clampCanvasMaxDimension(sourceCanvas, maxOutputDim);
  const imgData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const warped = warpImageDataPure(
    imgData.data,
    sourceCanvas.width,
    sourceCanvas.height,
    pixelCorners,
    maxOutputDim,
    aspectPreset,
  );

  const outCanvas = document.createElement("canvas");
  outCanvas.width = warped.width;
  outCanvas.height = warped.height;
  const outCtx = outCanvas.getContext("2d");
  if (outCtx) {
    const outImgData = outCtx.createImageData(warped.width, warped.height);
    outImgData.data.set(warped.data);
    outCtx.putImageData(outImgData, 0, 0);
  }
  return clampCanvasMaxDimension(outCanvas, maxOutputDim);
}

/**
 * Crops a portrait canvas according to aspect ratio, zoom, fine straighten rotation (-45°..+45°),
 * and pan offsets — auto-inscribing the rotated frame so corners never show blank triangles.
 */
export function cropPortraitCanvas(
  source: HTMLCanvasElement,
  crop: PortraitCropState,
  targetMaxDim = 900,
): HTMLCanvasElement {
  const srcW = source.width;
  const srcH = source.height;

  const targetAspect =
    crop.aspect === "passport" ? 3.5 / 4.5 : crop.aspect === "square" ? 1 : srcW / srcH;

  // Base crop box matching targetAspect completely inside the source image
  let baseW = srcW;
  let baseH = Math.round(srcW / targetAspect);
  if (baseH > srcH) {
    baseH = srcH;
    baseW = Math.round(srcH * targetAspect);
  }

  const deg = Number.isFinite(crop.rotation) ? Math.max(-45, Math.min(45, crop.rotation)) : 0;
  const rad = (deg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  // Minimum scale needed so a rotated targetAspect rectangle fits inside source without empty corner wedges
  const rotScaleW = (baseW * absCos + baseH * absSin) / srcW;
  const rotScaleH = (baseW * absSin + baseH * absCos) / srcH;
  const minCoverScale = Math.max(1, rotScaleW, rotScaleH);

  const zoom = Math.max(1, Math.min(3, crop.zoom));
  const effectiveZoom = zoom * minCoverScale;
  const cropW = Math.max(16, baseW / effectiveZoom);
  const cropH = Math.max(16, baseH / effectiveZoom);

  // Bounding box of the rotated crop box in source coordinates so pan never exposes blank edges
  const boundW = cropW * absCos + cropH * absSin;
  const boundH = cropW * absSin + cropH * absCos;
  const maxOffsetX = Math.max(0, (srcW - boundW) / 2);
  const maxOffsetY = Math.max(0, (srcH - boundH) / 2);

  const centerX = srcW / 2 + Math.max(-1, Math.min(1, crop.panX)) * maxOffsetX;
  const centerY = srcH / 2 + Math.max(-1, Math.min(1, crop.panY)) * maxOffsetY;

  const outScale = Math.min(1, targetMaxDim / Math.max(baseW, baseH));
  const outW = Math.max(16, Math.round(baseW * outScale));
  const outH = Math.max(16, Math.round(baseH * outScale));

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate(-rad);
    const drawScale = outW / cropW;
    ctx.scale(drawScale, drawScale);
    ctx.drawImage(source, -centerX, -centerY);
    ctx.restore();
  }
  return out;
}
