import { buildPdfFromCanvases, type PdfPageInput, type PdfPageSizeMode } from "./pdf-export.js";

export type TargetFileSizePreset = "best" | "100kb" | "200kb" | "300kb" | "500kb";
export type ExportSizeMode = "document" | "a4" | "custom";
export type CustomFitMode = "contain" | "stretch";

export interface ExportDimensionsConfig {
  mode: ExportSizeMode;
  customWidthPx?: number;
  customHeightPx?: number;
  customFit?: CustomFitMode;
}

const A4_PORTRAIT_WIDTH_PX = 1240;
const A4_PORTRAIT_HEIGHT_PX = 1754;
const A4_MARGIN_PX = 48;
const A4_LANDSCAPE_ASPECT_THRESHOLD = 1.15;
const MIN_CUSTOM_EXPORT_PX = 100;
const MAX_CUSTOM_EXPORT_PX = 4096;

function clampCustomDimensionPx(value: number | undefined, fallback: number): number {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(MAX_CUSTOM_EXPORT_PX, Math.max(MIN_CUSTOM_EXPORT_PX, Math.round(numeric)));
}

export function applyExportDimensionsToCanvas(
  sourceCanvas: HTMLCanvasElement,
  config: ExportDimensionsConfig,
): HTMLCanvasElement {
  if (config.mode === "document") {
    return sourceCanvas;
  }

  const srcW = Math.max(1, sourceCanvas.width);
  const srcH = Math.max(1, sourceCanvas.height);

  if (config.mode === "a4") {
    const isLandscape = srcW > srcH * A4_LANDSCAPE_ASPECT_THRESHOLD;
    const canvasW = isLandscape ? A4_PORTRAIT_HEIGHT_PX : A4_PORTRAIT_WIDTH_PX;
    const canvasH = isLandscape ? A4_PORTRAIT_WIDTH_PX : A4_PORTRAIT_HEIGHT_PX;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = canvasW;
    outCanvas.height = canvasH;

    const ctx = outCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context for A4 export sizing.");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const availW = canvasW - A4_MARGIN_PX * 2;
    const availH = canvasH - A4_MARGIN_PX * 2;
    const scale = Math.min(availW / srcW, availH / srcH);
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const drawX = Math.round((canvasW - drawW) / 2);
    const drawY = Math.round((canvasH - drawH) / 2);

    ctx.drawImage(sourceCanvas, drawX, drawY, drawW, drawH);
    return outCanvas;
  }

  // config.mode === "custom"
  const targetW = clampCustomDimensionPx(config.customWidthPx, srcW);
  const targetH = clampCustomDimensionPx(config.customHeightPx, srcH);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;

  const ctx = outCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for custom export sizing.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (config.customFit === "stretch") {
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
  } else {
    const scale = Math.min(targetW / srcW, targetH / srcH);
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const drawX = Math.round((targetW - drawW) / 2);
    const drawY = Math.round((targetH - drawH) / 2);
    ctx.drawImage(sourceCanvas, drawX, drawY, drawW, drawH);
  }

  return outCanvas;
}

/** Safe byte ceilings slightly below nominal KB marks so exports reliably stay under limit. */
export const TARGET_SIZE_BYTES: Record<Exclude<TargetFileSizePreset, "best">, number> = {
  "100kb": 98 * 1024,
  "200kb": 196 * 1024,
  "300kb": 294 * 1024,
  "500kb": 490 * 1024,
};

export interface OptimizedExportResult {
  blob: Blob;
  bytes: number;
  width: number;
  height: number;
  quality: number;
  metTarget: boolean;
}

const MIN_QUALITY = 0.24;
const MAX_QUALITY = 0.94;
const BINARY_SEARCH_ITERATIONS = 7;
const DOWNSCALE_FACTORS = [0.84, 0.7, 0.56, 0.44, 0.34] as const;
const MIN_DOWNSCALE_WIDTH = 420;

