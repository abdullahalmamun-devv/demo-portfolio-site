export interface RectifyHowToStep {
  readonly stepNumber: string;
  readonly name: string;
  readonly text: string;
}

export interface RectifyCapability {
  readonly id: string;
  readonly title: string;
  readonly description: string;
}

export interface RectifyFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface RectifyComparisonRow {
  readonly feature: string;
  readonly rectify: string;
  readonly cloudScanners: string;
}

export const RECTIFY_TITLE =
  "Rectify — Free Private Document Scanner, Multi-Page PDF, ZIP & ID Card Studio";

export const RECTIFY_DESCRIPTION =
  "Free browser-local document scanner: straighten pages, build multi-page PDFs or ZIPs, compress under 100 KB, stitch ID cards on A4, sign & redact. Zero uploads.";

export const RECTIFY_GEO_HEADING = "Private document scanning, built directly into your browser";

export const RECTIFY_GEO_SUMMARY =
  "Rectify is a free, client-side document scanner and PDF studio that straightens skewed photos, removes uneven lighting and shadows, builds multi-page PDFs or ZIP archives, compresses exports under 100 KB or 300 KB for strict upload portals, stitches two-sided ID cards onto a printable A4 page, and applies permanent ink signatures or blackout/blur redactions. Every step runs locally on your device with zero server uploads, no accounts, and no watermarks.";

export const RECTIFY_COMPATIBILITY_LINE =
  "Works on Chrome, Microsoft Edge, Safari, Firefox, and Brave — desktop and mobile.";

export const RECTIFY_HOW_TO_STEPS: readonly RectifyHowToStep[] = [
  {
    stepNumber: "01",
    name: "Capture or drop document photos",
    text: "Drop one or more JPG, PNG, or WebP images, paste from your clipboard with Ctrl+V, or take photos directly using your device camera.",
  },
  {
    stepNumber: "02",
    name: "Align corners & clean lighting",
    text: "Automatic edge detection locates the document frame; fine-tune any corner manually, clear shadows with scan filters, and inspect legibility using the split before/after preview.",
  },
  {
    stepNumber: "03",
    name: "Sign, redact & export at exact size",
    text: "Add a handwritten ink signature, permanently blackout or blur sensitive fields, choose exact document size, A4, or custom pixel dimensions, and download a PDF, ZIP archive, or image.",
  },
];

export const RECTIFY_CAPABILITIES: readonly RectifyCapability[] = [
  {
    id: "exact-sizing",
    title: "Exact Document Size, A4 & Custom W × H px",
    description:
      "Preserve each page's natural cropped aspect ratio with zero forced margins, format to print-ready A4, or export exact custom pixel dimensions for strict upload forms.",
  },
  {
    id: "multipage-zip",
    title: "Multi-Page PDF & ZIP Archive",
    description:
      "Scan multiple pages in one session, reorder them in the filmstrip, and download a single merged PDF or separate PDFs and images bundled in one ZIP archive.",
  },
  {
    id: "portal-compressor",
    title: "Under 100 KB / 300 KB Portal Compressor",
    description:
      "Target strict 100 KB, 300 KB, 500 KB, or 1 MB file-size ceilings for visa, tax, banking, and university portals while preserving sharp readable text.",
  },
  {
    id: "id-card-a4",
    title: "Two-Sided ID Card on A4",
    description:
      "Rectify the front and back of an ID card, driver's license, or permit and arrange both sides cleanly centered on one printable A4 PDF or image sheet.",
  },
  {
    id: "sign-redact",
    title: "Ink Signature & Blackout/Blur Redaction",
    description:
      "Place a drawn ink signature and permanently rasterize solid blackout bars or heavy blur masks over private numbers and addresses before export.",
  },
  {
    id: "browser-local",
    title: "100% Private Browser-Local Processing",
    description:
      "All perspective warping, filtering, compression, and PDF generation execute locally in Chrome, Microsoft Edge, Safari, Firefox, and Brave with zero server uploads.",
  },
];

