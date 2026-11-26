/**
 * Synthesizes a realistic 1400x1050 perspective-skewed studio receipt photographed
 * on a warm dark wooden desk for instant one-click demo & detector verification.
 */

const SCENE_WIDTH = 1400;
const SCENE_HEIGHT = 1050;
const PAPER_WIDTH = 1000;
const PAPER_HEIGHT = 780;

interface QuadCorners {
  tl: { x: number; y: number };
  tr: { x: number; y: number };
  br: { x: number; y: number };
  bl: { x: number; y: number };
}

const SAMPLE_QUAD: QuadCorners = {
  tl: { x: 230, y: 125 },
  tr: { x: 1155, y: 165 },
  br: { x: 1205, y: 920 },
  bl: { x: 185, y: 880 },
};

function drawWoodenDeskBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Warm walnut desk base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, "#33281f");
  baseGrad.addColorStop(0.5, "#2d241c");
  baseGrad.addColorStop(1, "#211913");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal wood planks & deterministic grain striations
  ctx.save();
  for (let y = 0; y < h; y += 3) {
    const wave = Math.sin(y * 0.045) * 0.5 + Math.cos(y * 0.017) * 0.5;
    const alpha = 0.025 + (wave + 1) * 0.02;
    ctx.strokeStyle =
      y % 6 === 0 ? `rgba(255, 224, 188, ${alpha})` : `rgba(12, 8, 5, ${alpha * 1.4})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 140; x <= w; x += 140) {
      const jitter = Math.sin(x * 0.004 + y * 0.02) * 3.5;
      ctx.lineTo(x, y + jitter);
    }
    ctx.stroke();
  }

  // Subtle plank join seams
  for (const seamY of [265, 540, 815]) {
    ctx.strokeStyle = "rgba(10, 7, 4, 0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, seamY);
    ctx.lineTo(w, seamY + 4);
    ctx.stroke();
  }

  // Soft studio desk vignette
  const vignette = ctx.createRadialGradient(
    w * 0.46,
    h * 0.44,
    w * 0.2,
    w * 0.5,
    h * 0.5,
    w * 0.72,
  );
  vignette.addColorStop(0, "rgba(255, 238, 214, 0.04)");
  vignette.addColorStop(0.7, "rgba(0, 0, 0, 0.08)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.36)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function renderFlatInvoiceCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = PAPER_WIDTH;
  canvas.height = PAPER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for sample document.");
  }

  // Warm off-white archival paper stock
  ctx.fillStyle = "#f7f5f0";
  ctx.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);

  // Subtle inner margin framing
  const padX = 68;
  const contentW = PAPER_WIDTH - padX * 2;

  // Header band
  ctx.fillStyle = "#111827";
  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("STUDIO PRINT RECEIPT", padX, 94);

  ctx.fillStyle = "#4b5563";
  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("ATELIER PRESS & PROOFING LAB  ·  SEATTLE, WA", padX, 122);

  // Right-aligned invoice metadata
  ctx.textAlign = "right";
  ctx.fillStyle = "#111827";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText("INVOICE #INV-2026-0418", PAPER_WIDTH - padX, 88);

  ctx.fillStyle = "#4b5563";
  ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText("DATE: 14 NOV 2026", PAPER_WIDTH - padX, 116);
  ctx.textAlign = "left";

  // Strong header rule
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(padX, 146, contentW, 3);

  // Billed To / Order Details columns
  ctx.fillStyle = "#64748b";
  ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("BILLED TO", padX, 188);
  ctx.fillText("ORDER DETAILS", padX + 470, 188);

  ctx.fillStyle = "#111827";
  ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("Northbound Design Co.", padX, 216);
  ctx.fillText("Archival Print Run #AP-8841", padX + 470, 216);

  ctx.fillStyle = "#374151";
  ctx.font = '400 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("410 Mercer Street, Suite 2B", padX, 242);
  ctx.fillText("Seattle, WA 98109", padX, 266);

  ctx.fillText("Payment Method: Corporate Card ·· 4821", padX + 470, 242);
  ctx.fillText("Status: Settled in Full", padX + 470, 266);

  // Table header background
  const tableTop = 308;
  ctx.fillStyle = "#eae6de";
  ctx.fillRect(padX, tableTop, contentW, 42);

  ctx.fillStyle = "#1e293b";
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("DESCRIPTION", padX + 16, tableTop + 26);
  ctx.textAlign = "right";
  ctx.fillText("QTY", padX + 575, tableTop + 26);
  ctx.fillText("RATE", padX + 715, tableTop + 26);
  ctx.fillText("AMOUNT", PAPER_WIDTH - padX - 16, tableTop + 26);
  ctx.textAlign = "left";

  // Line items
  const items = [
    {
      title: "Design Consultation",
      sub: "Editorial layout grid & typography pre-press review",
      qty: "2 hrs",
      rate: "$120.00",
      amount: "$240.00",
    },
    {
      title: "Print Proofing",
      sub: "Archival cotton matte color calibration (3 press proofs)",
      qty: "3 sets",
      rate: "$45.00",
      amount: "$135.00",
    },
    {
      title: "Paper Stock & Trim Verification",
      sub: "310gsm museum rag inspection and bleed check",
      qty: "1 lot",
      rate: "$45.00",
      amount: "$45.00",
    },
  ];

  let rowY = tableTop + 42;
  for (const item of items) {
    ctx.fillStyle = "#111827";
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(item.title, padX + 16, rowY + 30);

    ctx.fillStyle = "#4b5563";
    ctx.font = '400 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(item.sub, padX + 16, rowY + 53);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1f2937";
    ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(item.qty, padX + 575, rowY + 36);
    ctx.fillText(item.rate, padX + 715, rowY + 36);

    ctx.fillStyle = "#111827";
    ctx.font = "600 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(item.amount, PAPER_WIDTH - padX - 16, rowY + 36);
    ctx.textAlign = "left";

    rowY += 72;
    ctx.fillStyle = "#d6d1c7";
    ctx.fillRect(padX, rowY, contentW, 1);
  }

  // Totals summary box (right side)
  const totalsTop = rowY + 22;
  const totalsLabelX = padX + 560;
  const totalsValX = PAPER_WIDTH - padX - 16;

  ctx.fillStyle = "#4b5563";
  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("Subtotal", totalsLabelX, totalsTop + 18);
  ctx.fillText("Sales Tax (Exempt)", totalsLabelX, totalsTop + 46);

  ctx.textAlign = "right";
  ctx.fillStyle = "#1f2937";
  ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText("$420.00", totalsValX, totalsTop + 18);
  ctx.fillText("$0.00", totalsValX, totalsTop + 46);

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(totalsLabelX, totalsTop + 60, totalsValX - totalsLabelX + 16, 2);

  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = '700 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("TOTAL", totalsLabelX, totalsTop + 92);

  ctx.textAlign = "right";
  ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText("$420.00", totalsValX, totalsTop + 92);
  ctx.textAlign = "left";

  // Subtle official ink stamp on lower left
  ctx.save();
  ctx.translate(padX + 108, totalsTop + 62);
  ctx.rotate(-0.075);
  ctx.strokeStyle = "rgba(30, 64, 175, 0.72)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-96, -26, 192, 52);
  ctx.strokeStyle = "rgba(30, 64, 175, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-90, -20, 180, 40);
  ctx.fillStyle = "rgba(30, 64, 175, 0.8)";
  ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText("PAID · VERIFIED", 0, 6);
  ctx.restore();

  // Signature area near bottom
  const sigBaseY = 716;
  ctx.save();
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(padX + 565, sigBaseY - 12);
  ctx.bezierCurveTo(
    padX + 592,
    sigBaseY - 48,
    padX + 618,
    sigBaseY - 46,
    padX + 622,
    sigBaseY - 14,
  );
  ctx.bezierCurveTo(
    padX + 628,
    sigBaseY - 34,
    padX + 654,
    sigBaseY - 30,
    padX + 668,
    sigBaseY - 14,
  );
  ctx.bezierCurveTo(
    padX + 688,
    sigBaseY - 38,
    padX + 712,
    sigBaseY - 22,
    padX + 736,
    sigBaseY - 16,
  );
  ctx.bezierCurveTo(
    padX + 754,
    sigBaseY - 26,
    padX + 778,
    sigBaseY - 12,
    padX + 802,
    sigBaseY - 18,
  );
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(padX + 560, sigBaseY, 270, 1.5);
  ctx.fillStyle = "#64748b";
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("AUTHORIZED STUDIO SIGNATURE", padX + 560, sigBaseY + 18);

  // Footer note on bottom left
  ctx.fillStyle = "#64748b";
  ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("Thank you for your business. Retain for accounting records.", padX, sigBaseY + 18);

  // Diagonal ambient room-lamp shadow across paper so Magic Color / Sharp B&W show a dramatic cleanup
  const lighting = ctx.createLinearGradient(0, 0, PAPER_WIDTH, PAPER_HEIGHT);
  lighting.addColorStop(0, "rgba(255, 252, 245, 0.08)");
  lighting.addColorStop(0.45, "rgba(255, 250, 240, 0.0)");
  lighting.addColorStop(0.75, "rgba(68, 56, 42, 0.13)");
  lighting.addColorStop(1, "rgba(48, 38, 28, 0.24)");
  ctx.fillStyle = lighting;
  ctx.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);

  return canvas;
}

/**
 * Warps a flat source canvas into an arbitrary 4-corner perspective quad on a transparent
 * scene-sized canvas using an exact closed-form 3x3 inverse homography + bilinear sampling.
 */
function perspectiveWarpToQuad(
  sourceCanvas: HTMLCanvasElement,
  quad: QuadCorners,
  sceneW: number,
  sceneH: number,
): HTMLCanvasElement {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext("2d");
  if (!srcCtx) {
    throw new Error("Could not read source invoice canvas pixels.");
  }
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

  // Closed-form unit square [0,1]^2 -> quad homography M
  const x0 = quad.tl.x;
  const y0 = quad.tl.y;
  const x1 = quad.tr.x;
  const y1 = quad.tr.y;
  const x2 = quad.br.x;
  const y2 = quad.br.y;
  const x3 = quad.bl.x;
  const y3 = quad.bl.y;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const sx = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sy = y0 - y1 + y2 - y3;

  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - sy * dx2) / det;
  const h = (dx1 * sy - dy1 * sx) / det;

  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const c = x0;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  const f = y0;

  // Adjugate of M gives exact inverse homography (homogeneous scale cancels)
  const A = e - f * h;
  const B = c * h - b;
  const C = b * f - c * e;
  const D = f * g - d;
  const E = a - c * g;
  const F = c * d - a * f;
  const G = d * h - e * g;
  const H = b * g - a * h;
  const I = a * e - b * d;

  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2, x3)) - 1);
  const maxX = Math.min(sceneW - 1, Math.ceil(Math.max(x0, x1, x2, x3)) + 1);
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2, y3)) - 1);
  const maxY = Math.min(sceneH - 1, Math.ceil(Math.max(y0, y1, y2, y3)) + 1);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = sceneW;
  outCanvas.height = sceneH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) {
    throw new Error("Could not acquire warp canvas context.");
  }

  const outImage = outCtx.createImageData(sceneW, sceneH);
  const dst = outImage.data;
  const maxSrcX = srcW - 1;
  const maxSrcY = srcH - 1;

  for (let y = minY; y <= maxY; y++) {
    const rowOffset = y * sceneW;
    for (let x = minX; x <= maxX; x++) {
      const denom = G * x + H * y + I;
      if (Math.abs(denom) < 1e-8) continue;

      const u = (A * x + B * y + C) / denom;
      const v = (D * x + E * y + F) / denom;
      if (u < -0.002 || u > 1.002 || v < -0.002 || v > 1.002) continue;

      const sxPos = Math.max(0, Math.min(maxSrcX, u * maxSrcX));
      const syPos = Math.max(0, Math.min(maxSrcY, v * maxSrcY));

      const xFloor = Math.floor(sxPos);
      const yFloor = Math.floor(syPos);
      const xCeil = Math.min(maxSrcX, xFloor + 1);
      const yCeil = Math.min(maxSrcY, yFloor + 1);

      const fx = sxPos - xFloor;
      const fy = syPos - yFloor;
      const invFx = 1 - fx;
      const invFy = 1 - fy;

      const i00 = (yFloor * srcW + xFloor) * 4;
      const i10 = (yFloor * srcW + xCeil) * 4;
      const i01 = (yCeil * srcW + xFloor) * 4;
      const i11 = (yCeil * srcW + xCeil) * 4;

      const w00 = invFx * invFy;
      const w10 = fx * invFy;
      const w01 = invFx * fy;
      const w11 = fx * fy;

      const dstIdx = (rowOffset + x) * 4;
      dst[dstIdx] = Math.round(
        srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11,
      );
      dst[dstIdx + 1] = Math.round(
        srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11,
      );
      dst[dstIdx + 2] = Math.round(
        srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11,
      );
      dst[dstIdx + 3] = 255;
    }
  }

  outCtx.putImageData(outImage, 0, 0);
  return outCanvas;
}

function traceQuadPath(ctx: CanvasRenderingContext2D, quad: QuadCorners): void {
  ctx.beginPath();
  ctx.moveTo(quad.tl.x, quad.tl.y);
  ctx.lineTo(quad.tr.x, quad.tr.y);
  ctx.lineTo(quad.br.x, quad.br.y);
  ctx.lineTo(quad.bl.x, quad.bl.y);
  ctx.closePath();
}

export async function createSampleDocumentFile(): Promise<File> {
  const sceneCanvas = document.createElement("canvas");
  sceneCanvas.width = SCENE_WIDTH;
  sceneCanvas.height = SCENE_HEIGHT;
  const ctx = sceneCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for sample document scene.");
  }

  // 1. Dark warm walnut wooden desk surface
  drawWoodenDeskBackground(ctx, SCENE_WIDTH, SCENE_HEIGHT);

  // 2. Soft realistic drop shadow beneath the tilted paper sheet
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 12;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#f5f2eb";
  traceQuadPath(ctx, SAMPLE_QUAD);
  ctx.fill();
  ctx.restore();

  // 3. Render flat crisp invoice and perspective-warp into exact quad, clipped for clean anti-aliased edges
  const flatInvoice = renderFlatInvoiceCanvas();
  const warpedPaper = perspectiveWarpToQuad(flatInvoice, SAMPLE_QUAD, SCENE_WIDTH, SCENE_HEIGHT);

  ctx.save();
  traceQuadPath(ctx, SAMPLE_QUAD);
  ctx.clip();
  ctx.drawImage(warpedPaper, 0, 0);
  ctx.restore();

  // Subtle paper thickness highlight on the top & left edges
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(SAMPLE_QUAD.bl.x, SAMPLE_QUAD.bl.y);
  ctx.lineTo(SAMPLE_QUAD.tl.x, SAMPLE_QUAD.tl.y);
  ctx.lineTo(SAMPLE_QUAD.tr.x, SAMPLE_QUAD.tr.y);
  ctx.stroke();
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    sceneCanvas.toBlob(
      (result) => {
        if (!result) {
          reject(new Error("Failed to encode sample document image."));
          return;
        }
        resolve(result);
      },
      "image/jpeg",
      0.9,
    );
  });

  return new File([blob], "sample-invoice.jpg", { type: "image/jpeg" });
}
