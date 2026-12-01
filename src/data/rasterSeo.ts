export interface RasterHowToStep {
  number: string;
  name: string;
  text: string;
}

export interface RasterCapability {
  title: string;
  description: string;
}

export interface RasterFaqItem {
  question: string;
  answer: string;
}

export interface RasterFormatGuideRow {
  readonly format: string;
  readonly bestFor: string;
  readonly transparency: string;
  readonly under100KbCap: string;
  readonly recommendedDpi: string;
}

export interface RasterComparisonRow {
  readonly feature: string;
  readonly raster: string;
  readonly cloudConverters: string;
}

export const RASTER_TITLE =
  "Raster — Free Bulk PDF to JPG, PNG & WebP Converter (Private, Zero Upload)";

export const RASTER_DESCRIPTION =
  "Convert single or bulk PDF files into crisp JPG, PNG, or WebP images up to 300 DPI, compress pages under 100 KB, choose exact page ranges, and download organized ZIPs — 100% private in your browser.";

export const RASTER_GEO_HEADING =
  "Private single and bulk PDF to image conversion, directly in your browser";

export const RASTER_GEO_SUMMARY =
  "Raster is a free, 100% browser-local PDF to image converter built for turning one or dozens of PDF files into crisp JPG, PNG, or WebP images without uploading sensitive documents to any server. Choose exact page ranges, render at 150, 200, or 300 DPI, keep PNG backgrounds transparent, cap every image under 100 KB or 300 KB for online portals, and download all pages as an organized ZIP archive.";

export const RASTER_COMPATIBILITY_LINE =
  "Works across Chrome, Microsoft Edge, Safari, Firefox, and Brave — desktop and mobile.";

export const RASTER_HOW_TO_STEPS: readonly RasterHowToStep[] = [
  {
    number: "01",
    name: "Drop one or multiple PDF files",
    text: "Drag and drop a single PDF or a bulk batch of PDFs onto the dropzone, or pick files from your device. Password-protected PDFs can be unlocked locally in your browser.",
  },
  {
    number: "02",
    name: "Select pages, format, and resolution",
    text: "Inspect visual page thumbnails, filter pages with range syntax like 1, 3-5, choose JPG, PNG, or WebP, pick 150–300 DPI clarity, and optionally set an under-100 KB or 300 KB per-image cap.",
  },
  {
    number: "03",
    name: "Download single images or a bulk ZIP",
    text: "Export any single page with one click, or batch-convert every selected page across all PDFs into one clean ZIP archive organized either into per-PDF folders or a flat list.",
  },
] as const;

export const RASTER_CAPABILITIES: readonly RasterCapability[] = [
  {
    title: "Bulk Multi-PDF Batch Queue",
    description:
      "Load dozens of PDF invoices, certificates, or slide decks at once, manage per-file page selections, and convert every PDF together in one memory-safe batch.",
  },
  {
    title: "JPG, PNG & WebP up to 300 DPI",
    description:
      "Render crisp print-grade 300 DPI pages, balanced 200 DPI documents, or fast 150 DPI web previews, with optional transparent background preservation for PNG and WebP.",
  },
  {
    title: "Visual Page Picker & Range Syntax",
    description:
      "Click page thumbnails to include or skip individual pages, inspect full-size previews in a lightbox, or type ranges like 1, 4-6 to select pages in seconds.",
  },
  {
    title: "Under 100 KB / 300 KB Per-Image Cap",
    description:
      "Automatically optimize JPEG and WebP quality so every exported page stays strictly beneath strict government, visa, job, or university portal file-size limits.",
  },
  {
    title: "Organized Bulk ZIP Archives",
    description:
      "Download one-page exports directly as an image, or package multi-page and multi-PDF batches into an instant ZIP with clean per-PDF folders or flat sequential filenames.",
  },
  {
    title: "100% Browser-Local & Password Ready",
    description:
      "All PDF parsing, canvas rendering, compression, and ZIP packaging execute locally in Chrome, Edge, Safari, Firefox, and Brave—even for encrypted PDFs, with zero uploads.",
  },
] as const;

