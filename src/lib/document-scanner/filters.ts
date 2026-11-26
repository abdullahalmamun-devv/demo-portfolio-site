import type { FilterAdjustments, ScanFilterMode } from "./types";

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

interface ScalarField {
  tileW: number;
  tileH: number;
  tilesX: number;
  tilesY: number;
  grid: Float32Array;
}

interface RgbField {
  tileW: number;
  tileH: number;
  tilesX: number;
  tilesY: number;
  gridR: Float32Array;
  gridG: Float32Array;
  gridB: Float32Array;
}

function smoothTileGrid(
  raw: Float32Array,
  tilesX: number,
  tilesY: number,
  passes = 2,
): Float32Array {
  let cur = raw;
  for (let pass = 0; pass < passes; pass++) {
    const next = new Float32Array(tilesX * tilesY);
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        let sum = 0;
        let wSum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = Math.max(0, Math.min(tilesY - 1, ty + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.max(0, Math.min(tilesX - 1, tx + dx));
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += cur[ny * tilesX + nx] * w;
            wSum += w;
          }
        }
        next[ty * tilesX + tx] = sum / wSum;
      }
    }
    cur = next;
  }
  return cur;
}

function sampleGrid(
  grid: Float32Array,
  tilesX: number,
  tilesY: number,
  tileW: number,
  tileH: number,
  x: number,
  y: number,
): number {
  const gx = Math.max(0, Math.min(tilesX - 1.001, (x + 0.5) / tileW - 0.5));
  const gy = Math.max(0, Math.min(tilesY - 1.001, (y + 0.5) / tileH - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(tilesX - 1, x0 + 1);
  const y1 = Math.min(tilesY - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;

  const v00 = grid[y0 * tilesX + x0];
  const v10 = grid[y0 * tilesX + x1];
  const v01 = grid[y1 * tilesX + x0];
  const v11 = grid[y1 * tilesX + x1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

function buildIlluminationField(luma: Uint8Array, width: number, height: number): ScalarField {
  const tileSize = Math.max(14, Math.round(Math.min(width, height) * 0.028));
  const tilesX = Math.max(2, Math.ceil(width / tileSize));
  const tilesY = Math.max(2, Math.ceil(height / tileSize));
  const rawGrid = new Float32Array(tilesX * tilesY);
  const hist = new Uint16Array(256);

  for (let ty = 0; ty < tilesY; ty++) {
    const y0 = Math.floor((ty * height) / tilesY);
    const y1 = Math.min(height, Math.floor(((ty + 1) * height) / tilesY));
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = Math.floor((tx * width) / tilesX);
      const x1 = Math.min(width, Math.floor(((tx + 1) * width) / tilesX));

      hist.fill(0);
      let count = 0;
      const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 8));
      for (let y = y0; y < y1; y += step) {
        const rowOffset = y * width;
        for (let x = x0; x < x1; x += step) {
          hist[luma[rowOffset + x]]++;
          count++;
        }
      }

      const target = Math.max(1, Math.floor(count * 0.88));
      let acc = 0;
      let bgLuma = 240;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= target) {
          bgLuma = v;
          break;
        }
      }
      rawGrid[ty * tilesX + tx] = Math.max(52, bgLuma);
    }
  }

  return {
    tileW: width / tilesX,
    tileH: height / tilesY,
    tilesX,
    tilesY,
    grid: smoothTileGrid(rawGrid, tilesX, tilesY, 2),
  };
}

/**
 * Estimates per-channel RGB local paper color (CamScanner-style chromatic paper normalization).
 * Eliminates warm yellow/cool blue indoor lighting casts and shadows so paper becomes pure white
 * while preserving colored stamps, seals, and ID photos cleanly.
 */
