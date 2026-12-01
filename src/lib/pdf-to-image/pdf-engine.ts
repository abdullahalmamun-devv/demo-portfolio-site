import {
  optimizeCanvasToTargetSize,
  type TargetFileSizePreset,
} from "../document-scanner/size-optimizer";
import { buildZipBlob, type ZipFileEntry } from "../document-scanner/zip-export";
import type { PDFDocumentProxy } from "./vendor/pdf.min.mjs";

export type { PDFDocumentProxy, TargetFileSizePreset };

export type RasterImageFormat = "jpeg" | "png" | "webp";
export type RasterDpiPreset = 150 | 200 | 300;
export type RasterBackgroundMode = "white" | "transparent";
export type BulkZipStructure = "folders" | "flat";

export interface LoadedPdfDocument {
  doc: PDFDocumentProxy;
  pageCount: number;
  fileName: string;
  fileBytes: number;
}

export class PdfPasswordRequiredError extends Error {
  readonly isIncorrectPassword: boolean;

  constructor(isIncorrectPassword: boolean) {
    super(isIncorrectPassword ? "Incorrect PDF password." : "This PDF is password-protected.");
    this.name = "PdfPasswordRequiredError";
    this.isIncorrectPassword = isIncorrectPassword;
  }
}

export interface BulkPdfConversionItem {
  id: string;
  fileName: string;
  doc: PDFDocumentProxy;
  selectedPages: number[]; // sorted 1-based page numbers
}

export interface BulkConversionProgress {
  completedPages: number;
  totalPages: number;
  currentFileName: string;
  currentPageNumber: number;
}

export interface SingleImageConversionResult {
  kind: "single";
  blob: Blob;
  fileName: string;
  mimeType: string;
  bytes: number;
  width: number;
  height: number;
}

export interface ZipBatchConversionResult {
  kind: "zip";
  blob: Blob;
  fileName: string;
  bytes: number;
  imageCount: number;
  pdfCount: number;
}

export type BulkConversionResult = SingleImageConversionResult | ZipBatchConversionResult;

export interface SinglePageConversionOptions {
  format: RasterImageFormat;
  dpi: RasterDpiPreset;
  background: RasterBackgroundMode;
  targetSize: TargetFileSizePreset;
  maxEdgePx?: number;
  pagePadLength?: number;
}

type PdfJsModule = typeof import("./vendor/pdf.min.mjs");

const WORKER_PUBLIC_URL = "/pdfjs/pdf.worker.min.mjs";
const DEFAULT_MAX_EDGE_PX = 4096;

let cachedPdfJsPromise: Promise<PdfJsModule> | null = null;
let cachedWorkerBlobUrl: string | null = null;

function formatToExtension(format: RasterImageFormat): string {
  switch (format) {
    case "jpeg":
      return "jpg";
    case "png":
      return "png";
    case "webp":
      return "webp";
  }
}

function formatToMimeType(format: RasterImageFormat): string {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
  }
}

function sanitizeFileStem(fileName: string): string {
  const withoutPdfExt = fileName.replace(/\.pdf$/i, "");
  const cleaned = withoutPdfExt
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");

  return cleaned.length > 0 ? cleaned : "document";
}

function createAbortError(): DOMException {
  return new DOMException("Conversion cancelled", "AbortError");
}

