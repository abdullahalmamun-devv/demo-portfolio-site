import { buildPdfFromCanvases } from "../document-scanner/pdf-export";

const PAGE_WIDTH = 1100;
const PAGE_HEIGHT = 1420;
const MARGIN_X = 88;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const SANS_FONT = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO_FONT = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    throw new Error("Could not acquire 2D canvas context to generate sample PDF.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  return { canvas, ctx };
}

function drawPageChrome(
  ctx: CanvasRenderingContext2D,
  pageNumber: number,
  totalPages: number,
  sectionLabel: string,
): void {
  // Subtle top bar accent
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, PAGE_WIDTH, 10);

  // Header metadata row
  ctx.fillStyle = "#64748b";
  ctx.font = `600 18px ${MONO_FONT}`;
  ctx.fillText("NORTHSTAR PRODUCT STUDIO", MARGIN_X, 72);

  ctx.textAlign = "right";
  ctx.fillText(sectionLabel, PAGE_WIDTH - MARGIN_X, 72);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 94);
  ctx.lineTo(PAGE_WIDTH - MARGIN_X, 94);
  ctx.stroke();

  // Footer rule & pagination
  const footerRuleY = PAGE_HEIGHT - 86;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerRuleY);
  ctx.lineTo(PAGE_WIDTH - MARGIN_X, footerRuleY);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = `500 17px ${MONO_FONT}`;
  ctx.fillText(
    "DOC-ID: NS-Q4-2026-BRIEF   //   INTERNAL SPECIFICATION",
    MARGIN_X,
    PAGE_HEIGHT - 48,
  );

  ctx.textAlign = "right";
  ctx.fillText(`PAGE 0${pageNumber} / 0${totalPages}`, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 48);
  ctx.textAlign = "left";
}

function renderCoverPage(): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, 1, 3, "01 / PROJECT BRIEF");

  // Eyebrow badge
  ctx.fillStyle = "#eff6ff";
  ctx.fillRect(MARGIN_X, 152, 232, 38);
  ctx.fillStyle = "#1d4ed8";
  ctx.font = `600 16px ${MONO_FONT}`;
  ctx.fillText("Q4 RELEASE BRIEF", MARGIN_X + 18, 177);

  // Main title
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 60px ${SANS_FONT}`;
  ctx.fillText("Q4 Product Launch", MARGIN_X, 268);
  ctx.fillText("Brief & Scope", MARGIN_X, 336);

  // Subtitle
  ctx.fillStyle = "#475569";
  ctx.font = `400 24px ${SANS_FONT}`;
  ctx.fillText(
    "Cross-functional delivery specification for the v3.4 web platform rollout,",
    MARGIN_X,
    396,
  );
  ctx.fillText("edge API telemetry upgrade, and regional billing migration.", MARGIN_X, 430);

  // Metadata table
  const metaTop = 492;
  const metaRows: Array<[string, string, string, string]> = [
    ["Document Owner", "A. Rahman (Principal Eng)", "Target Release", "November 18, 2026"],
    ["Program Sponsor", "M. Lindholm (VP Product)", "Review Status", "Approved for Build"],
    ["Engineering Pod", "Core Platform & Web", "Classification", "Confidential / Studio"],
  ];

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, metaTop, CONTENT_WIDTH, metaRows.length * 76);

  metaRows.forEach(([k1, v1, k2, v2], rowIdx) => {
    const y = metaTop + rowIdx * 76;
    if (rowIdx > 0) {
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(MARGIN_X + CONTENT_WIDTH, y);
      ctx.stroke();
    }

    // Center divider
    ctx.beginPath();
    ctx.moveTo(MARGIN_X + CONTENT_WIDTH / 2, y);
    ctx.lineTo(MARGIN_X + CONTENT_WIDTH / 2, y + 76);
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = `600 14px ${MONO_FONT}`;
    ctx.fillText(k1.toUpperCase(), MARGIN_X + 20, y + 28);
    ctx.fillText(k2.toUpperCase(), MARGIN_X + CONTENT_WIDTH / 2 + 20, y + 28);

    ctx.fillStyle = "#0f172a";
    ctx.font = `600 20px ${SANS_FONT}`;
    ctx.fillText(v1, MARGIN_X + 20, y + 58);
    ctx.fillText(v2, MARGIN_X + CONTENT_WIDTH / 2 + 20, y + 58);
  });

  // Key deliverables section
  const delivTop = 796;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 28px ${SANS_FONT}`;
  ctx.fillText("Key Deliverables", MARGIN_X, delivTop);

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, delivTop + 18);
  ctx.lineTo(MARGIN_X + 210, delivTop + 18);
  ctx.stroke();

  const deliverables: Array<{ code: string; title: string; detail: string }> = [
    {
      code: "D-01",
      title: "Zero-Downtime Edge Routing & Cache Warming",
      detail:
        "Migrate regional read endpoints to stateless edge workers with p95 latency under 45ms.",
    },
    {
      code: "D-02",
      title: "Unified Workspace Billing & Usage Metering",
      detail:
        "Consolidate seat-based subscriptions and metered API quotas into one ledger pipeline.",
    },
    {
      code: "D-03",
      title: "Client-Side Export Pipeline & Audit Logs",
      detail:
        "Ship deterministic PDF/CSV reporting with cryptographic verification hashes per workspace.",
    },
    {
      code: "D-04",
      title: "Accessibility & Core Web Vitals Hardening",
      detail:
        "Verify WCAG 2.1 AA contrast compliance, keyboard flows, and sub-1.6s LCP across key routes.",
    },
  ];

  deliverables.forEach((item, idx) => {
    const cardY = delivTop + 48 + idx * 114;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(MARGIN_X, cardY, CONTENT_WIDTH, 96);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, cardY, CONTENT_WIDTH, 96);

    ctx.fillStyle = "#1d4ed8";
    ctx.font = `700 17px ${MONO_FONT}`;
    ctx.fillText(item.code, MARGIN_X + 22, cardY + 38);

    ctx.fillStyle = "#0f172a";
    ctx.font = `600 22px ${SANS_FONT}`;
    ctx.fillText(item.title, MARGIN_X + 94, cardY + 38);

    ctx.fillStyle = "#475569";
    ctx.font = `400 18px ${SANS_FONT}`;
    ctx.fillText(item.detail, MARGIN_X + 94, cardY + 70);
  });

  return canvas;
}