function buildRgbIlluminationField(
  source: Uint8ClampedArray,
  width: number,
  height: number,
): RgbField {
  const tileSize = Math.max(14, Math.round(Math.min(width, height) * 0.028));
  const tilesX = Math.max(2, Math.ceil(width / tileSize));
  const tilesY = Math.max(2, Math.ceil(height / tileSize));
  const rawR = new Float32Array(tilesX * tilesY);
  const rawG = new Float32Array(tilesX * tilesY);
  const rawB = new Float32Array(tilesX * tilesY);

  const histR = new Uint16Array(256);
  const histG = new Uint16Array(256);
  const histB = new Uint16Array(256);

  const quantile = (hist: Uint16Array, count: number, q: number): number => {
    const target = Math.max(1, Math.floor(count * q));
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 240;
  };

  for (let ty = 0; ty < tilesY; ty++) {
    const y0 = Math.floor((ty * height) / tilesY);
    const y1 = Math.min(height, Math.floor(((ty + 1) * height) / tilesY));
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = Math.floor((tx * width) / tilesX);
      const x1 = Math.min(width, Math.floor(((tx + 1) * width) / tilesX));

      histR.fill(0);
      histG.fill(0);
      histB.fill(0);
      let count = 0;
      const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 8));
      for (let y = y0; y < y1; y += step) {
        const rowOffset = y * width;
        for (let x = x0; x < x1; x += step) {
          const idx = (rowOffset + x) * 4;
          histR[source[idx]]++;
          histG[source[idx + 1]]++;
          histB[source[idx + 2]]++;
          count++;
        }
      }

      const tIdx = ty * tilesX + tx;
      // 88th percentile per RGB channel tracks local paper color even under strong ink density
      const rBg = Math.max(52, quantile(histR, count, 0.88));
      const gBg = Math.max(52, quantile(histG, count, 0.88));
      const bBg = Math.max(52, quantile(histB, count, 0.88));

      // Guard against saturated dark banner/photo tiles skewing chromatic paper white balance
      const maxBg = Math.max(rBg, gBg, bBg);
      const minBg = Math.min(rBg, gBg, bBg);
      if (maxBg - minBg > 75 && maxBg < 190) {
        const neutral = Math.max(60, Math.round(0.299 * rBg + 0.587 * gBg + 0.114 * bBg));
        rawR[tIdx] = neutral;
        rawG[tIdx] = neutral;
        rawB[tIdx] = neutral;
      } else {
        rawR[tIdx] = rBg;
        rawG[tIdx] = gBg;
        rawB[tIdx] = bBg;
      }
    }
  }

  return {
    tileW: width / tilesX,
    tileH: height / tilesY,
    tilesX,
    tilesY,
    gridR: smoothTileGrid(rawR, tilesX, tilesY, 2),
    gridG: smoothTileGrid(rawG, tilesX, tilesY, 2),
    gridB: smoothTileGrid(rawB, tilesX, tilesY, 2),
  };
}

/**
 * Thresholded 3x3 unsharp mask: sharpens Bengali matras, digits, and thin strokes
 * while ignoring low-amplitude paper noise so white backgrounds remain spotless.
 */
function applyUnsharpMaskInPlace(
  buf: Uint8ClampedArray,
  width: number,
  height: number,
  amount = 0.36,
  noiseThreshold = 4,
): void {
  if (width < 3 || height < 3 || amount <= 0) return;
  const src = new Uint8ClampedArray(buf);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const row = y * stride;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const blur =
          (src[idx - stride + c] +
            src[idx + stride + c] +
            src[idx - 4 + c] +
            src[idx + 4 + c] +
            center * 4) /
          8;
        const diff = center - blur;
        if (Math.abs(diff) >= noiseThreshold) {
          buf[idx + c] = clampByte(center + diff * amount);
        }
      }
    }
  }
}

/**
 * Pure pixel-level document filter processor (CamScanner-grade Magic Color, Grayscale Pro, Bradley B&W).
 * Runs cleanly inside a Web Worker or main thread and is directly testable in Node.
 */
