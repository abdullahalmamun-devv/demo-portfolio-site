/**
 * Pure TypeScript PDF 1.4 binary writer & print utility (zero external dependencies).
 * Embeds JPEG streams directly via /DCTDecode with exact byte-offset xref tables.
 */

export type PdfPageSizeMode = "fit" | "a4" | "custom";

export interface PdfPageInput {
  canvas: HTMLCanvasElement;
  jpegBytes?: Uint8Array;
  widthPx?: number;
  heightPx?: number;
}

export interface PdfExportOptions {
  pageSize?: PdfPageSizeMode;
  marginPt?: number;
  jpegQuality?: number;
  title?: string;
  customWidthPx?: number;
  customHeightPx?: number;
}

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PX_TO_PT = 72 / 96;
const MIN_FIT_PAGE_PT = 72;
const MAX_FIT_PAGE_PT = 2400;
const MIN_CUSTOM_PAGE_PT = 36;
const MAX_PDF_PAGE_PT = 14400;
const LANDSCAPE_ASPECT_THRESHOLD = 1.15;

const textEncoder = new TextEncoder();

function formatPdfNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function escapePdfLiteralString(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    // Keep printable ASCII safe for PDFDocEncoding literal strings
    if (code < 32 || code > 126) continue;
    const ch = input[i];
    if (ch === "\\" || ch === "(" || ch === ")") {
      out += `\\${ch}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function formatPdfCreationDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `D:${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode canvas to JPEG for PDF export."));
          return;
        }
        blob
          .arrayBuffer()
          .then((buffer) => resolve(new Uint8Array(buffer)))
          .catch(reject);
      },
      "image/jpeg",
      quality,
    );
  });
}

