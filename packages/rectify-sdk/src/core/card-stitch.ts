import { loadNormalizedImageCanvases } from "./perspective.js";
import { canvasToOptimizedFile } from "./filters.js";

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TwoSidedSheetLayout {
  sheetWidth: number;
  sheetHeight: number;
  front: RectBox;
  back: RectBox;
}

/**
 * Computes a balanced, print-ready A4 layout placing Front (top) and Back (bottom)
 * centered with equal horizontal scale, clean margins, and guaranteed zero overlap.
 */
export function computeTwoSidedSheetLayout(
  frontW: number,
  frontH: number,
  backW: number,
  backH: number,
  sheetWidth = 1240,
  sheetHeight = 1754,
): TwoSidedSheetLayout {
  const safeFW = Math.max(1, frontW);
  const safeFH = Math.max(1, frontH);
  const safeBW = Math.max(1, backW);
  const safeBH = Math.max(1, backH);

  const marginX = Math.round(sheetWidth * 0.11); // ~136px left/right margin
  const marginY = Math.round(sheetHeight * 0.085); // ~149px top/bottom margin
  const gapY = Math.round(sheetHeight * 0.055); // ~96px clean spacing between front & back

  const maxCardW = sheetWidth - marginX * 2;
  const maxSlotH = Math.floor((sheetHeight - marginY * 2 - gapY) / 2);

  const fitBox = (w: number, h: number) => {
    const scale = Math.min(maxCardW / w, maxSlotH / h);
    return {
      width: Math.max(16, Math.round(w * scale)),
      height: Math.max(16, Math.round(h * scale)),
    };
  };

  const fSize = fitBox(safeFW, safeFH);
  const bSize = fitBox(safeBW, safeBH);

  // Vertically center the combined Front + Gap + Back stack on the A4 sheet
  const stackH = fSize.height + gapY + bSize.height;
  const startY = Math.max(marginY, Math.round((sheetHeight - stackH) / 2));

  return {
    sheetWidth,
    sheetHeight,
    front: {
      x: Math.round((sheetWidth - fSize.width) / 2),
      y: startY,
      width: fSize.width,
      height: fSize.height,
    },
    back: {
      x: Math.round((sheetWidth - bSize.width) / 2),
      y: startY + fSize.height + gapY,
      width: bSize.width,
      height: bSize.height,
    },
  };
}

/**
 * Stitches two already-processed image files (e.g. Guardian NID Front + Back) onto a single
 * crisp snow-white print-ready A4 WebP sheet (1240x1754, 100% browser-side, R2 passthrough safe).
 */
export async function stitchTwoSidedCardToFile(
  frontFile: File,
  backFile: File,
  outputFileName = "rectify-id-card-a4.webp",
): Promise<File> {
  const [frontLoaded, backLoaded] = await Promise.all([
    loadNormalizedImageCanvases(frontFile, 1600, 960),
    loadNormalizedImageCanvases(backFile, 1600, 960),
  ]);

  const frontCanvas = frontLoaded.exportCanvas;
  const backCanvas = backLoaded.exportCanvas;
  const layout = computeTwoSidedSheetLayout(
    frontCanvas.width,
    frontCanvas.height,
    backCanvas.width,
    backCanvas.height,
  );

  const sheet = document.createElement("canvas");
  sheet.width = layout.sheetWidth;
  sheet.height = layout.sheetHeight;
  const ctx = sheet.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize canvas for two-sided card layout");
  }

  // Snow-white A4 print background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, layout.sheetWidth, layout.sheetHeight);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const drawFramedCard = (img: HTMLCanvasElement, box: RectBox) => {
    ctx.drawImage(img, box.x, box.y, box.width, box.height);
    // Subtle photocopy hairline frame so white-edged cards stay cleanly defined on A4
    ctx.strokeStyle = "rgba(15, 23, 42, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.width - 1, box.height - 1);
  };

  drawFramedCard(frontCanvas, layout.front);
  drawFramedCard(backCanvas, layout.back);

  return canvasToOptimizedFile(sheet, outputFileName, 0.91);
}
