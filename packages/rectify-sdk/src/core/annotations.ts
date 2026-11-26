/**
 * Client-side destructive privacy redaction (blackout & unrecoverable blur)
 * and transparent signature extraction + compositing (zero external dependencies).
 */

export type RedactionStyle = "blackout" | "blur";

export interface RedactionBox {
  id: string;
  /** Normalized 0..1 left coordinate */
  x: number;
  /** Normalized 0..1 top coordinate */
  y: number;
  /** Normalized 0..1 width */
  w: number;
  /** Normalized 0..1 height */
  h: number;
  style: RedactionStyle;
}

export interface SignatureOverlay {
  id: string;
  dataUrl: string;
  /** Normalized 0..1 left coordinate */
  x: number;
  /** Normalized 0..1 top coordinate */
  y: number;
  /** Normalized 0..1 width */
  w: number;
  /** Normalized 0..1 height */
  h: number;
  aspectRatio: number;
}

export interface PageAnnotations {
  redactions: RedactionBox[];
  signatures: SignatureOverlay[];
}

export const EMPTY_PAGE_ANNOTATIONS: PageAnnotations = {
  redactions: [],
  signatures: [],
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function loadImage(dataUrl: string): Promise<HTMLImageElement | null> {
  if (!dataUrl) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function applyBoxBlurPass(data: Uint8ClampedArray, width: number, height: number): void {
  const src = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;

      for (let ky = -1; ky <= 1; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= height) continue;
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= width) continue;
          const idx = (ny * width + nx) * 4;
          r += src[idx];
          g += src[idx + 1];
          b += src[idx + 2];
          a += src[idx + 3];
          count += 1;
        }
      }

      const outIdx = (y * width + x) * 4;
      data[outIdx] = Math.round(r / count);
      data[outIdx + 1] = Math.round(g / count);
      data[outIdx + 2] = Math.round(b / count);
      data[outIdx + 3] = Math.round(a / count);
    }
  }
}

