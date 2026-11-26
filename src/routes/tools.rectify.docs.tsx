import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Layers,
  MonitorPlay,
  Package,
  Radio,
  ScanLine,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CodeBlock } from "../components/CodeBlock";
import { DefaultPageSkeleton } from "../components/PageSkeletons";
import { PixelCorners } from "../components/PixelMonogram";
import { Reveal } from "../components/Reveal";
import { SectionHeader } from "../components/SectionHeader";
import { ThemeToggle } from "../components/ThemeToggle";
import {
  RECTIFY_EMBED_NAMESPACE,
  type RectifyEmbedResultPayload,
  type RectifyToHostMessage,
} from "../lib/document-scanner/embed-protocol";
import { absUrl, SITE_NAME, SITE_URL } from "../lib/seo";

const DOCS_URL = absUrl("/tools/rectify/docs");
const RECTIFY_URL = absUrl("/tools/rectify");
const RECTIFY_OG_IMAGE = absUrl("/og-rectify.png");

const DOCS_TITLE = "Rectify Developer Docs — Free Client-Side Document Scanner Embed API & NPM SDK";
const DOCS_DESCRIPTION =
  "Embed the Rectify document scanner in any web app via iframe/popup postMessage API or install @iamabdullah/rectify-sdk. 100% browser-local, zero server API calls, PDF/ZIP/under-100KB support.";

type PlaygroundMode = "single" | "id-card";
type PlaygroundFormat = "pdf" | "webp" | "jpeg" | "png";
type PlaygroundMaxKb = "best" | "100" | "300";
type PlaygroundTheme = "light" | "dark";

interface LoggedEvent {
  id: number;
  timestamp: string;
  type: RectifyToHostMessage["type"];
  summary: string;
}

interface ReturnedPreview {
  fileName: string;
  mimeType: string;
  bytes: number;
  pageCount: number;
  format: RectifyEmbedResultPayload["format"];
  objectUrl: string;
  isImage: boolean;
}

function formatKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  return kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(1)} KB`;
}

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

function isRectifyToHostMessage(data: unknown): data is RectifyToHostMessage {
  if (!data || typeof data !== "object") return false;
  const candidate = data as { namespace?: unknown; type?: unknown };
  if (candidate.namespace !== RECTIFY_EMBED_NAMESPACE) return false;
  return (
    candidate.type === "rectify:ready" ||
    candidate.type === "rectify:complete" ||
    candidate.type === "rectify:cancel" ||
    candidate.type === "rectify:error"
  );
}

const ARCHITECTURE_PILLS = [
  { label: "$0 server cost", detail: "100% client-side" },
  { label: "Zero upload privacy", detail: "Files stay on-device" },
  { label: "No API keys or rate limits", detail: "Zero auth required" },
  { label: "Chrome · Edge · Safari · Firefox · Brave", detail: "Modern WebAssembly" },
] as const;

const VANILLA_IFRAME_SNIPPET = `<!-- 1. Mount the embedded scanner (include allow="camera" for live viewfinder) -->
<iframe
  id="rectify-scanner"
  src="https://iamabdullah.dev/tools/rectify?embed=1&mode=single&format=pdf&maxKb=100&theme=light&origin=https%3A%2F%2Fyour-app.com"
  allow="camera"
  style="width: 100%; height: 640px; border: 1px solid #e2e6ee; border-radius: 12px;"
  title="Rectify Document Scanner"
></iframe>