export function processScanFilterPixels(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  mode: ScanFilterMode,
  adjustments: FilterAdjustments = { brightness: 0, contrast: 0 },
): Uint8ClampedArray {
  const totalPixels = width * height;
  const out = new Uint8ClampedArray(source.length);
  const brightnessShift = adjustments.brightness * 1.4;
  const contrastFactor =
    adjustments.contrast === 0
      ? 1
      : (259 * (adjustments.contrast * 1.6 + 255)) / (255 * (259 - adjustments.contrast * 1.6));

  const adjustChannel = (v: number): number =>
    clampByte(contrastFactor * (v + brightnessShift - 128) + 128);

  if (mode === "original") {
    if (adjustments.brightness === 0 && adjustments.contrast === 0) {
      out.set(source);
      return out;
    }
    for (let i = 0; i < source.length; i += 4) {
      out[i] = adjustChannel(source[i]);
      out[i + 1] = adjustChannel(source[i + 1]);
      out[i + 2] = adjustChannel(source[i + 2]);
      out[i + 3] = 255;
    }
    return out;
  }

  // Extract grayscale luminance for B&W and Grayscale modes
  if (mode === "bw-sharp" || mode === "grayscale") {
    const luma = new Uint8Array(totalPixels);
    for (let p = 0; p < totalPixels; p++) {
      const idx = p * 4;
      luma[p] = Math.round(0.299 * source[idx] + 0.587 * source[idx + 1] + 0.114 * source[idx + 2]);
    }

    if (mode === "bw-sharp") {
      // 2D Integral Image for O(1) Bradley-Roth adaptive thresholding
      const integral = new Uint32Array(totalPixels);
      for (let y = 0; y < height; y++) {
        let rowSum = 0;
        const rowOffset = y * width;
        for (let x = 0; x < width; x++) {
          rowSum += luma[rowOffset + x];
          integral[rowOffset + x] = (y > 0 ? integral[(y - 1) * width + x] : 0) + rowSum;
        }
      }

      const radius = Math.max(8, Math.round(Math.min(width, height) * 0.028));
      const thresholdBias = 0.14 - adjustments.brightness * 0.0012;
      const edgeBand = Math.max(8, 16 - adjustments.contrast * 0.14);

      for (let y = 0; y < height; y++) {
        const y1 = Math.max(0, y - radius);
        const y2 = Math.min(height - 1, y + radius);
        const rowOffset = y * width;

        for (let x = 0; x < width; x++) {
          const x1 = Math.max(0, x - radius);
          const x2 = Math.min(width - 1, x + radius);

          const count = (x2 - x1 + 1) * (y2 - y1 + 1);
          const br = integral[y2 * width + x2];
          const tr = y1 > 0 ? integral[(y1 - 1) * width + x2] : 0;
          const bl = x1 > 0 ? integral[y2 * width + (x1 - 1)] : 0;
          const tl = x1 > 0 && y1 > 0 ? integral[(y1 - 1) * width + (x1 - 1)] : 0;
          const mean = (br - tr - bl + tl) / count;

          const targetThresh = mean * (1 - thresholdBias);
          const val = luma[rowOffset + x];
          const delta = val - targetThresh;

          let mono: number;
          if (delta <= -edgeBand) {
            mono = 10;
          } else if (delta >= edgeBand) {
            mono = 255;
          } else {
            const t = (delta + edgeBand) / (2 * edgeBand);
            mono = Math.round(10 + t * t * (3 - 2 * t) * 245);
          }

          const dstIdx = (rowOffset + x) * 4;
          out[dstIdx] = mono;
          out[dstIdx + 1] = mono;
          out[dstIdx + 2] = mono;
          out[dstIdx + 3] = 255;
        }
      }
      return out;
    }

    // Grayscale Pro: snow-white paper + rich ink contrast
    const field = buildIlluminationField(luma, width, height);
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const bg = sampleGrid(
          field.grid,
          field.tilesX,
          field.tilesY,
          field.tileW,
          field.tileH,
          x,
          y,
        );
        const norm = Math.min(1, (luma[rowOffset + x] * 1.03) / Math.max(48, bg));
        // Soft white-point snap (>= 0.88 -> pure white) + crisp dark ink curve
        let mapped: number;
        if (norm >= 0.88) {
          const t = (norm - 0.88) / 0.12;
          mapped = 236 + t * 19;
          if (norm >= 0.93) mapped = 255;
        } else {
          const stretched = Math.max(0, (norm - 0.08) / 0.8);
          mapped = Math.pow(stretched, 1.24) * 236;
        }
        const finalGray = adjustChannel(mapped);
        const dstIdx = (rowOffset + x) * 4;
        out[dstIdx] = finalGray;
        out[dstIdx + 1] = finalGray;
        out[dstIdx + 2] = finalGray;
        out[dstIdx + 3] = 255;
      }
    }
    applyUnsharpMaskInPlace(out, width, height, 0.34, 4);
    return out;
  }

  // CamScanner-Grade "magic-color" with continuous density/strength control (0..100, default 80):
  // 1. Per-channel RGB local paper normalization (removes yellow/blue room casts & shadows)
  // 2. Saturation-protected white-point snap (snow-white paper without washing out stamps/photos)
  // 3. Adaptive S-curve ink deepening (crisp laser-print dark text) + gentle stamp/seal vibrance
  const strengthNorm = Math.max(0, Math.min(100, adjustments.strength ?? 80)) / 100;
  if (strengthNorm <= 0.01) {
    for (let i = 0; i < source.length; i += 4) {
      out[i] = adjustChannel(source[i]);
      out[i + 1] = adjustChannel(source[i + 1]);
      out[i + 2] = adjustChannel(source[i + 2]);
      out[i + 3] = 255;
    }
    return out;
  }

  const rgbField = buildRgbIlluminationField(source, width, height);
  // Scale aggressiveness smoothly by density so 80% is balanced and 40–60% stays gentle on colored/laminated cards
  const maxGain = 1 + 2.0 * strengthNorm;
  const whiteSnapCeil = 0.16;
  const whiteThreshold = 232 - 20 * strengthNorm; // 212 at 100%, 216 at 80%, 224 at 40%
  const neutralInkGamma = 1 + 0.34 * strengthNorm;
  const colorInkGamma = 1 + 0.14 * strengthNorm;
  const vibranceBoost = 1 + 0.18 * strengthNorm;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const bgR = sampleGrid(
        rgbField.gridR,
        rgbField.tilesX,
        rgbField.tilesY,
        rgbField.tileW,
        rgbField.tileH,
        x,
        y,
      );
      const bgG = sampleGrid(
        rgbField.gridG,
        rgbField.tilesX,
        rgbField.tilesY,
        rgbField.tileW,
        rgbField.tileH,
        x,
        y,
      );
      const bgB = sampleGrid(
        rgbField.gridB,
        rgbField.tilesX,
        rgbField.tilesY,
        rgbField.tileW,
        rgbField.tileH,
        x,
        y,
      );

      const idx = (rowOffset + x) * 4;
      const srcR = source[idx];
      const srcG = source[idx + 1];
      const srcB = source[idx + 2];

      const fullGainR = Math.min(maxGain, 255 / Math.max(50, bgR));
      const fullGainG = Math.min(maxGain, 255 / Math.max(50, bgG));
      const fullGainB = Math.min(maxGain, 255 / Math.max(50, bgB));

      // Blend per-channel paper normalization by density (gentle at low %, full snow-white at 80–100%)
      const gainBlend = Math.min(1, strengthNorm * 1.15);
      const gainR = 1 + (fullGainR - 1) * gainBlend;
      const gainG = 1 + (fullGainG - 1) * gainBlend;
      const gainB = 1 + (fullGainB - 1) * gainBlend;

      let r = Math.min(255, srcR * gainR);
      let g = Math.min(255, srcG * gainG);
      let b = Math.min(255, srcB * gainB);

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const sat = maxC > 1 ? chroma / maxC : 0;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // A. Saturation-protected white-paper snap
      if (lum > whiteThreshold && sat < whiteSnapCeil) {
        const paperWeight =
          Math.min(1, (lum - whiteThreshold) / 28) * Math.min(1, (whiteSnapCeil - sat) / 0.12);
        const snap =
          paperWeight * paperWeight * (3 - 2 * paperWeight) * Math.min(1, strengthNorm * 1.15);
        r = r + (255 - r) * snap;
        g = g + (255 - g) * snap;
        b = b + (255 - b) * snap;
      } else {
        // B. Adaptive S-curve ink deepening for crisp black text & handwriting
        const normLum = lum / 255;
        if (normLum < 0.82) {
          const inkGamma = sat < 0.2 ? neutralInkGamma : colorInkGamma;
          const targetLum = Math.pow(Math.max(0, normLum / 0.86), inkGamma) * 0.86 * 255;
          const scale = lum > 1 ? targetLum / lum : 1;
          r = Math.min(255, r * scale);
          g = Math.min(255, g * scale);
          b = Math.min(255, b * scale);
        }

        // C. Tasteful vibrance lift on colored stamps, logos, and blue/red pen ink
        if (sat >= 0.16 && sat < 0.88 && lum > 25 && lum < 235) {
          const newLum = 0.299 * r + 0.587 * g + 0.114 * b;
          r = clampByte(newLum + (r - newLum) * vibranceBoost);
          g = clampByte(newLum + (g - newLum) * vibranceBoost);
          b = clampByte(newLum + (b - newLum) * vibranceBoost);
        }
      }

      out[idx] = adjustChannel(r);
      out[idx + 1] = adjustChannel(g);
      out[idx + 2] = adjustChannel(b);
      out[idx + 3] = 255;
    }
  }

  applyUnsharpMaskInPlace(out, width, height, 0.36 * strengthNorm, 4);
  return out;
}