export const RASTER_FAQS: readonly RasterFaqItem[] = [
  {
    question: "Are my PDF files uploaded to any server during conversion?",
    answer:
      "No. Raster runs 100% locally inside your browser using a self-hosted PDF rendering worker and client-side encoders. Your invoices, IDs, contracts, and certificates never leave your device.",
  },
  {
    question: "Can I convert multiple PDFs to JPG or PNG in bulk at the same time?",
    answer:
      "Yes. Drop or select multiple PDF files together, adjust page selections for each PDF if needed, and click Download ZIP. Raster renders every page sequentially to stay memory-safe and packages all images into one ZIP organized either into per-PDF folders or a flat list.",
  },
  {
    question: "How do I convert only specific pages from a PDF?",
    answer:
      "Click any page thumbnail in the preview grid to toggle it on or off, or type a page range such as 1, 3-5, 8 into the Page Range input and apply it. You can also download any individual page immediately via its quick download button.",
  },
  {
    question: "Can I compress each converted JPG or WebP under 100 KB or 300 KB?",
    answer:
      "Yes. Choose JPG or WebP format and select < 100 KB, < 200 KB, < 300 KB, or < 500 KB under Max Size per Image. Raster automatically balances quality and sharpness so every exported page stays under your target ceiling.",
  },
  {
    question: "What DPI should I choose for web sharing vs printing?",
    answer:
      "Use 150 DPI for fast sharing, messaging apps, and web previews; 200 DPI for crisp everyday documents and slides; and 300 DPI for print-ready posters, receipts, certificates, and fine small text.",
  },
  {
    question: "Does Raster support transparent PNG backgrounds and password-protected PDFs?",
    answer:
      "Yes. When exporting PNG or WebP, you can switch Background to Transparent so pages without opaque paper fills preserve transparency. Encrypted PDFs prompt for the password locally in your browser without transmitting it anywhere.",
  },
  {
    question: "Is Raster completely free, and which browsers are supported?",
    answer:
      "Raster is 100% free with no accounts, no page limits, and no watermarks. It works on desktop and mobile across Chrome, Microsoft Edge, Safari (macOS and iOS), Firefox, and Brave.",
  },
] as const;

export const RASTER_FORMAT_GUIDE_ROWS: readonly RasterFormatGuideRow[] = [
  {
    format: "JPG",
    bestFor: "Forms, photo-heavy PDFs, invoices & universal upload portals",
    transparency: "No (white fill)",
    under100KbCap: "Supported",
    recommendedDpi: "150–200 DPI (300 DPI print)",
  },
  {
    format: "PNG",
    bestFor: "Crisp small text, diagrams, certificates & transparent pages",
    transparency: "Yes (optional)",
    under100KbCap: "Lossless (use JPG/WebP)",
    recommendedDpi: "200–300 DPI",
  },
  {
    format: "WebP",
    bestFor: "Smallest web-ready images & strict portal file-size ceilings",
    transparency: "Yes (optional)",
    under100KbCap: "Supported",
    recommendedDpi: "150–200 DPI",
  },
] as const;

export const RASTER_COMPARISON_ROWS: readonly RasterComparisonRow[] = [
  {
    feature: "Privacy & Uploads",
    raster: "100% browser-local rendering; PDFs never leave your device",
    cloudConverters: "Uploads full PDF documents to external servers",
  },
  {
    feature: "Bulk Multi-PDF Queue",
    raster: "Batch-convert multiple PDFs into one foldered or flat ZIP",
    cloudConverters: "Often limited to one file at a time without a paid tier",
  },
  {
    feature: "Portal < 100 KB Optimization",
    raster: "Built-in < 100 KB, < 200 KB, < 300 KB & < 500 KB per-image caps",
    cloudConverters: "Fixed export quality with no per-image file-size ceiling",
  },
  {
    feature: "Encrypted PDFs",
    raster: "Unlocks password-protected PDFs locally inside your browser",
    cloudConverters: "Requires transmitting both the PDF and password to a server",
  },
  {
    feature: "Cost & Watermarks",
    raster: "Free, no account or daily limit, zero watermarks",
    cloudConverters: "Hourly conversion quotas, size caps, or subscription paywalls",
  },
] as const;