<script>
  const RECTIFY_ORIGIN = "https://iamabdullah.dev";
  const iframe = document.getElementById("rectify-scanner");

  window.addEventListener("message", (event) => {
    // Always verify the sender origin before trusting message payloads
    if (event.origin !== RECTIFY_ORIGIN) return;

    const msg = event.data;
    if (!msg || msg.namespace !== "rectify-embed:v1") return;

    if (msg.type === "rectify:ready") {
      console.log("Scanner ready:", msg.version, msg.capabilities);
    }

    if (msg.type === "rectify:complete") {
      const { fileName, mimeType, bytes, pageCount, blob } = msg.payload;
      console.log(\`Received \${fileName} (\${pageCount}p, \${Math.round(bytes / 1024)} KB)\`);

      // Upload directly to your own backend or attach to a FormData payload
      const form = new FormData();
      form.append("document", new File([blob], fileName, { type: mimeType }));
      // await fetch("/api/upload-kyc", { method: "POST", body: form });
    }

    if (msg.type === "rectify:cancel") {
      console.log("User cancelled scanning");
    }

    if (msg.type === "rectify:error") {
      console.error("Scanner error:", msg.message);
    }
  });

  // Optional: push an existing File into the embedded scanner
  function preloadFile(file) {
    iframe.contentWindow?.postMessage(
      {
        namespace: "rectify-embed:v1",
        type: "rectify:load",
        payload: { files: [file], fileName: file.name },
      },
      RECTIFY_ORIGIN,
    );
  }
</script>`;

const POPUP_API_SNIPPET = `import { openRectifyPopup } from "@iamabdullah/rectify-sdk/embed";

async function scanAndAttachDocument() {
  try {
    const result = await openRectifyPopup({
      mode: "single",        // "single" | "id-card"
      format: "pdf",         // "pdf" | "webp" | "jpeg" | "png"
      maxKb: 100,            // 100 | 200 | 300 | 500 | null
      sizeMode: "a4",        // "document" | "a4" | "custom"
      theme: "light",        // "light" | "dark"
      primaryLabel: "Attach to Application",
    });

    // result: { fileName, mimeType, bytes, pageCount, format, blob, dataUrl? }
    const file = new File([result.blob], result.fileName, {
      type: result.mimeType,
    });

    const formData = new FormData();
    formData.append("scan", file);
    await fetch("/api/documents", { method: "POST", body: formData });
  } catch (err) {
    // Rejects cleanly if the user cancels or closes the popup window
    console.warn("Scan cancelled or popup blocked:", err);
  }
}`;

const REACT_HOOK_SNIPPET = `import {
  RectifyEmbedFrame,
  useRectifyEmbed,
} from "@iamabdullah/rectify-sdk/react";

export function KycDocumentStep({
  onDocumentReady,
}: {
  onDocumentReady: (file: File) => void;
}) {
  const { openPopup, isOpen, lastResult, error } = useRectifyEmbed({
    mode: "id-card",
    format: "pdf",
    maxKb: 300,
    onComplete: (result) => {
      const file = new File([result.blob], result.fileName, {
        type: result.mimeType,
      });
      onDocumentReady(file);
    },
  });

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => void openPopup()} disabled={isOpen}>
        {isOpen ? "Scanner Open..." : "Scan Front & Back ID Card"}
      </button>

      {/* Or embed inline with automatic origin verification & camera permissions */}
      <RectifyEmbedFrame
        mode="single"
        format="pdf"
        maxKb={100}
        theme="dark"
        className="h-[600px] w-full rounded-xl border"
        onComplete={(result) => {
          onDocumentReady(
            new File([result.blob], result.fileName, { type: result.mimeType }),
          );
        }}
        onCancel={() => console.log("Cancelled")}
      />

      {lastResult ? (
        <p>
          Attached {lastResult.fileName} ({Math.round(lastResult.bytes / 1024)} KB)
        </p>
      ) : null}
      {error ? <p role="alert">{error.message}</p> : null}
    </div>
  );
}`;

const HEADLESS_SDK_SNIPPET = `import {
  detectHybridDocumentQuad,
  warpDocumentCanvas,
  applyScanFilterToCanvas,
  optimizeCanvasesToPdf,
  buildZipBlob,
} from "@iamabdullah/rectify-sdk";

/**
 * Run the entire document scan pipeline directly inside your own UI —
 * zero iframe, zero network requests, pure browser Canvas + ONNX/classical CV.
 */
export async function processCapturedPages(rawCanvases: HTMLCanvasElement[]) {
  const cleanedPages: HTMLCanvasElement[] = [];

  for (const sourceCanvas of rawCanvases) {
    // 1. Hybrid neural + classical quadrilateral boundary detection
    const detection = await detectHybridDocumentQuad(sourceCanvas);

    // 2. Perspective homography warp into a flat upright sheet
    const warped = await warpDocumentCanvas(
      sourceCanvas,
      detection.quad,
      "auto",
      2200,
    );

    // 3. Adaptive shadow removal & document clarity filter
    const enhanced = await applyScanFilterToCanvas(warped, "magic-color", {
      brightness: 0,
      contrast: 0,
      strength: 80,
    });

    cleanedPages.push(enhanced);
  }

  // 4. Build a portal-optimized multi-page A4 PDF under 100 KB
  const pdf = await optimizeCanvasesToPdf(cleanedPages, "100kb", {
    pageSize: "a4",
    title: "Verified Application Scan",
  });

  // 5. Or bundle multiple generated assets into a zero-dependency ZIP archive
  const pdfBytes = new Uint8Array(await pdf.blob.arrayBuffer());
  const archiveBlob = buildZipBlob([
    { name: "application-scan.pdf", data: pdfBytes },
  ]);

  return { pdf, archiveBlob };
}`;

const SELF_HOST_SNIPPET = `# 1. Install @iamabdullah/rectify-sdk in any Vite, Next.js, TanStack Start, or Remix app
npm install @iamabdullah/rectify-sdk

# 2. Optional: copy bundled ONNX & WASM assets into your public/ folder for 100% offline/self-hosted use
cp -r node_modules/@iamabdullah/rectify-sdk/assets/* public/scanic-ml/

# 3. Point the headless SDK to your local assets path at app startup:
# import { configureRectifyAssets } from "@iamabdullah/rectify-sdk";
# configureRectifyAssets("/scanic-ml/");`;

const QUERY_PARAMS_DOCS = [
  {
    name: "embed",
    values: "1 | true",
    defaultVal: "false",
    description:
      "Activates compact embed chrome (hides portfolio navigation & SEO guide, swaps export button to return scanned Blob via postMessage).",
  },
  {
    name: "mode",
    values: '"single" | "id-card"',
    defaultVal: '"single"',
    description:
      'Sets the initial workspace mode: multi-page document scanner ("single") or two-sided ID card A4 sheet builder ("id-card").',
  },
  {
    name: "format",
    values: '"pdf" | "webp" | "jpeg" | "png"',
    defaultVal: '"pdf"',
    description:
      'Preselects the default export format returned in rectify:complete ("jpg" is accepted as an alias for "jpeg").',
  },
  {
    name: "maxKb",
    values: '100 | 200 | 300 | 500 | "best"',
    defaultVal: '"best"',
    description:
      'Target portal file-size cap in kilobytes. Pass "best", "none", or "0" for unrestricted maximum clarity.',
  },
  {
    name: "sizeMode",
    values: '"document" | "a4" | "custom"',
    defaultVal: '"document"',
    description:
      "Controls output geometry: exact straightened sheet aspect ratio, print-ready A4 layout, or custom pixel dimensions.",
  },
  {
    name: "customWidthPx",
    values: "100..4096",
    defaultVal: "—",
    description:
      'Target pixel width when sizeMode="custom". Automatically clamped between 100 px and 4096 px.',
  },
  {
    name: "customHeightPx",
    values: "100..4096",
    defaultVal: "—",
    description:
      'Target pixel height when sizeMode="custom". Automatically clamped between 100 px and 4096 px.',
  },
  {
    name: "theme",
    values: '"light" | "dark"',
    defaultVal: "Host preference",
    description: "Forces the embedded studio surface palette to match your host application theme.",
  },
  {
    name: "returnDataUrl",
    values: "1 | true | 0 | false",
    defaultVal: "false",
    description:
      "When enabled, also includes a base64 dataUrl string alongside the binary Blob in rectify:complete.",
  },
  {
    name: "primaryLabel",
    values: "string (max 64 chars)",
    defaultVal: '"Use Scan"',
    description:
      'Customizes the primary completion button label (e.g., "Attach to Form" or "Submit KYC").',
  },
  {
    name: "origin",
    values: "https://your-app.com",
    defaultVal: "document.referrer",
    description:
      'Locks postMessage targetOrigin to your validated HTTP/HTTPS origin (also accepts alias "targetOrigin").',
  },
] as const;

const RECTIFY_TO_HOST_EVENTS = [
  {
    type: "rectify:ready",
    payload:
      '{ namespace: "rectify-embed:v1", type: "rectify:ready", version: "1.0", capabilities: string[] }',
    description:
      "Fired once the embedded studio mounts and is ready to accept host commands such as rectify:load or rectify:config.",
  },
  {
    type: "rectify:complete",
    payload:
      '{ namespace: "rectify-embed:v1", type: "rectify:complete", payload: { fileName, mimeType, bytes, pageCount, format, blob, dataUrl? } }',
    description:
      "Fired when the user confirms export. Transfers the final PDF, image, or ZIP directly as a structured-cloned Blob (plus optional dataUrl).",
  },
  {
    type: "rectify:cancel",
    payload: '{ namespace: "rectify-embed:v1", type: "rectify:cancel" }',
    description:
      "Fired when the user clicks Cancel / Close inside the embedded header without exporting a document.",
  },
  {
    type: "rectify:error",
    payload: '{ namespace: "rectify-embed:v1", type: "rectify:error", message: string }',
    description:
      "Fired if an export, file decode, or runtime operation fails so the host can display a contextual error banner.",
  },
] as const;

const HOST_TO_RECTIFY_COMMANDS = [
  {
    type: "rectify:load",
    payload:
      '{ namespace: "rectify-embed:v1", type: "rectify:load", payload: { files: Array<File | Blob>, fileName?: string, mode?: "single" | "id-card" } }',
    description:
      "Pushes one or more existing File/Blob images from the host app straight into the Rectify workspace for straightening and cleanup.",
  },
  {
    type: "rectify:config",
    payload:
      '{ namespace: "rectify-embed:v1", type: "rectify:config", payload: Omit<RectifyEmbedConfig, "embed"> }',
    description:
      "Updates mode, format, maxKb, sizeMode, theme, returnDataUrl, or primaryLabel dynamically without reloading the iframe.",
  },
  {
    type: "rectify:reset",
    payload: '{ namespace: "rectify-embed:v1", type: "rectify:reset" }',
    description:
      "Clears all active pages, redactions, and signatures inside the embedded studio and returns to the clean dropzone state.",
  },
] as const;

export const Route = createFileRoute("/tools/rectify/docs")({
  head: () => ({
    meta: [
      { title: DOCS_TITLE },
      { name: "description", content: DOCS_DESCRIPTION },
      { property: "og:title", content: DOCS_TITLE },
      { property: "og:description", content: DOCS_DESCRIPTION },
      { property: "og:type", content: "article" },
      { property: "og:url", content: DOCS_URL },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: RECTIFY_OG_IMAGE },
      { property: "og:image:secure_url", content: RECTIFY_OG_IMAGE },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: DOCS_TITLE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: DOCS_TITLE },
      { name: "twitter:description", content: DOCS_DESCRIPTION },
      { name: "twitter:image", content: RECTIFY_OG_IMAGE },
      { name: "twitter:image:alt", content: DOCS_TITLE },
    ],
    links: [
      { rel: "canonical", href: DOCS_URL },
      { rel: "alternate", hrefLang: "en", href: DOCS_URL },
      { rel: "alternate", hrefLang: "x-default", href: DOCS_URL },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "TechArticle",
              "@id": `${DOCS_URL}#article`,
              headline: DOCS_TITLE,
              name: DOCS_TITLE,
              description: DOCS_DESCRIPTION,
              url: DOCS_URL,
              mainEntityOfPage: {
                "@type": "WebPage",
                "@id": DOCS_URL,
              },
              image: RECTIFY_OG_IMAGE,
              inLanguage: "en",
              proficiencyLevel: "Beginner",
              dependencies:
                "Modern web browser with JavaScript, Canvas 2D, WebAssembly, and optional WebRTC camera permissions",
              about: {
                "@type": "WebApplication",
                name: "Rectify Document Scanner",
                url: RECTIFY_URL,
                applicationCategory: "UtilitiesApplication",
              },
              author: {
                "@type": "Person",
                name: SITE_NAME,
                url: SITE_URL,
              },
              publisher: {
                "@type": "Person",
                name: SITE_NAME,
                url: SITE_URL,
              },
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${DOCS_URL}#breadcrumb`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
                { "@type": "ListItem", position: 2, name: "Tools", item: absUrl("/tools") },
                { "@type": "ListItem", position: 3, name: "Rectify", item: RECTIFY_URL },
                {
                  "@type": "ListItem",
                  position: 4,
                  name: "Developer Docs",
                  item: DOCS_URL,
                },
              ],
            },
          ],
        }),
      },
    ],
  }),
  pendingComponent: DefaultPageSkeleton,
  component: RectifyDocsPage,
});

function SegmentedGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <div>
      <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
        {label}
      </span>
      <div
        role="group"
        aria-label={label}
        className="mt-2 inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-1"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] ${
                active
                  ? "bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]"
                  : "text-[var(--foreground-secondary)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RectifyEmbedPlayground() {
  const [mode, setMode] = useState<PlaygroundMode>("single");
  const [format, setFormat] = useState<PlaygroundFormat>("pdf");
  const [maxKb, setMaxKb] = useState<PlaygroundMaxKb>("100");
  const [theme, setTheme] = useState<PlaygroundTheme>("light");

  const [iframeOpen, setIframeOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [events, setEvents] = useState<LoggedEvent[]>([]);
  const [returnedPreview, setReturnedPreview] = useState<ReturnedPreview | null>(null);

  const eventCounterRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const popupRef = useRef<Window | null>(null);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    params.set("embed", "1");
    params.set("mode", mode);
    params.set("format", format);
    if (maxKb !== "best") {
      params.set("maxKb", maxKb);
    }
    params.set("theme", theme);
    return params.toString();
  }, [mode, format, maxKb, theme]);

  const canonicalEmbedUrl = `${RECTIFY_URL}?${queryString}`;

  const buildLocalEmbedUrl = useCallback(() => {
    const params = new URLSearchParams(queryString);
    if (typeof window !== "undefined" && window.location.origin) {
      params.set("origin", window.location.origin);
    }
    return `/tools/rectify?${params.toString()}`;
  }, [queryString]);

  const iframeSrc = useMemo(() => {
    if (!iframeOpen) return "";
    return buildLocalEmbedUrl();
  }, [iframeOpen, buildLocalEmbedUrl]);

  const revokeActivePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      revokeActivePreviewUrl();
    };
  }, [revokeActivePreviewUrl]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin && event.origin !== SITE_URL) {
        return;
      }

      if (!isRectifyToHostMessage(event.data)) return;

      const msg = event.data;
      const id = ++eventCounterRef.current;
      const timestamp = formatClock(new Date());

      let summary = "";
      if (msg.type === "rectify:ready") {
        summary = `v${msg.version} · capabilities: ${msg.capabilities.join(", ") || "standard"}`;
      } else if (msg.type === "rectify:complete") {
        const p = msg.payload;
        summary = `${p.fileName} · ${p.mimeType} · ${formatKb(p.bytes)} · ${p.pageCount} ${
          p.pageCount === 1 ? "page" : "pages"
        }`;

        if (p.blob instanceof Blob) {
          revokeActivePreviewUrl();
          const objectUrl = URL.createObjectURL(p.blob);
          previewUrlRef.current = objectUrl;
          setReturnedPreview({
            fileName: p.fileName,
            mimeType: p.mimeType,
            bytes: p.bytes,
            pageCount: p.pageCount,
            format: p.format,
            objectUrl,
            isImage: p.mimeType.startsWith("image/"),
          });
          toast.success(`Received ${p.fileName} (${formatKb(p.bytes)}) from Rectify`);
        }

        if (popupRef.current && !popupRef.current.closed) {
          popupRef.current.close();
          popupRef.current = null;
        }
      } else if (msg.type === "rectify:cancel") {
        summary = "User closed or cancelled scan session";
        if (popupRef.current && !popupRef.current.closed) {
          popupRef.current.close();
          popupRef.current = null;
        }
      } else if (msg.type === "rectify:error") {
        summary = msg.message;
      }

      setEvents((prev) => [{ id, timestamp, type: msg.type, summary }, ...prev].slice(0, 25));
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [revokeActivePreviewUrl]);

  const handleCopyUrl = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error("Clipboard unavailable in this browser");
      return;
    }
    try {
      await navigator.clipboard.writeText(canonicalEmbedUrl);
      setCopiedUrl(true);
      toast.success("Embed URL copied");
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedUrl(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      toast.error("Failed to copy embed URL");
    }
  };

  const handleOpenPopup = () => {
    const popupUrl = buildLocalEmbedUrl();
    const width = 1040;
    const height = 760;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const win = window.open(
      popupUrl,
      "rectify-embed-playground",
      `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
    );

    if (!win) {
      toast.error("Popup blocked by your browser — allow popups or use the inline iframe demo.");
      return;
    }

    popupRef.current = win;
    win.focus();
  };

  const handleClearLog = () => {
    setEvents([]);
  };

  const handleClearPreview = () => {
    revokeActivePreviewUrl();
    setReturnedPreview(null);
  };

  return (
    <section
      id="playground"
      aria-labelledby="playground-heading"
      className="paper-card relative scroll-mt-24 rounded-2xl p-5 sm:p-8"
    >
      <PixelCorners inset="10px" />

      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MonitorPlay className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
              Live Interactive Playground
            </span>
          </div>
          <h2
            id="playground-heading"
            className="mt-2 text-xl font-semibold tracking-tight text-[var(--foreground)] sm:text-2xl"
          >
            Test the <code className="font-mono text-[var(--accent-blue)]">rectify-embed:v1</code>{" "}
            Protocol
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            Configure query parameters, launch a real embedded iframe or popup instance right here,
            scan a sample or photo, and inspect the live{" "}
            <code className="font-mono text-xs text-[var(--foreground-secondary)]">
              postMessage
            </code>{" "}
            events and returned binary{" "}
            <code className="font-mono text-xs text-[var(--foreground-secondary)]">Blob</code>.
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]" aria-hidden="true" />
          Namespace: rectify-embed:v1
        </span>
      </div>

      {/* Configuration Controls */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SegmentedGroup
          label="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "single", label: "Document" },
            { value: "id-card", label: "Two-Sided ID Card" },
          ]}
        />
        <SegmentedGroup
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "pdf", label: "PDF" },
            { value: "webp", label: "WebP" },
            { value: "jpeg", label: "JPEG" },
            { value: "png", label: "PNG" },
          ]}
        />
        <SegmentedGroup
          label="Max File Size"
          value={maxKb}
          onChange={setMaxKb}
          options={[
            { value: "best", label: "Best" },
            { value: "100", label: "< 100 KB" },
            { value: "300", label: "< 300 KB" },
          ]}
        />
        <SegmentedGroup
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </div>

      {/* Generated Embed URL Bar */}
      <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 sm:p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Generated Embed URL
            </span>
            <code className="mt-1 block overflow-x-auto whitespace-nowrap font-mono text-xs text-[var(--foreground)]">
              {canonicalEmbedUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-mono text-xs text-[var(--foreground-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] sm:self-center"
          >
            {copiedUrl ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--status-emerald)]" aria-hidden="true" />
                <span className="text-[var(--status-emerald)]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy URL</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Launch Action Buttons */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setIframeOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          {iframeOpen ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Close Live Iframe Embed
            </>
          ) : (
            <>
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              Launch Live Iframe Embed
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleOpenPopup}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          Open Popup Demo
        </button>

        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
          Tip: click &ldquo;Try sample&rdquo; inside the scanner to trigger a live{" "}
          <code className="text-[var(--foreground-secondary)]">rectify:complete</code> Blob
          transfer.
        </span>
      </div>

      {/* Mounted Live Iframe */}
      {iframeOpen ? (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]"
                aria-hidden="true"
              />
              Live Embedded Instance ({mode} · {format.toUpperCase()} ·{" "}
              {maxKb === "best" ? "Best quality" : `< ${maxKb} KB`} · {theme})
            </span>
            <code className="hidden truncate sm:inline">{iframeSrc}</code>
          </div>
          <iframe
            key={iframeSrc}
            src={iframeSrc}
            title="Rectify Live Embedded Document Scanner Playground"
            allow="camera"
            className="h-[580px] w-full rounded-xl border border-[var(--border)] bg-[var(--background)]"
          />
        </div>
      ) : null}

      {/* Inspector + Returned Scan Preview Grid */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        {/* Live Event Inspector */}
        <div className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                Live Event Inspector
              </span>
              <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)]">
                {events.length}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearLog}
              disabled={events.length === 0}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] disabled:opacity-40"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          </div>

          <div className="max-h-60 min-h-[156px] flex-1 overflow-y-auto p-3 font-mono text-xs">
            {events.length === 0 ? (
              <div className="flex h-full min-h-[130px] flex-col items-center justify-center text-center text-[var(--muted-foreground)]">
                <p>Listening for window.postMessage events...</p>
                <p className="mt-1 text-[11px]">
                  Launch the iframe or popup above to capture{" "}
                  <code className="text-[var(--foreground-secondary)]">rectify:ready</code>,{" "}
                  <code className="text-[var(--foreground-secondary)]">rectify:complete</code>, and{" "}
                  <code className="text-[var(--foreground-secondary)]">rectify:cancel</code>.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {events.map((evt) => (
                  <li
                    key={evt.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          evt.type === "rectify:complete"
                            ? "text-[var(--status-emerald)]"
                            : evt.type === "rectify:error"
                              ? "text-[var(--status-amber)]"
                              : "text-[var(--accent-blue)]"
                        }`}
                      >
                        {evt.type}
                      </span>
                      <span className="text-[10px] text-[var(--muted-foreground)]">
                        {evt.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 break-all text-[11px] text-[var(--foreground-secondary)]">
                      {evt.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Returned Scan Preview Card */}
        <div className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <FileText className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                Returned Scan Preview
              </span>
            </div>
            {returnedPreview ? (
              <button
                type="button"
                onClick={handleClearPreview}
                className="font-mono text-[11px] text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
              >
                Reset
              </button>
            ) : null}
          </div>

          <div className="flex flex-1 flex-col justify-between p-4">
            {returnedPreview ? (
              <>
                <div className="space-y-3">
                  {returnedPreview.isImage ? (
                    <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                      <img
                        src={returnedPreview.objectUrl}
                        alt={`Returned scan preview: ${returnedPreview.fileName}`}
                        className="max-h-40 w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] font-mono text-xs font-semibold uppercase text-[var(--accent-blue)]">
                        {returnedPreview.format}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-semibold text-[var(--foreground)]">
                          {returnedPreview.fileName}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
                          Binary Blob received via postMessage
                        </p>
                      </div>
                    </div>
                  )}

                  <dl className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-[11px]">
                    <div className="min-w-0">
                      <dt className="text-[var(--muted-foreground)]">File Name</dt>
                      <dd className="mt-0.5 truncate text-[var(--foreground)]">
                        {returnedPreview.fileName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--muted-foreground)]">Size</dt>
                      <dd className="mt-0.5 text-[var(--status-emerald)]">
                        {formatKb(returnedPreview.bytes)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--muted-foreground)]">MIME Type</dt>
                      <dd className="mt-0.5 truncate text-[var(--foreground)]">
                        {returnedPreview.mimeType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--muted-foreground)]">Pages</dt>
                      <dd className="mt-0.5 text-[var(--foreground)]">
                        {returnedPreview.pageCount}{" "}
                        {returnedPreview.pageCount === 1 ? "page" : "pages"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={returnedPreview.objectUrl}
                  download={returnedPreview.fileName}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download Returned File
                </a>
              </>
            ) : (
              <div className="flex min-h-[130px] flex-1 flex-col items-center justify-center text-center">
                <p className="font-mono text-xs text-[var(--muted-foreground)]">
                  No scan returned yet
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--muted-foreground)]">
                  Complete an export inside the live iframe or popup to inspect its metadata, image
                  preview, and download the returned Blob.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function RectifyDocsLogoMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M3.25 6.5V3.75C3.25 3.47386 3.47386 3.25 3.75 3.25H6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M13.5 3.25H16.25C16.5261 3.25 16.75 3.47386 16.75 3.75V6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M16.75 13.5V16.25C16.75 16.5261 16.5261 16.75 16.25 16.75H13.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.5 16.75H3.75C3.47386 16.75 3.25 16.5261 3.25 16.25V13.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.25 6.85L13.75 5.85L14.4 13.85L5.6 14.35L6.25 6.85Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <circle cx="13.75" cy="5.85" r="1.5" fill="#10b981" />
    </svg>
  );
}