interface WorkerRequest {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  mode: ScanFilterMode;
  adjustments: FilterAdjustments;
}

interface WorkerResponse {
  id: number;
  buffer: ArrayBuffer;
}

let sharedWorker: Worker | null = null;
let workerJobSeq = 0;

function getOrCreateWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  if (!sharedWorker) {
    try {
      sharedWorker = new Worker(new URL("./scanner.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      return null;
    }
  }
  return sharedWorker;
}

/**
 * Applies document or adjustment filters to a canvas via Web Worker (non-blocking),
 * with an automatic main-thread fallback.
 */
export async function applyScanFilterToCanvas(
  sourceCanvas: HTMLCanvasElement,
  mode: ScanFilterMode,
  adjustments: FilterAdjustments = { brightness: 0, contrast: 0 },
): Promise<HTMLCanvasElement> {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;

  const srcCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  const outCtx = outCanvas.getContext("2d");
  if (!srcCtx || !outCtx) return sourceCanvas;

  if (mode === "original" && adjustments.brightness === 0 && adjustments.contrast === 0) {
    outCtx.drawImage(sourceCanvas, 0, 0);
    return outCanvas;
  }

  const srcImageData = srcCtx.getImageData(0, 0, width, height);
  const worker = getOrCreateWorker();

  if (worker) {
    try {
      const copy = new Uint8ClampedArray(srcImageData.data);
      const jobId = ++workerJobSeq;

      const processed = await new Promise<Uint8ClampedArray>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
          reject(new Error("Worker filter timeout"));
        }, 8000);

        const onMessage = (ev: MessageEvent<WorkerResponse>) => {
          if (ev.data?.id !== jobId) return;
          window.clearTimeout(timeout);
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
          resolve(new Uint8ClampedArray(ev.data.buffer));
        };

        const onError = (err: ErrorEvent) => {
          window.clearTimeout(timeout);
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
          reject(err);
        };

        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", onError);

        const payload: WorkerRequest = {
          id: jobId,
          buffer: copy.buffer,
          width,
          height,
          mode,
          adjustments,
        };
        worker.postMessage(payload, [copy.buffer]);
      });

      const outData = outCtx.createImageData(width, height);
      outData.data.set(processed);
      outCtx.putImageData(outData, 0, 0);
      return outCanvas;
    } catch {
      // Fall back cleanly to synchronous main-thread filtering if worker fails
    }
  }

  const processedSync = processScanFilterPixels(
    srcImageData.data,
    width,
    height,
    mode,
    adjustments,
  );
  const outData = outCtx.createImageData(width, height);
  outData.data.set(processedSync);
  outCtx.putImageData(outData, 0, 0);
  return outCanvas;
}