function formatToMime(format: "webp" | "jpeg" | "png"): string {
  switch (format) {
    case "webp":
      return "image/webp";
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
  }
}

function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Failed to encode canvas as ${mime}.`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality,
    );
  });
}

function createScaledCanvas(
  source: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  fillWhiteBackground: boolean,
): HTMLCanvasElement {
  const scaled = document.createElement("canvas");
  scaled.width = targetWidth;
  scaled.height = targetHeight;
  const ctx = scaled.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for downscaling.");
  }
  if (fillWhiteBackground) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  return scaled;
}

async function searchQualityForBudget(
  canvas: HTMLCanvasElement,
  mime: string,
  targetBytes: number,
): Promise<{
  blob: Blob;
  quality: number;
  metTarget: boolean;
}> {
  const maxBlob = await encodeCanvasToBlob(canvas, mime, MAX_QUALITY);
  if (maxBlob.size <= targetBytes) {
    return { blob: maxBlob, quality: MAX_QUALITY, metTarget: true };
  }

  const minBlob = await encodeCanvasToBlob(canvas, mime, MIN_QUALITY);
  if (minBlob.size > targetBytes) {
    return { blob: minBlob, quality: MIN_QUALITY, metTarget: false };
  }

  let bestBlob = minBlob;
  let bestQuality = MIN_QUALITY;
  let lo = MIN_QUALITY;
  let hi = MAX_QUALITY;

  for (let i = 0; i < BINARY_SEARCH_ITERATIONS; i++) {
    const mid = (lo + hi) / 2;
    const candidate = await encodeCanvasToBlob(canvas, mime, mid);
    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return {
    blob: bestBlob,
    quality: Math.round(bestQuality * 1000) / 1000,
    metTarget: true,
  };
}

async function optimizeCanvasToByteBudget(
  canvas: HTMLCanvasElement,
  format: "webp" | "jpeg",
  targetBytes: number,
): Promise<OptimizedExportResult> {
  const mime = formatToMime(format);
  const sourceW = Math.max(1, canvas.width);
  const sourceH = Math.max(1, canvas.height);

  // First try at native resolution
  const nativeAttempt = await searchQualityForBudget(canvas, mime, targetBytes);
  if (nativeAttempt.metTarget) {
    return {
      blob: nativeAttempt.blob,
      bytes: nativeAttempt.blob.size,
      width: sourceW,
      height: sourceH,
      quality: nativeAttempt.quality,
      metTarget: true,
    };
  }

  let smallestFallback: OptimizedExportResult = {
    blob: nativeAttempt.blob,
    bytes: nativeAttempt.blob.size,
    width: sourceW,
    height: sourceH,
    quality: nativeAttempt.quality,
    metTarget: false,
  };

  // Progressive downscale fallback when even MIN_QUALITY at native size exceeds targetBytes
  const minAllowedWidth = Math.min(sourceW, MIN_DOWNSCALE_WIDTH);
  const candidateWidths: number[] = [];
  for (const factor of DOWNSCALE_FACTORS) {
    const w = Math.max(minAllowedWidth, Math.round(sourceW * factor));
    if (w < sourceW && !candidateWidths.includes(w)) {
      candidateWidths.push(w);
    }
  }
  if (minAllowedWidth < sourceW && !candidateWidths.includes(minAllowedWidth)) {
    candidateWidths.push(minAllowedWidth);
  }

  for (const targetW of candidateWidths) {
    const scale = targetW / sourceW;
    const targetH = Math.max(1, Math.round(sourceH * scale));
    const downscaled = createScaledCanvas(canvas, targetW, targetH, format === "jpeg");
    const attempt = await searchQualityForBudget(downscaled, mime, targetBytes);

    if (attempt.metTarget) {
      return {
        blob: attempt.blob,
        bytes: attempt.blob.size,
        width: targetW,
        height: targetH,
        quality: attempt.quality,
        metTarget: true,
      };
    }

    if (attempt.blob.size < smallestFallback.bytes) {
      smallestFallback = {
        blob: attempt.blob,
        bytes: attempt.blob.size,
        width: targetW,
        height: targetH,
        quality: attempt.quality,
        metTarget: false,
      };
    }
  }

  return smallestFallback;
}

export async function optimizeCanvasToTargetSize(
  canvas: HTMLCanvasElement,
  format: "webp" | "jpeg" | "png",
  targetPreset: TargetFileSizePreset,
): Promise<OptimizedExportResult> {
  const mime = formatToMime(format);

  if (targetPreset === "best" || format === "png") {
    const quality = format === "webp" ? 0.9 : format === "jpeg" ? 0.92 : 1;
    const blob = await encodeCanvasToBlob(canvas, mime, format === "png" ? undefined : quality);
    const metTarget = targetPreset === "best" ? true : blob.size <= TARGET_SIZE_BYTES[targetPreset];

    return {
      blob,
      bytes: blob.size,
      width: canvas.width,
      height: canvas.height,
      quality,
      metTarget,
    };
  }

  return optimizeCanvasToByteBudget(canvas, format, TARGET_SIZE_BYTES[targetPreset]);
}

export async function optimizeCanvasesToPdf(
  canvases: HTMLCanvasElement[],
  targetPreset: TargetFileSizePreset,
  options?: {
    pageSize?: PdfPageSizeMode;
    customWidthPx?: number;
    customHeightPx?: number;
    title?: string;
  },
): Promise<{ blob: Blob; bytes: number; metTarget: boolean }> {
  if (canvases.length === 0) {
    throw new Error("Cannot optimize an empty page list to PDF.");
  }

  const pageSize: PdfPageSizeMode = options?.pageSize ?? "fit";

  if (targetPreset === "best") {
    const blob = await buildPdfFromCanvases(
      canvases.map((canvas) => ({ canvas })),
      {
        pageSize,
        customWidthPx: options?.customWidthPx,
        customHeightPx: options?.customHeightPx,
        title: options?.title,
        jpegQuality: 0.9,
      },
    );
    return {
      blob,
      bytes: blob.size,
      metTarget: true,
    };
  }

  const targetBytes = TARGET_SIZE_BYTES[targetPreset];
  const overheadEstimate = 4096 + canvases.length * 1024;
  const perPageBudget = Math.max(
    18 * 1024,
    Math.floor((targetBytes - overheadEstimate) / canvases.length),
  );

  const buildWithBudget = async (budgetPerPage: number): Promise<Blob> => {
    const pdfInputs: PdfPageInput[] = [];
    for (const canvas of canvases) {
      const optimized = await optimizeCanvasToByteBudget(canvas, "jpeg", budgetPerPage);
      const jpegBytes = new Uint8Array(await optimized.blob.arrayBuffer());
      pdfInputs.push({
        canvas,
        jpegBytes,
        widthPx: optimized.width,
        heightPx: optimized.height,
      });
    }

    return buildPdfFromCanvases(pdfInputs, {
      pageSize,
      customWidthPx: options?.customWidthPx,
      customHeightPx: options?.customHeightPx,
      title: options?.title,
    });
  };

  let blob = await buildWithBudget(perPageBudget);

  // If real PDF wrapper overhead slightly pushed us over target, do one tighter pass
  if (blob.size > targetBytes && perPageBudget > 18 * 1024) {
    const overshoot = blob.size - targetBytes;
    const tightenedBudget = Math.max(
      18 * 1024,
      perPageBudget - Math.ceil((overshoot + 2048) / canvases.length),
    );
    if (tightenedBudget < perPageBudget) {
      blob = await buildWithBudget(tightenedBudget);
    }
  }

  return {
    blob,
    bytes: blob.size,
    metTarget: blob.size <= targetBytes,
  };
}