function releaseCanvasMemory(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function yieldToMainThread(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Loads Mozilla pdf.js v4 ESM bundle and configures its Web Worker from a same-origin
 * Blob URL once per browser session.
 */
export function loadPdfJs(): Promise<PdfJsModule> {
  if (cachedPdfJsPromise) {
    return cachedPdfJsPromise;
  }

  cachedPdfJsPromise = (async () => {
    const pdfjs = await import("./vendor/pdf.min.mjs");

    if (!cachedWorkerBlobUrl) {
      const response = await fetch(WORKER_PUBLIC_URL);
      if (!response.ok) {
        throw new Error(`Failed to load PDF worker (${response.status} ${response.statusText}).`);
      }
      const workerSource = await response.text();
      const workerBlob = new Blob([workerSource], { type: "text/javascript" });
      cachedWorkerBlobUrl = URL.createObjectURL(workerBlob);
    }

    pdfjs.GlobalWorkerOptions.workerSrc = cachedWorkerBlobUrl;
    return pdfjs;
  })().catch((err: unknown) => {
    cachedPdfJsPromise = null;
    throw err;
  });

  return cachedPdfJsPromise;
}

/**
 * Parses a local PDF File object completely client-side via pdf.js.
 * Throws PdfPasswordRequiredError when a password is missing or invalid.
 */
export async function loadPdfDocumentFromFile(
  file: File,
  password?: string,
): Promise<LoadedPdfDocument> {
  const pdfjs = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);

  const loadingTask = pdfjs.getDocument({
    data,
    password,
    isEvalSupported: false,
  });

  try {
    const doc = await loadingTask.promise;
    return {
      doc,
      pageCount: doc.numPages,
      fileName: file.name,
      fileBytes: file.size,
    };
  } catch (err: unknown) {
    void loadingTask.destroy().catch(() => {});

    if (
      err &&
      typeof err === "object" &&
      "name" in err &&
      (err as { name?: unknown }).name === "PasswordException"
    ) {
      const code = "code" in err ? Number((err as { code?: unknown }).code) : 0;
      const isIncorrect = code === pdfjs.PasswordResponses.INCORRECT_PASSWORD;
      throw new PdfPasswordRequiredError(isIncorrect);
    }

    throw err;
  }
}

/**
 * Parses a page selection expression such as "all", "", or "1, 3-5, 8" (including reversed
 * ranges like "5-3") into a deduplicated, sorted array of 1-based page numbers clamped to
 * [1..totalPages].
 */
export function parsePageRangeExpression(expr: string, totalPages: number): number[] {
  if (!Number.isFinite(totalPages) || totalPages < 1) {
    return [];
  }

  const safeTotal = Math.floor(totalPages);
  const normalized = expr.trim().toLowerCase();

  if (normalized === "" || normalized === "all") {
    return Array.from({ length: safeTotal }, (_, idx) => idx + 1);
  }

  const clampPage = (value: number): number => Math.min(safeTotal, Math.max(1, value));
  const selected = new Set<number>();
  const tokens = normalized.split(/[,;]+/);

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) continue;

    const rangeMatch = /^(-?\d+)\s*[-–]\s*(-?\d+)$/.exec(token);
    if (rangeMatch) {
      const rawStart = Number.parseInt(rangeMatch[1], 10);
      const rawEnd = Number.parseInt(rangeMatch[2], 10);
      if (Number.isNaN(rawStart) || Number.isNaN(rawEnd)) continue;

      const low = clampPage(Math.min(rawStart, rawEnd));
      const high = clampPage(Math.max(rawStart, rawEnd));
      for (let page = low; page <= high; page++) {
        selected.add(page);
      }
      continue;
    }

    if (/^-?\d+$/.test(token)) {
      const single = Number.parseInt(token, 10);
      if (!Number.isNaN(single)) {
        selected.add(clampPage(single));
      }
    }
  }

  return Array.from(selected).sort((a, b) => a - b);
}

/**
 * Renders a 1-based PDF page onto a fresh offscreen canvas at the target DPI,
 * capping the maximum edge cleanly to protect mobile/desktop GPU memory.
 */
export async function renderPdfPageToCanvas(
  doc: PDFDocumentProxy,
  pageNumber: number,
  options: {
    dpi: RasterDpiPreset | number;
    background?: RasterBackgroundMode;
    maxEdgePx?: number;
  },
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);

  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const requestedScale = Math.max(0.1, options.dpi / 72);
    const maxEdgePx = options.maxEdgePx ?? DEFAULT_MAX_EDGE_PX;
    const maxBaseDim = Math.max(1, baseViewport.width, baseViewport.height);
    const clampedScale = Math.min(requestedScale, maxEdgePx / maxBaseDim);

    const viewport = page.getViewport({ scale: clampedScale });
    const width = Math.max(1, Math.round(viewport.width));
    const height = Math.max(1, Math.round(viewport.height));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      releaseCanvasMemory(canvas);
      throw new Error("Could not acquire 2D canvas context for PDF rasterization.");
    }

    const background = options.background ?? "white";
    if (background !== "transparent") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }

    const renderTask = page.render({
      canvasContext: ctx,
      viewport,
      background: background === "transparent" ? "rgba(0,0,0,0)" : "#ffffff",
    });

    await renderTask.promise;
    return canvas;
  } finally {
    page.cleanup();
  }
}