export type ScanExportFormat = "webp" | "jpeg" | "png";

const FORMAT_META: Record<ScanExportFormat, { mime: string; ext: string }> = {
  webp: { mime: "image/webp", ext: "webp" },
  jpeg: { mime: "image/jpeg", ext: "jpg" },
  png: { mime: "image/png", ext: "png" },
};

/**
 * Encodes a processed canvas to the requested format (WebP, JPEG, or lossless PNG).
 */
export async function canvasToExportFile(
  canvas: HTMLCanvasElement,
  originalFileName: string,
  format: ScanExportFormat = "webp",
  quality = 0.91,
): Promise<File> {
  const baseName = originalFileName.replace(/\.[^.]+$/, "") || "rectified-document";
  const encodeBlob = (mime: string, q?: number) =>
    new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, q);
    });

  const { mime, ext } = FORMAT_META[format];
  const blob = await encodeBlob(mime, format === "png" ? undefined : quality);
  if (blob && blob.type === mime) {
    return new File([blob], `${baseName}.${ext}`, { type: mime });
  }

  const fallback = await encodeBlob("image/jpeg", quality);
  if (fallback) {
    return new File([fallback], `${baseName}.jpg`, { type: "image/jpeg" });
  }

  throw new Error("Image export encoding failed");
}

/**
 * Encodes a processed canvas to compact WebP (or JPEG fallback) `File`.
 */
export async function canvasToOptimizedFile(
  canvas: HTMLCanvasElement,
  originalFileName: string,
  quality = 0.9,
): Promise<File> {
  return canvasToExportFile(canvas, originalFileName, "webp", quality);
}