function applyDestructiveBlurRedaction(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): void {
  // Aggressively downsample into an 8..14px grid so underlying glyph strokes are irreversibly destroyed.
  const aspect = rw / Math.max(1, rh);
  let tinyW = clamp(Math.round(Math.sqrt(110 * aspect)), 6, 14);
  let tinyH = clamp(Math.round(Math.sqrt(110 / Math.max(0.15, aspect))), 6, 14);
  tinyW = Math.min(tinyW, Math.max(1, rw));
  tinyH = Math.min(tinyH, Math.max(1, rh));

  const tinyCanvas = document.createElement("canvas");
  tinyCanvas.width = tinyW;
  tinyCanvas.height = tinyH;
  const tinyCtx = tinyCanvas.getContext("2d");
  if (!tinyCtx) {
    // Safe fallback to solid blackout if 2D context is unavailable
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(rx, ry, rw, rh);
    return;
  }

  tinyCtx.imageSmoothingEnabled = true;
  tinyCtx.imageSmoothingQuality = "medium";
  tinyCtx.drawImage(sourceCanvas, rx, ry, rw, rh, 0, 0, tinyW, tinyH);

  // Two 3x3 box-blur passes at the tiny resolution further eliminate residual spatial frequency.
  if (tinyW >= 2 && tinyH >= 2) {
    const imgData = tinyCtx.getImageData(0, 0, tinyW, tinyH);
    applyBoxBlurPass(imgData.data, tinyW, tinyH);
    applyBoxBlurPass(imgData.data, tinyW, tinyH);
    tinyCtx.putImageData(imgData, 0, 0);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // Slightly overscan by 1px on each side while clipped to prevent dark edge fringes
  ctx.drawImage(tinyCanvas, 0, 0, tinyW, tinyH, rx - 1, ry - 1, rw + 2, rh + 2);

  // Subtle frosted privacy veil
  ctx.fillStyle = "rgba(241, 245, 249, 0.16)";
  ctx.fillRect(rx, ry, rw, rh);
  ctx.restore();
}

export async function compositeAnnotationsOnCanvas(
  sourceCanvas: HTMLCanvasElement,
  annotations: PageAnnotations,
): Promise<HTMLCanvasElement> {
  if (annotations.redactions.length === 0 && annotations.signatures.length === 0) {
    return sourceCanvas;
  }

  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const ctx = output.getContext("2d");
  if (!ctx) {
    throw new Error("Failed to acquire 2D canvas context for annotation compositing.");
  }

  ctx.drawImage(sourceCanvas, 0, 0);

  // 1. Apply destructive redactions first
  for (const box of annotations.redactions) {
    const rx = clamp(Math.round(box.x * width), 0, width);
    const ry = clamp(Math.round(box.y * height), 0, height);
    const rw = clamp(Math.round(box.w * width), 0, width - rx);
    const rh = clamp(Math.round(box.h * height), 0, height - ry);
    if (rw <= 0 || rh <= 0) continue;

    if (box.style === "blackout") {
      ctx.fillStyle = "#0b0d10";
      ctx.fillRect(rx, ry, rw, rh);
    } else {
      applyDestructiveBlurRedaction(ctx, output, rx, ry, rw, rh);
    }
  }

  // 2. Composite signature overlays cleanly on top
  if (annotations.signatures.length > 0) {
    const loadedImages = await Promise.all(
      annotations.signatures.map((sig) => loadImage(sig.dataUrl)),
    );

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    for (let i = 0; i < annotations.signatures.length; i++) {
      const sig = annotations.signatures[i];
      const img = loadedImages[i];
      if (!img) continue;

      const sx = sig.x * width;
      const sy = sig.y * height;
      const sw = sig.w * width;
      const sh = sig.h * height;
      if (sw <= 0 || sh <= 0) continue;

      ctx.drawImage(img, sx, sy, sw, sh);
    }
  }

  return output;
}

const PAPER_WHITE_LUMA_THRESHOLD = 215;
const SOLID_INK_LUMA_KNEE = 95;
const SIGNATURE_CROP_PADDING_PX = 8;

export function extractCleanSignatureDataUrl(
  sourceCanvas: HTMLCanvasElement,
  inkTint: "original" | "black" | "blue" = "black",
): string {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext("2d");

  if (!srcCtx || width <= 0 || height <= 0) {
    const fallback = document.createElement("canvas");
    fallback.width = 16;
    fallback.height = 16;
    return fallback.toDataURL("image/png");
  }

  const imageData = srcCtx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  const lumaSpan = PAPER_WHITE_LUMA_THRESHOLD - SOLID_INK_LUMA_KNEE;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const srcAlpha = data[idx + 3];
      if (srcAlpha === 0) {
        continue;
      }

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      if (luma > PAPER_WHITE_LUMA_THRESHOLD) {
        data[idx + 3] = 0;
        continue;
      }

      const normalizedDarkness = clamp((PAPER_WHITE_LUMA_THRESHOLD - luma) / lumaSpan, 0, 1);
      const smoothAlpha = Math.pow(normalizedDarkness, 0.85);
      const outAlpha = Math.round(clamp(smoothAlpha * srcAlpha, 0, 255));

      if (outAlpha <= 4) {
        data[idx + 3] = 0;
        continue;
      }

      if (inkTint === "black") {
        data[idx] = 11;
        data[idx + 1] = 13;
        data[idx + 2] = 16;
      } else if (inkTint === "blue") {
        data[idx] = 29;
        data[idx + 1] = 78;
        data[idx + 2] = 216;
      }
      data[idx + 3] = outAlpha;

      if (outAlpha > 12) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    const empty = document.createElement("canvas");
    empty.width = 16;
    empty.height = 16;
    return empty.toDataURL("image/png");
  }

  const processedCanvas = document.createElement("canvas");
  processedCanvas.width = width;
  processedCanvas.height = height;
  const processedCtx = processedCanvas.getContext("2d");
  if (!processedCtx) {
    return sourceCanvas.toDataURL("image/png");
  }
  processedCtx.putImageData(imageData, 0, 0);

  const inkW = maxX - minX + 1;
  const inkH = maxY - minY + 1;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = inkW + SIGNATURE_CROP_PADDING_PX * 2;
  outCanvas.height = inkH + SIGNATURE_CROP_PADDING_PX * 2;

  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) {
    return processedCanvas.toDataURL("image/png");
  }

  outCtx.drawImage(
    processedCanvas,
    minX,
    minY,
    inkW,
    inkH,
    SIGNATURE_CROP_PADDING_PX,
    SIGNATURE_CROP_PADDING_PX,
    inkW,
    inkH,
  );

  return outCanvas.toDataURL("image/png");
}