/**
 * Renders a lightweight JPEG preview thumbnail for a PDF page and immediately releases
 * the temporary offscreen canvas backing store.
 */
export async function renderPdfThumbnailDataUrl(
  doc: PDFDocumentProxy,
  pageNumber: number,
  maxWidth = 220,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const canvas = document.createElement("canvas");

  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const safeMaxWidth = Math.max(48, maxWidth);
    const widthScale = safeMaxWidth / Math.max(1, baseViewport.width);
    const heightScale = (safeMaxWidth * 2.5) / Math.max(1, baseViewport.height);
    const scale = Math.max(0.05, Math.min(widthScale, heightScale));

    const viewport = page.getViewport({ scale });
    const width = Math.max(1, Math.round(viewport.width));
    const height = Math.max(1, Math.round(viewport.height));

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context for thumbnail preview.");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    await page.render({
      canvasContext: ctx,
      viewport,
      background: "#ffffff",
    }).promise;

    const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    return { dataUrl, width, height };
  } finally {
    releaseCanvasMemory(canvas);
    page.cleanup();
  }
}

/**
 * Renders and encodes a single PDF page to the requested raster format & target size preset,
 * immediately releasing the offscreen canvas afterward.
 */
export async function convertSinglePdfPageToBlob(
  doc: PDFDocumentProxy,
  pageNumber: number,
  fileName: string,
  options: SinglePageConversionOptions,
): Promise<SingleImageConversionResult> {
  const effectiveBackground: RasterBackgroundMode =
    options.format === "jpeg" ? "white" : options.background;

  const canvas = await renderPdfPageToCanvas(doc, pageNumber, {
    dpi: options.dpi,
    background: effectiveBackground,
    maxEdgePx: options.maxEdgePx,
  });

  try {
    const optimized = await optimizeCanvasToTargetSize(canvas, options.format, options.targetSize);

    const stem = sanitizeFileStem(fileName);
    const ext = formatToExtension(options.format);
    const padWidth = Math.max(
      2,
      options.pagePadLength ?? String(Math.max(doc.numPages, pageNumber)).length,
    );
    const paddedPage = String(pageNumber).padStart(padWidth, "0");

    return {
      kind: "single",
      blob: optimized.blob,
      fileName: `${stem}-p${paddedPage}.${ext}`,
      mimeType: formatToMimeType(options.format),
      bytes: optimized.bytes,
      width: optimized.width,
      height: optimized.height,
    };
  } finally {
    releaseCanvasMemory(canvas);
  }
}

/**
 * Sequentially converts one or more loaded PDFs and their selected pages into either a
 * single image (when total selected pages === 1) or a structured ZIP archive.
 */