function RectifyDocsPage() {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-[#f7f8fa] text-[#111318] dark:bg-[#090a0d] dark:text-[#f4f5f7]">
      {/* Standalone Rectify Top Studio Header */}
      <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[#e2e6ee] bg-white px-2.5 sm:h-14 sm:px-4 dark:border-white/[0.08] dark:bg-[#111318]">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/tools/rectify"
            aria-label="Back to Rectify Studio"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#5c6370] transition-colors hover:bg-[#f1f3f6] hover:text-[#111318] dark:text-[#9098a6] dark:hover:bg-white/[0.06] dark:hover:text-[#f4f5f7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Studio</span>
          </Link>

          <span className="h-4 w-px shrink-0 bg-[#e2e6ee] dark:bg-white/[0.1]" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-2 text-[#111318] dark:text-[#f4f5f7]">
            <RectifyDocsLogoMark />
            <span className="font-display text-sm font-semibold tracking-tight">Rectify</span>
            <span className="rounded-md border border-[#e2e6ee] bg-[#f7f8fa] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[#5c6370] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6]">
              API Docs
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/tools/rectify"
            className="hidden h-8 items-center gap-1.5 rounded-lg bg-[#111318] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1f242e] sm:inline-flex dark:bg-[#f4f5f7] dark:text-[#090a0d] dark:hover:bg-white"
          >
            <span>Open Studio</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <ThemeToggle className="border-[#e2e6ee] bg-[#f7f8fa] text-[#5c6370] hover:border-[#cbd1dc] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#171a21] dark:text-[#9098a6] dark:hover:border-white/[0.16] dark:hover:text-[#f4f5f7]" />
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Quiet Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 font-mono text-xs text-[var(--muted-foreground)]"
        >
          <Link to="/tools" className="transition-colors hover:text-[var(--foreground)]">
            Tools
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/tools/rectify" className="transition-colors hover:text-[var(--foreground)]">
            Rectify
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[var(--foreground)]">Developer Docs</span>
        </nav>

        {/* 1. Header & Quick Architecture Pill Row */}
        <SectionHeader
          eyebrow="DEVELOPER DOCUMENTATION"
          title="Embed Rectify or use the client-side SDK"
          description="Drop a private, browser-local document scanner into any web application via an iframe or popup postMessage API—or import @iamabdullah/rectify-sdk to run perspective detection, shadow cleanup, and under-100 KB PDF generation directly inside your own UI."
        />

        <Reveal className="mt-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/tools/rectify"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
            >
              Open Rectify Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <a
              href="#playground"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
            >
              Jump to Live Playground
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ARCHITECTURE_PILLS.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              >
                <dt className="font-mono text-xs font-semibold text-[var(--foreground)]">
                  {item.label}
                </dt>
                <dd className="mt-0.5 font-mono text-[11px] text-[var(--muted-foreground)]">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>

        {/* 2. Live Interactive Embed Playground */}
        <Reveal delay={0.04} className="mt-10 sm:mt-14">
          <RectifyEmbedPlayground />
        </Reveal>

        {/* 3. Integration Guides */}
        <section aria-labelledby="integration-guides-heading" className="mt-14 space-y-8 sm:mt-16">
          <Reveal>
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                Integration Guides
              </span>
            </div>
            <h2
              id="integration-guides-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]"
            >
              Four ways to integrate Rectify
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
              Choose the zero-install hosted iframe/popup protocol for fastest rollout, or install{" "}
              <code className="font-mono text-xs text-[var(--foreground-secondary)]">
                @iamabdullah/rectify-sdk
              </code>{" "}
              for typed wrappers and full headless Canvas control.
            </p>
          </Reveal>

          {/* Option 1A: Vanilla HTML / JS iframe + postMessage */}
          <Reveal>
            <article className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                    Option 1A · Zero Dependencies
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-[var(--foreground)]">
                    HTML / Vanilla JS <code className="font-mono text-base">&lt;iframe&gt;</code> +{" "}
                    <code className="font-mono text-base">postMessage</code>
                  </h3>
                </div>
                <span className="self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted-foreground)] sm:self-center">
                  Works in any stack
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Embed{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">
                  /tools/rectify?embed=1
                </code>{" "}
                directly in a modal or step wizard. Always validate{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">
                  event.origin === &quot;https://iamabdullah.dev&quot;
                </code>{" "}
                and pass{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">
                  allow=&quot;camera&quot;
                </code>{" "}
                so users can capture paper documents live from mobile or desktop webcams.
              </p>
              <div className="mt-4">
                <CodeBlock
                  code={VANILLA_IFRAME_SNIPPET}
                  language="html"
                  filename="rectify-embed.html"
                />
              </div>
            </article>
          </Reveal>

          {/* Option 1B: Popup Promise API */}
          <Reveal>
            <article className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                    Option 1B · Promise Helper
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-[var(--foreground)]">
                    Popup Promise API (
                    <code className="font-mono text-base">@iamabdullah/rectify-sdk/embed</code>)
                  </h3>
                </div>
                <span className="self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted-foreground)] sm:self-center">
                  TypeScript + ESM
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Open Rectify in a clean centered popup window and{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">await</code> the
                scanned document as a single Promise. Origin verification,{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">window.opener</code>{" "}
                cleanup, and cancel detection are handled automatically.
              </p>
              <div className="mt-4">
                <CodeBlock code={POPUP_API_SNIPPET} language="ts" filename="scan-popup.ts" />
              </div>
            </article>
          </Reveal>

          {/* Option 1C: React / Next.js Hook & Component */}
          <Reveal>
            <article className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                    Option 1C · React 18 / 19 &amp; Next.js
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-[var(--foreground)]">
                    React Hook &amp; Frame (
                    <code className="font-mono text-base">@iamabdullah/rectify-sdk/react</code>)
                  </h3>
                </div>
                <span className="self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted-foreground)] sm:self-center">
                  useRectifyEmbed + RectifyEmbedFrame
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Drop{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">
                  useRectifyEmbed()
                </code>{" "}
                or{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">
                  &lt;RectifyEmbedFrame /&gt;
                </code>{" "}
                into KYC onboarding forms, student admission portals, or expense workflows without
                wiring raw message listeners by hand.
              </p>
              <div className="mt-4">
                <CodeBlock
                  code={REACT_HOOK_SNIPPET}
                  language="tsx"
                  filename="KycDocumentStep.tsx"
                />
              </div>
            </article>
          </Reveal>

          {/* Option 2: Headless NPM SDK */}
          <Reveal>
            <article className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                    Option 2 · Headless Engine (Zero Iframe)
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-[var(--foreground)]">
                    Headless NPM SDK (
                    <code className="font-mono text-base">@iamabdullah/rectify-sdk</code>)
                  </h3>
                </div>
                <span className="self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted-foreground)] sm:self-center">
                  Pure Client Pipeline
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Build a completely custom scanning experience inside your own design system using
                the exact same computer-vision, perspective warp, adaptive filter, PDF 1.4 writer,
                and ZIP 2.0 archiver modules powering Rectify Studio.
              </p>
              <div className="mt-4">
                <CodeBlock
                  code={HEADLESS_SDK_SNIPPET}
                  language="ts"
                  filename="headless-scan-pipeline.ts"
                />
              </div>
            </article>
          </Reveal>
        </section>

        {/* 4. Protocol Reference Tables */}
        <section aria-labelledby="protocol-reference-heading" className="mt-14 space-y-8 sm:mt-16">
          <Reveal>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                Protocol Reference
              </span>
            </div>
            <h2
              id="protocol-reference-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]"
            >
              Query Parameters, Events &amp; Commands
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--muted-foreground)]">
              Every message exchanged on the channel carries{" "}
              <code className="font-mono text-xs text-[var(--foreground-secondary)]">
                namespace: &quot;rectify-embed:v1&quot;
              </code>{" "}
              so it never collides with third-party embeds, browser extensions, or analytics frames.
            </p>
          </Reveal>

          {/* Query Parameters Table */}
          <Reveal>
            <div className="paper-card overflow-hidden rounded-2xl">
              <div className="border-b border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3.5">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
                  URL Query Parameters (GET /tools/rectify?embed=1&amp;...)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 font-mono text-[11px] text-[var(--muted-foreground)]">
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Parameter
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Accepted Values
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Default
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Behavior
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {QUERY_PARAMS_DOCS.map((param) => (
                      <tr
                        key={param.name}
                        className="transition-colors hover:bg-[var(--surface-subtle)]/40"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono font-semibold text-[var(--accent-blue)]">
                          {param.name}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-[var(--foreground)]">
                          {param.values}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-[var(--muted-foreground)]">
                          {param.defaultVal}
                        </td>
                        <td className="px-5 py-3.5 leading-relaxed text-[var(--foreground-secondary)]">
                          {param.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Reveal>

          {/* Events: Rectify -> Host */}
          <Reveal>
            <div className="paper-card overflow-hidden rounded-2xl">
              <div className="border-b border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3.5">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
                  Events: Rectify &rarr; Host (window.addEventListener(&quot;message&quot;))
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 font-mono text-[11px] text-[var(--muted-foreground)]">
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Event Type
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Payload Shape
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        When Fired
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {RECTIFY_TO_HOST_EVENTS.map((evt) => (
                      <tr
                        key={evt.type}
                        className="transition-colors hover:bg-[var(--surface-subtle)]/40"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono font-semibold text-[var(--status-emerald)]">
                          {evt.type}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[var(--foreground)]">
                          <code className="break-words">{evt.payload}</code>
                        </td>
                        <td className="px-5 py-3.5 leading-relaxed text-[var(--foreground-secondary)]">
                          {evt.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Reveal>

          {/* Commands: Host -> Rectify */}
          <Reveal>
            <div className="paper-card overflow-hidden rounded-2xl">
              <div className="border-b border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3.5">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
                  Commands: Host &rarr; Rectify (iframe.contentWindow.postMessage)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 font-mono text-[11px] text-[var(--muted-foreground)]">
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Command Type
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Message Shape
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Effect
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {HOST_TO_RECTIFY_COMMANDS.map((cmd) => (
                      <tr
                        key={cmd.type}
                        className="transition-colors hover:bg-[var(--surface-subtle)]/40"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono font-semibold text-[var(--accent-blue)]">
                          {cmd.type}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[var(--foreground)]">
                          <code className="break-words">{cmd.payload}</code>
                        </td>
                        <td className="px-5 py-3.5 leading-relaxed text-[var(--foreground-secondary)]">
                          {cmd.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Reveal>

          {/* Self-Hosting & Offline Setup Note */}
          <Reveal>
            <div className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <div className="flex items-start gap-3">
                <Package
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-[var(--foreground)]">
                    Self-Hosting &amp; Offline Setup
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                    <code className="font-mono text-xs text-[var(--foreground)]">
                      @iamabdullah/rectify-sdk
                    </code>{" "}
                    ships with zero backend dependencies. For air-gapped or fully self-hosted
                    deployments, copy the bundled ONNX model and WASM files from the package into
                    your app&apos;s{" "}
                    <code className="font-mono text-xs text-[var(--foreground)]">/scanic-ml/</code>{" "}
                    static directory, call{" "}
                    <code className="font-mono text-xs text-[var(--foreground)]">
                      configureRectifyAssets(&quot;/scanic-ml/&quot;)
                    </code>
                    , and ensure your host CSP /{" "}
                    <code className="font-mono text-xs text-[var(--foreground)]">
                      Permissions-Policy
                    </code>{" "}
                    allows camera access when using live capture.
                  </p>

                  <div className="mt-4">
                    <CodeBlock
                      code={SELF_HOST_SNIPPET}
                      language="bash"
                      filename="self-host-setup.sh"
                    />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                      <Terminal
                        className="h-3.5 w-3.5 text-[var(--accent-blue)]"
                        aria-hidden="true"
                      />
                      <span>Zero telemetry · Zero watermarks · 100% client-side execution</span>
                    </div>
                    <Link
                      to="/tools/rectify"
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--accent-blue)] transition-colors hover:underline underline-offset-4"
                    >
                      Launch Full Rectify Studio
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </div>

      {/* Quiet Standalone Rectify Docs Footer */}
      <footer className="border-t border-[#e2e6ee] bg-white px-4 py-5 dark:border-white/[0.08] dark:bg-[#111318]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 text-xs text-[#5c6370] dark:text-[#9098a6]">
          <span className="font-mono text-[11px]">
            Rectify Developer Platform · 100% Browser-Local
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/tools/rectify"
              className="transition-colors hover:text-[#111318] dark:hover:text-[#f4f5f7]"
            >
              Rectify Studio
            </Link>
            <Link
              to="/tools"
              className="transition-colors hover:text-[#111318] dark:hover:text-[#f4f5f7]"
            >
              All Tools
            </Link>
            <Link
              to="/"
              className="transition-colors hover:text-[#111318] dark:hover:text-[#f4f5f7]"
            >
              Abdullah Al Mamun
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