export const RECTIFY_FAQS: readonly RectifyFaqItem[] = [
  {
    question: "Are my documents, ID cards, or receipts uploaded to a server?",
    answer:
      "No. Rectify runs entirely inside your web browser using client-side JavaScript, HTML5 Canvas, and WebAssembly. Your photos, ID cards, signatures, and exported files never leave your device and are never sent to or stored on any server.",
  },
  {
    question:
      "How do I compress a scanned document or PDF under 100 KB or 300 KB for online portals?",
    answer:
      "In the Enhance or Sign & Redact stage, choose a target file-size preset such as Under 100 KB, Under 300 KB, Under 500 KB, or Under 1 MB before downloading. Rectify automatically optimizes compression and output resolution so your exported PDF, WebP, or JPEG stays strictly below the portal limit while keeping text clear.",
  },
  {
    question: "Can I scan multiple pages into one PDF or download all pages as a ZIP?",
    answer:
      "Yes. Select or drop multiple photos in Document mode, add extra pages from the filmstrip, and reorder them as needed. You can export all pages merged into one multi-page PDF, download each page as a separate PDF inside a ZIP archive, or export all pages as WebP, JPEG, or PNG files bundled in a ZIP.",
  },
  {
    question:
      "Does Rectify force every export into A4, or can I keep exact document size or custom pixel dimensions?",
    answer:
      "Rectify defaults to Exact Document Size so receipts, forms, notes, and certificates keep their true cropped proportions without added borders. Whenever you need standard paper output or exact dimensions for an upload form, switch Output Size to Print A4 or Custom (W × H px) with Contain or Fill fitting.",
  },
  {
    question: "How do I place both the front and back of an ID card on one printable A4 page?",
    answer:
      "Switch the scanner mode to Two-Sided ID Card, upload or photograph the front side, straighten and enhance it, then repeat for the back side. Rectify automatically stitches both rectified sides centered onto a single print-ready A4 sheet that you can download as a PDF, save as an image, or print directly.",
  },
  {
    question: "Can I sign a document and permanently blur or blackout sensitive information?",
    answer:
      "Yes. Open the Sign & Redact tab to draw and place a handwritten ink signature or apply solid blackout boxes and heavy blur masks over account numbers, addresses, or personal data. All redactions are flattened directly into the exported pixels so underlying text cannot be recovered.",
  },
  {
    question: "Which browsers and devices support Rectify?",
    answer:
      "Rectify runs on modern desktop and mobile browsers, including Google Chrome, Microsoft Edge, Apple Safari on macOS and iOS, Mozilla Firefox, and Brave. It supports live camera capture via WebRTC on phones, tablets, and laptops, and once loaded it processes documents locally even offline.",
  },
  {
    question: "Is Rectify completely free and without watermarks or accounts?",
    answer:
      "Yes. Rectify is completely free to use with no account registration, no subscriptions, no page limits, and no watermarks added to your exported PDFs, ZIP archives, or images.",
  },
];

export const RECTIFY_COMPARISON_ROWS: readonly RectifyComparisonRow[] = [
  {
    feature: "Privacy & Uploads",
    rectify: "100% browser-local processing; files never leave your device",
    cloudScanners: "Uploads document images to remote servers for processing",
  },
  {
    feature: "Portal < 100 KB Compression",
    rectify: "Built-in < 100 KB, < 300 KB, < 500 KB & < 1 MB size ceilings",
    cloudScanners: "Generic quality presets or requires a separate compressor",
  },
  {
    feature: "Output Sizing (Document / A4 / Custom px)",
    rectify: "Exact cropped document size, Print A4, or Custom W × H px",
    cloudScanners: "Usually forces A4 or US Letter with fixed white margins",
  },
  {
    feature: "Multi-Page PDF & ZIP",
    rectify: "Merged PDF, separate PDFs in ZIP, or WebP/JPG/PNG ZIP batches",
    cloudScanners: "Often limits page counts or restricts batch ZIP exports",
  },
  {
    feature: "Ink Sign & Permanent Redaction",
    rectify: "Drawn ink signature plus permanently flattened blackout & blur",
    cloudScanners: "Often omitted or stored as removable annotation layers",
  },
  {
    feature: "Cost & Watermarks",
    rectify: "Free, no account or sign-up, zero watermarks",
    cloudScanners: "Freemium paywalls, daily quotas, or branded watermarks",
  },
];