function renderBudgetTimelinePage(): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, 2, 3, "02 / BUDGET & TIMELINE");

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 40px ${SANS_FONT}`;
  ctx.fillText("Budget & Timeline Summary", MARGIN_X, 182);

  ctx.fillStyle = "#475569";
  ctx.font = `400 21px ${SANS_FONT}`;
  ctx.fillText(
    "Approved resource allocation across three sequential delivery phases (USD).",
    MARGIN_X,
    222,
  );

  // KPI strip
  const kpis = [
    { label: "TOTAL BUDGET", value: "$148,500" },
    { label: "DELIVERY WINDOW", value: "10 Weeks" },
    { label: "CONTINGENCY", value: "10.0%" },
  ];
  const kpiWidth = (CONTENT_WIDTH - 36) / 3;
  kpis.forEach((kpi, idx) => {
    const x = MARGIN_X + idx * (kpiWidth + 18);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, 266, kpiWidth, 108);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 266, kpiWidth, 108);

    ctx.fillStyle = "#64748b";
    ctx.font = `600 14px ${MONO_FONT}`;
    ctx.fillText(kpi.label, x + 22, 302);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 34px ${SANS_FONT}`;
    ctx.fillText(kpi.value, x + 22, 348);
  });

  // Table header
  const tableTop = 426;
  const colX = [MARGIN_X, MARGIN_X + 130, MARGIN_X + 490, MARGIN_X + 670, MARGIN_X + 790];
  const rowHeight = 76;

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(MARGIN_X, tableTop, CONTENT_WIDTH, 58);

  ctx.fillStyle = "#ffffff";
  ctx.font = `600 16px ${MONO_FONT}`;
  ctx.fillText("PHASE", colX[0] + 18, tableTop + 35);
  ctx.fillText("WORKSTREAM", colX[1] + 12, tableTop + 35);
  ctx.fillText("TIMELINE", colX[2] + 12, tableTop + 35);
  ctx.fillText("EFFORT", colX[3] + 12, tableTop + 35);
  ctx.textAlign = "right";
  ctx.fillText("ALLOCATION", PAGE_WIDTH - MARGIN_X - 18, tableTop + 35);
  ctx.textAlign = "left";

  const rows: Array<[string, string, string, string, string]> = [
    ["Phase 1", "Architecture, RFC & Edge Provisioning", "Weeks 1 - 3", "180 hrs", "$36,000"],
    ["Phase 2", "Core Platform, Billing & UI Engineering", "Weeks 4 - 7", "340 hrs", "$68,000"],
    ["Phase 3", "Load Testing, Audit & Phased Rollout", "Weeks 8 - 10", "155 hrs", "$31,000"],
    ["Reserve", "Security Review & Cloud Contingency", "Continuous", "—", "$13,500"],
  ];

  rows.forEach((row, idx) => {
    const y = tableTop + 58 + idx * rowHeight;
    ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
    ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, rowHeight);

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + rowHeight);
    ctx.lineTo(MARGIN_X + CONTENT_WIDTH, y + rowHeight);
    ctx.stroke();

    ctx.fillStyle = "#1d4ed8";
    ctx.font = `700 18px ${MONO_FONT}`;
    ctx.fillText(row[0], colX[0] + 18, y + 45);

    ctx.fillStyle = "#0f172a";
    ctx.font = `500 19px ${SANS_FONT}`;
    ctx.fillText(row[1], colX[1] + 12, y + 45);

    ctx.fillStyle = "#334155";
    ctx.font = `400 18px ${SANS_FONT}`;
    ctx.fillText(row[2], colX[2] + 12, y + 45);
    ctx.fillText(row[3], colX[3] + 12, y + 45);

    ctx.fillStyle = "#0f172a";
    ctx.font = `600 19px ${MONO_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(row[4], PAGE_WIDTH - MARGIN_X - 18, y + 45);
    ctx.textAlign = "left";
  });

  // Total row
  const totalY = tableTop + 58 + rows.length * rowHeight;
  ctx.fillStyle = "#eff6ff";
  ctx.fillRect(MARGIN_X, totalY, CONTENT_WIDTH, 74);
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, totalY, CONTENT_WIDTH, 74);

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 20px ${SANS_FONT}`;
  ctx.fillText("TOTAL APPROVED PROGRAM BUDGET", MARGIN_X + 18, totalY + 45);

  ctx.fillStyle = "#1d4ed8";
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("$148,500", PAGE_WIDTH - MARGIN_X - 18, totalY + 45);
  ctx.textAlign = "left";

  // Milestone schedule bar chart
  const chartTop = 946;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 26px ${SANS_FONT}`;
  ctx.fillText("Delivery Schedule Overview", MARGIN_X, chartTop);

  const phases = [
    { name: "Phase 1: Foundation & RFC", start: 0, span: 0.3, color: "#0f172a" },
    { name: "Phase 2: Core Build & QA", start: 0.3, span: 0.4, color: "#2563eb" },
    { name: "Phase 3: Canary & GA Launch", start: 0.7, span: 0.3, color: "#475569" },
  ];

  phases.forEach((phase, idx) => {
    const rowY = chartTop + 46 + idx * 92;
    ctx.fillStyle = "#334155";
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(phase.name, MARGIN_X, rowY + 20);

    const trackY = rowY + 34;
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(MARGIN_X, trackY, CONTENT_WIDTH, 28);

    ctx.fillStyle = phase.color;
    ctx.fillRect(
      MARGIN_X + Math.round(phase.start * CONTENT_WIDTH),
      trackY,
      Math.round(phase.span * CONTENT_WIDTH),
      28,
    );
  });

  return canvas;
}

function renderArchitectureSignOffPage(): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas();
  drawPageChrome(ctx, 3, 3, "03 / ARCHITECTURE & SIGN-OFF");

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 40px ${SANS_FONT}`;
  ctx.fillText("Architecture & Sign-Off", MARGIN_X, 182);

  ctx.fillStyle = "#475569";
  ctx.font = `400 21px ${SANS_FONT}`;
  ctx.fillText(
    "High-level request topology and pre-launch operational readiness checklist.",
    MARGIN_X,
    222,
  );

  // Clean monochrome architecture block diagram
  const diagramTop = 272;
  const diagramHeight = 310;
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(MARGIN_X, diagramTop, CONTENT_WIDTH, diagramHeight);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, diagramTop, CONTENT_WIDTH, diagramHeight);

  const boxWidth = 236;
  const boxHeight = 112;
  const boxY = diagramTop + 98;
  const boxes = [
    { x: MARGIN_X + 34, tag: "01 CLIENT", title: "Web Studio UI", sub: "Browser Runtime" },
    { x: MARGIN_X + 344, tag: "02 EDGE", title: "API Gateway", sub: "Auth & Rate Limit" },
    { x: MARGIN_X + 654, tag: "03 DATA", title: "Primary Ledger", sub: "Replicated Store" },
  ];

  // Connector lines + arrowheads
  ctx.strokeStyle = "#334155";
  ctx.fillStyle = "#334155";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < boxes.length - 1; i++) {
    const startX = boxes[i].x + boxWidth;
    const endX = boxes[i + 1].x;
    const midY = boxY + boxHeight / 2;

    ctx.beginPath();
    ctx.moveTo(startX + 8, midY);
    ctx.lineTo(endX - 10, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(endX - 10, midY - 7);
    ctx.lineTo(endX - 2, midY);
    ctx.lineTo(endX - 10, midY + 7);
    ctx.closePath();
    ctx.fill();
  }

  for (const box of boxes) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(box.x, boxY, boxWidth, boxHeight);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, boxY, boxWidth, boxHeight);

    ctx.fillStyle = "#1d4ed8";
    ctx.font = `700 13px ${MONO_FONT}`;
    ctx.fillText(box.tag, box.x + 18, boxY + 30);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 22px ${SANS_FONT}`;
    ctx.fillText(box.title, box.x + 18, boxY + 64);

    ctx.fillStyle = "#64748b";
    ctx.font = `400 16px ${SANS_FONT}`;
    ctx.fillText(box.sub, box.x + 18, boxY + 92);
  }

  ctx.fillStyle = "#64748b";
  ctx.font = `600 14px ${MONO_FONT}`;
  ctx.fillText(
    "FIGURE 1.0 — STATELESS EDGE TOPOLOGY WITH DETERMINISTIC AUDIT TRAIL",
    MARGIN_X + 34,
    diagramTop + 44,
  );

  // Release readiness checklist
  const listTop = 648;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 26px ${SANS_FONT}`;
  ctx.fillText("Pre-Launch Readiness Checklist", MARGIN_X, listTop);

  const checklist = [
    "Threat model and dependency audit signed off with zero critical findings.",
    "Synthetic load test verified at 3x peak Q4 throughput with automatic failover.",
    "Rollback runbook validated in staging with database snapshot verification.",
    "Monitoring alerts configured for p95 latency, 5xx rate, and webhook retries.",
  ];

  checklist.forEach((item, idx) => {
    const y = listTop + 44 + idx * 62;
    // Checkbox square + checkmark
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN_X, y, 26, 26);

    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X + 6, y + 13);
    ctx.lineTo(MARGIN_X + 11, y + 19);
    ctx.lineTo(MARGIN_X + 21, y + 7);
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.font = `400 20px ${SANS_FONT}`;
    ctx.fillText(item, MARGIN_X + 44, y + 20);
  });

  // Executive sign-off block
  const sigTop = 980;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 26px ${SANS_FONT}`;
  ctx.fillText("Release Approval Sign-Off", MARGIN_X, sigTop);

  const sigWidth = (CONTENT_WIDTH - 48) / 2;
  const signers = [
    { role: "ENGINEERING LEAD", name: "Abdullah Al Mamun", date: "2026-11-04" },
    { role: "PRODUCT SPONSOR", name: "M. Lindholm", date: "2026-11-04" },
  ];

  signers.forEach((signer, idx) => {
    const x = MARGIN_X + idx * (sigWidth + 48);
    const y = sigTop + 34;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, sigWidth, 188);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, sigWidth, 188);

    ctx.fillStyle = "#64748b";
    ctx.font = `600 14px ${MONO_FONT}`;
    ctx.fillText(signer.role, x + 22, y + 34);

    // Stylized signature stroke line
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 116);
    ctx.lineTo(x + sigWidth - 22, y + 116);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = `600 20px ${SANS_FONT}`;
    ctx.fillText(signer.name, x + 22, y + 148);

    ctx.fillStyle = "#64748b";
    ctx.font = `500 15px ${MONO_FONT}`;
    ctx.fillText(`APPROVED  //  ${signer.date}`, x + 22, y + 174);
  });

  return canvas;
}

/**
 * Synthesizes a realistic 3-page studio project brief PDF client-side so users can test
 * bulk PDF-to-image conversion without uploading a personal file.
 */
export async function createSamplePdfFile(): Promise<File> {
  const canvases: HTMLCanvasElement[] = [];

  try {
    canvases.push(renderCoverPage(), renderBudgetTimelinePage(), renderArchitectureSignOffPage());

    const blob = await buildPdfFromCanvases(
      canvases.map((canvas) => ({ canvas })),
      {
        pageSize: "fit",
        jpegQuality: 0.88,
        title: "Q4 Product Launch Brief",
      },
    );

    return new File([blob], "sample-project-brief.pdf", {
      type: "application/pdf",
      lastModified: Date.now(),
    });
  } finally {
    for (const canvas of canvases) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