function concatUint8Arrays(chunks: Uint8Array[], totalLength: number): Uint8Array<ArrayBuffer> {
  const combined = new Uint8Array(new ArrayBuffer(totalLength));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

interface PreparedPdfPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  pageWidthPt: number;
  pageHeightPt: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

export async function buildPdfFromCanvases(
  pages: PdfPageInput[],
  options?: PdfExportOptions,
): Promise<Blob> {
  if (pages.length === 0) {
    throw new Error("Cannot build a PDF without at least one page.");
  }

  const pageSize: PdfPageSizeMode = options?.pageSize ?? "fit";
  const defaultMarginPt = pageSize === "a4" ? 18 : 0;
  const marginPt = Math.max(0, options?.marginPt ?? defaultMarginPt);
  const jpegQuality = Math.min(1, Math.max(0.1, options?.jpegQuality ?? 0.9));
  const title = options?.title?.trim() || "Scanned Document";

  const preparedPages: PreparedPdfPage[] = [];
  for (const page of pages) {
    const widthPx = Math.max(1, Math.round(page.widthPx ?? page.canvas.width));
    const heightPx = Math.max(1, Math.round(page.heightPx ?? page.canvas.height));
    const jpegBytes = page.jpegBytes ?? (await canvasToJpegBytes(page.canvas, jpegQuality));

    let pageWidthPt: number;
    let pageHeightPt: number;
    let drawX: number;
    let drawY: number;
    let drawW: number;
    let drawH: number;

    if (pageSize === "fit") {
      const baseScale = A4_WIDTH_PT / Math.max(1, widthPx);
      pageWidthPt = widthPx * baseScale;
      pageHeightPt = heightPx * baseScale;

      const maxDim = Math.max(pageWidthPt, pageHeightPt);
      if (maxDim > MAX_FIT_PAGE_PT) {
        const shrink = MAX_FIT_PAGE_PT / maxDim;
        pageWidthPt *= shrink;
        pageHeightPt *= shrink;
      }

      const minDim = Math.min(pageWidthPt, pageHeightPt);
      if (minDim < MIN_FIT_PAGE_PT) {
        const boost = MIN_FIT_PAGE_PT / Math.max(1e-3, minDim);
        const safeBoost = Math.min(boost, MAX_PDF_PAGE_PT / Math.max(pageWidthPt, pageHeightPt));
        pageWidthPt *= safeBoost;
        pageHeightPt *= safeBoost;
      }

      if (marginPt > 0) {
        const safeMargin = Math.min(marginPt, pageWidthPt * 0.25, pageHeightPt * 0.25);
        const availW = Math.max(1, pageWidthPt - safeMargin * 2);
        const availH = Math.max(1, pageHeightPt - safeMargin * 2);
        const fitScale = Math.min(availW / widthPx, availH / heightPx);

        drawW = widthPx * fitScale;
        drawH = heightPx * fitScale;
        drawX = (pageWidthPt - drawW) / 2;
        drawY = (pageHeightPt - drawH) / 2;
      } else {
        drawX = 0;
        drawY = 0;
        drawW = pageWidthPt;
        drawH = pageHeightPt;
      }
    } else if (pageSize === "custom") {
      const customW =
        typeof options?.customWidthPx === "number" &&
        Number.isFinite(options.customWidthPx) &&
        options.customWidthPx > 0
          ? options.customWidthPx
          : widthPx;
      const customH =
        typeof options?.customHeightPx === "number" &&
        Number.isFinite(options.customHeightPx) &&
        options.customHeightPx > 0
          ? options.customHeightPx
          : heightPx;

      pageWidthPt = customW * PX_TO_PT;
      pageHeightPt = customH * PX_TO_PT;

      const maxDim = Math.max(pageWidthPt, pageHeightPt);
      if (maxDim > MAX_PDF_PAGE_PT) {
        const shrink = MAX_PDF_PAGE_PT / maxDim;
        pageWidthPt *= shrink;
        pageHeightPt *= shrink;
      }

      const minDim = Math.min(pageWidthPt, pageHeightPt);
      if (minDim < MIN_CUSTOM_PAGE_PT) {
        const boost = MIN_CUSTOM_PAGE_PT / Math.max(1e-3, minDim);
        const safeBoost = Math.min(boost, MAX_PDF_PAGE_PT / Math.max(pageWidthPt, pageHeightPt));
        pageWidthPt *= safeBoost;
        pageHeightPt *= safeBoost;
      }

      if (marginPt > 0) {
        const safeMargin = Math.min(marginPt, pageWidthPt * 0.25, pageHeightPt * 0.25);
        drawX = safeMargin;
        drawY = safeMargin;
        drawW = Math.max(1, pageWidthPt - safeMargin * 2);
        drawH = Math.max(1, pageHeightPt - safeMargin * 2);
      } else {
        drawX = 0;
        drawY = 0;
        drawW = pageWidthPt;
        drawH = pageHeightPt;
      }
    } else {
      const isLandscape = widthPx > heightPx * LANDSCAPE_ASPECT_THRESHOLD;
      pageWidthPt = isLandscape ? A4_HEIGHT_PT : A4_WIDTH_PT;
      pageHeightPt = isLandscape ? A4_WIDTH_PT : A4_HEIGHT_PT;

      const safeMargin = Math.min(marginPt, pageWidthPt * 0.25, pageHeightPt * 0.25);
      const availW = Math.max(1, pageWidthPt - safeMargin * 2);
      const availH = Math.max(1, pageHeightPt - safeMargin * 2);
      const scale = Math.min(availW / widthPx, availH / heightPx);

      drawW = widthPx * scale;
      drawH = heightPx * scale;
      drawX = (pageWidthPt - drawW) / 2;
      drawY = (pageHeightPt - drawH) / 2;
    }

    preparedPages.push({
      jpegBytes,
      widthPx,
      heightPx,
      pageWidthPt,
      pageHeightPt,
      drawX,
      drawY,
      drawW,
      drawH,
    });
  }

  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushBytes = (bytes: Uint8Array): void => {
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  };

  const pushText = (text: string): void => {
    pushBytes(textEncoder.encode(text));
  };

  // PDF 1.4 header + recommended binary comment line (4 high-bit bytes)
  pushText("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object allocation:
  // 1 = Catalog, 2 = Pages, 3 = Info
  // For page i (0-based):
  //   pageObjId    = 4 + i * 3
  //   imageObjId   = 5 + i * 3
  //   contentObjId = 6 + i * 3
  const totalObjects = 3 + preparedPages.length * 3;
  const offsets = new Array<number>(totalObjects + 1).fill(0);

  const beginObject = (id: number): void => {
    offsets[id] = byteOffset;
    pushText(`${id} 0 obj\n`);
  };

  const endObject = (): void => {
    pushText("\nendobj\n");
  };

  // Object 1: Catalog
  beginObject(1);
  pushText("<< /Type /Catalog /Pages 2 0 R >>");
  endObject();

  // Object 2: Pages
  const kidRefs = preparedPages.map((_, i) => `${4 + i * 3} 0 R`).join(" ");
  beginObject(2);
  pushText(`<< /Type /Pages /Kids [${kidRefs}] /Count ${preparedPages.length} >>`);
  endObject();

  // Object 3: Info
  const escapedTitle = escapePdfLiteralString(title);
  const creationDate = formatPdfCreationDate(new Date());
  beginObject(3);
  pushText(
    `<< /Title (${escapedTitle}) /Producer (Rectify 2.0 PDF Engine) /CreationDate (${creationDate}) >>`,
  );
  endObject();

  // Page, Image XObject, and Content Stream objects
  for (let i = 0; i < preparedPages.length; i++) {
    const page = preparedPages[i];
    const pageObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;
    const contentObjId = 6 + i * 3;

    // Page object
    beginObject(pageObjId);
    pushText(
      `<< /Type /Page /Parent 2 0 R ` +
        `/MediaBox [0 0 ${formatPdfNumber(page.pageWidthPt)} ${formatPdfNumber(page.pageHeightPt)}] ` +
        `/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ${imageObjId} 0 R >> >> ` +
        `/Contents ${contentObjId} 0 R >>`,
    );
    endObject();

    // Image XObject (DCTDecode raw JPEG binary stream)
    beginObject(imageObjId);
    pushText(
      `<< /Type /XObject /Subtype /Image ` +
        `/Width ${page.widthPx} /Height ${page.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 ` +
        `/Filter /DCTDecode /Length ${page.jpegBytes.byteLength} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushText("\nendstream");
    endObject();

    // Content stream placing /Im0 with exact aspect-preserving CTM
    const contentStream =
      `q\n` +
      `${formatPdfNumber(page.drawW)} 0 0 ${formatPdfNumber(page.drawH)} ` +
      `${formatPdfNumber(page.drawX)} ${formatPdfNumber(page.drawY)} cm\n` +
      `/Im0 Do\n` +
      `Q\n`;
    const contentBytes = textEncoder.encode(contentStream);

    beginObject(contentObjId);
    pushText(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushText("endstream");
    endObject();
  }

  // Exact byte-offset xref table
  const xrefOffset = byteOffset;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjects; id++) {
    const paddedOffset = String(offsets[id]).padStart(10, "0");
    pushText(`${paddedOffset} 00000 n \n`);
  }

  // Trailer & EOF
  pushText(
    `trailer\n` +
      `<< /Size ${totalObjects + 1} /Root 1 0 R /Info 3 0 R >>\n` +
      `startxref\n` +
      `${xrefOffset}\n` +
      `%%EOF\n`,
  );

  const pdfBytes = concatUint8Arrays(chunks, byteOffset);
  return new Blob([pdfBytes], { type: "application/pdf" });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function printCanvases(
  canvases: HTMLCanvasElement[],
  options?: { title?: string; pageSize?: "fit" | "a4" },
): void {
  if (canvases.length === 0 || typeof document === "undefined") {
    return;
  }

  const pageSize = options?.pageSize ?? "fit";
  const pageImages = canvases.map((canvas) => ({
    src: canvas.toDataURL("image/jpeg", 0.92),
    isLandscape: canvas.width > canvas.height * LANDSCAPE_ASPECT_THRESHOLD,
  }));

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  let cleanedUp = false;
  let fallbackTimer: number | null = null;
  const cleanup = (): void => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    iframe.remove();
  };

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    cleanup();
    return;
  }

  const safeTitle = escapeHtml(options?.title?.trim() || "Scanned Document");
  const pagesHtml = pageImages
    .map(
      (page, idx) =>
        `<div class="print-page${page.isLandscape ? " landscape" : ""}">` +
        `<img src="${page.src}" alt="Page ${idx + 1}" />` +
        `</div>`,
    )
    .join("");

  const pageStyles =
    pageSize === "a4"
      ? `
      @page {
        size: A4;
        margin: 0;
      }
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      html, body {
        background: #ffffff;
        width: 100%;
        height: 100%;
      }
      .print-page {
        width: 210mm;
        height: 297mm;
        padding: 6mm;
        display: flex;
        align-items: center;
        justify-content: center;
        page-break-after: always;
        break-after: page;
        overflow: hidden;
      }
      .print-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .print-page img {
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
        display: block;
      }`
      : `
      @page {
        margin: 8mm;
      }
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      html, body {
        background: #ffffff;
        width: 100%;
      }
      .print-page {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        page-break-after: always;
        break-after: page;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .print-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .print-page img {
        max-width: 100%;
        max-height: 100vh;
        width: auto;
        height: auto;
        object-fit: contain;
        display: block;
      }`;

  doc.open();
  doc.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <style>${pageStyles}
    </style>
  </head>
  <body>${pagesHtml}</body>
</html>`);
  doc.close();

  const triggerPrint = (): void => {
    if (cleanedUp) return;
    try {
      win.addEventListener("afterprint", cleanup, { once: true });
      fallbackTimer = window.setTimeout(cleanup, 60_000);
      win.focus();
      win.print();
    } catch {
      cleanup();
    }
  };

  const images = Array.from(doc.querySelectorAll("img"));
  if (images.length === 0) {
    triggerPrint();
    return;
  }

  let remaining = images.length;
  let started = false;
  const onAssetSettled = (): void => {
    remaining -= 1;
    if (remaining <= 0 && !started) {
      started = true;
      window.setTimeout(triggerPrint, 50);
    }
  };

  for (const img of images) {
    if (img.complete && img.naturalWidth > 0) {
      onAssetSettled();
    } else {
      img.addEventListener("load", onAssetSettled, { once: true });
      img.addEventListener("error", onAssetSettled, { once: true });
    }
  }

  // Safety trigger if any image event never fires
  window.setTimeout(() => {
    if (!started) {
      started = true;
      triggerPrint();
    }
  }, 3000);
}

export function printCanvasesA4(canvases: HTMLCanvasElement[], title?: string): void {
  printCanvases(canvases, { title, pageSize: "a4" });
}