export async function convertPdfBatchToImages(
  items: BulkPdfConversionItem[],
  options: {
    format: RasterImageFormat;
    dpi: RasterDpiPreset;
    background: RasterBackgroundMode;
    targetSize: TargetFileSizePreset;
    zipStructure: BulkZipStructure;
    onProgress?: (p: BulkConversionProgress) => void;
    signal?: AbortSignal;
  },
): Promise<BulkConversionResult> {
  const activeItems = items.filter((item) => item.selectedPages.length > 0);
  const totalPages = activeItems.reduce((sum, item) => sum + item.selectedPages.length, 0);

  if (totalPages === 0) {
    throw new Error("Select at least one PDF page to convert.");
  }

  if (options.signal?.aborted) {
    throw createAbortError();
  }

  if (totalPages === 1) {
    const singleItem = activeItems[0];
    const singlePage = singleItem.selectedPages[0];

    options.onProgress?.({
      completedPages: 0,
      totalPages: 1,
      currentFileName: singleItem.fileName,
      currentPageNumber: singlePage,
    });

    const result = await convertSinglePdfPageToBlob(
      singleItem.doc,
      singlePage,
      singleItem.fileName,
      {
        format: options.format,
        dpi: options.dpi,
        background: options.background,
        targetSize: options.targetSize,
        pagePadLength: Math.max(2, String(singleItem.doc.numPages).length),
      },
    );

    if (options.signal?.aborted) {
      throw createAbortError();
    }

    options.onProgress?.({
      completedPages: 1,
      totalPages: 1,
      currentFileName: singleItem.fileName,
      currentPageNumber: singlePage,
    });

    return result;
  }

  const effectiveBackground: RasterBackgroundMode =
    options.format === "jpeg" ? "white" : options.background;
  const ext = formatToExtension(options.format);
  const entries: ZipFileEntry[] = [];
  const usedFolderStems = new Set<string>();
  let completedPages = 0;

  const allocateUniqueStem = (rawFileName: string): string => {
    const base = sanitizeFileStem(rawFileName);
    const lowerBase = base.toLowerCase();
    if (!usedFolderStems.has(lowerBase)) {
      usedFolderStems.add(lowerBase);
      return base;
    }

    let suffix = 2;
    while (true) {
      const candidate = `${base}-${suffix}`;
      const lowerCandidate = candidate.toLowerCase();
      if (!usedFolderStems.has(lowerCandidate)) {
        usedFolderStems.add(lowerCandidate);
        return candidate;
      }
      suffix += 1;
    }
  };

  for (const item of activeItems) {
    const safeStem = allocateUniqueStem(item.fileName);
    const maxPageNum = item.selectedPages.reduce(
      (max, p) => (p > max ? p : max),
      item.doc.numPages,
    );
    const padWidth = Math.max(2, String(maxPageNum).length);

    for (const pageNumber of item.selectedPages) {
      if (options.signal?.aborted) {
        throw createAbortError();
      }

      if (completedPages === 0) {
        options.onProgress?.({
          completedPages: 0,
          totalPages,
          currentFileName: item.fileName,
          currentPageNumber: pageNumber,
        });
      }

      const canvas = await renderPdfPageToCanvas(item.doc, pageNumber, {
        dpi: options.dpi,
        background: effectiveBackground,
      });

      let pageBytes: Uint8Array;
      try {
        const optimized = await optimizeCanvasToTargetSize(
          canvas,
          options.format,
          options.targetSize,
        );
        pageBytes = new Uint8Array(await optimized.blob.arrayBuffer());
      } finally {
        releaseCanvasMemory(canvas);
      }

      if (options.signal?.aborted) {
        throw createAbortError();
      }

      const paddedPage = String(pageNumber).padStart(padWidth, "0");
      const entryName =
        activeItems.length > 1 && options.zipStructure === "folders"
          ? `${safeStem}/${safeStem}-p${paddedPage}.${ext}`
          : `${safeStem}-p${paddedPage}.${ext}`;

      entries.push({
        name: entryName,
        data: pageBytes,
      });

      completedPages += 1;
      options.onProgress?.({
        completedPages,
        totalPages,
        currentFileName: item.fileName,
        currentPageNumber: pageNumber,
      });

      await yieldToMainThread();
    }
  }

  const zipBlob = buildZipBlob(entries);
  const zipFileName =
    activeItems.length === 1
      ? `${sanitizeFileStem(activeItems[0].fileName)}-${ext}.zip`
      : `raster-bulk-${activeItems.length}-pdfs-${ext}.zip`;

  return {
    kind: "zip",
    blob: zipBlob,
    fileName: zipFileName,
    bytes: zipBlob.size,
    imageCount: entries.length,
    pdfCount: activeItems.length,
  };
}
