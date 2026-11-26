# @iamabdullah/rectify-sdk

Zero-dependency client-side document scanner SDK and embeddable `postMessage` widget for modern web applications. Runs 100% in the browser — documents never leave the user's device.

**Live Studio:** [https://iamabdullah.dev/tools/rectify](https://iamabdullah.dev/tools/rectify)

## Capabilities

- **Hybrid ONNX + Classical Corner Detection**: `DocCornerNet` ONNX WASM model fused with 1-corner parallelogram skew repair, RANSAC gradient edge snapping, and classical foreground sheet rescue.
- **Perspective Rectification**: Projective homography warp with automatic aspect-ratio estimation, A4/ID-card presets, and EXIF orientation normalization.
- **Document Enhancement Filters**: Per-channel chromatic illumination normalization (`magic-color`), shadow-free `grayscale`, and integral-image Bradley-Roth adaptive thresholding (`bw-sharp`).
- **Portal-Ready Export & Size Ceilings**: Binary-search quality + progressive downscale optimizer targeting `100kb`, `200kb`, `300kb`, or `500kb` ceilings across WebP, JPEG, and multi-page PDF 1.4.
- **Multi-Page PDF & ZIP Writers**: Pure TypeScript PDF 1.4 (`/DCTDecode`) and ZIP 2.0 (STORE + CRC-32) builders with zero third-party runtime dependencies.
- **Destructive Redaction & Ink Signatures**: Irreversible blackout / downsampled blur redaction and transparent ink signature extraction + compositing.
- **Two-Sided ID Card Stitching**: Automatic print-ready A4 sheet layout placing front and back card captures cleanly centered.
- **Embeddable Studio Widget**: Drop-in `<iframe>` and centered popup helpers (`< 2 KB` client) plus optional React 18/19 bindings.

## Installation

```bash
npm install @iamabdullah/rectify-sdk
# or
pnpm add @iamabdullah/rectify-sdk
# or
bun add @iamabdullah/rectify-sdk
```

| Entrypoint | Purpose |
| --- | --- |
| `@iamabdullah/rectify-sdk` | Full headless browser engine + embed client helpers |
| `@iamabdullah/rectify-sdk/embed` | Lightweight `< 2 KB` iframe & popup `postMessage` client only |
| `@iamabdullah/rectify-sdk/react` | Optional React 18/19 `<RectifyEmbedFrame />` component and `useRectifyEmbed` hook |
| `@iamabdullah/rectify-sdk/assets/*` | Self-hostable `doccornernet_lean.ort`, `ort-wasm-simd-threaded.wasm`, and `ort-wasm-simd-threaded.mjs` |

## Quickstart 1: Popup Scanner (Any Framework)

Open the hosted Rectify studio in a centered `1120x780` popup and receive a ready-to-upload `File` and `Blob` via origin-verified `postMessage`:

```ts
import { openRectifyPopup } from "@iamabdullah/rectify-sdk/embed";

const result = await openRectifyPopup({
  mode: "single",
  format: "pdf",
  maxKb: 200,
  sizeMode: "a4",
  theme: "dark",
  primaryLabel: "Attach to Application",
});

if (result) {
  const formData = new FormData();
  formData.append("document", result.file, result.fileName);
  await fetch("/api/upload", { method: "POST", body: formData });
}
```

## Quickstart 2: Inline Iframe Mount

```ts
import { mountRectifyEmbed } from "@iamabdullah/rectify-sdk/embed";

const container = document.getElementById("scanner-root")!;

const handle = mountRectifyEmbed(container, {
  mode: "id-card",
  format: "webp",
  maxKb: 100,
  theme: "dark",
  onReady: ({ version, capabilities }) => {
    console.log("Rectify ready:", version, capabilities);
  },
  onComplete: (result) => {
    console.log("Scanned:", result.fileName, result.bytes, result.file);
  },
  onCancel: () => {
    console.log("Scan cancelled");
  },
  onError: (err) => {
    console.error("Scan failed:", err);
  },
});

// Optional imperative controls:
// handle.loadFiles([file]);
// handle.updateConfig({ format: "pdf", maxKb: 300 });
// handle.reset();
// handle.destroy();
```

## Quickstart 3: React 18 / 19 Integration

### Popup Hook (`useRectifyEmbed`)

```tsx
import { useRectifyEmbed } from "@iamabdullah/rectify-sdk/react";

export function UploadDocumentButton({ onScanned }: { onScanned: (file: File) => void }) {
  const { openPopup, isOpen, lastResult, error } = useRectifyEmbed({
    format: "pdf",
    maxKb: 200,
    sizeMode: "a4",
  });

  const handleClick = async () => {
    const result = await openPopup();
    if (result) {
      onScanned(result.file);
    }
  };

  return (
    <div>
      <button type="button" onClick={handleClick} disabled={isOpen}>
        {isOpen ? "Scanner Open..." : "Scan Document"}
      </button>
      {lastResult && <p>Attached: {lastResult.fileName} ({Math.round(lastResult.bytes / 1024)} KB)</p>}
      {error && <p role="alert">{error.message}</p>}
    </div>
  );
}
```

### Inline Component (`<RectifyEmbedFrame />`)

```tsx
import { RectifyEmbedFrame } from "@iamabdullah/rectify-sdk/react";

export function EmbeddedScannerModal({
  onComplete,
  onClose,
}: {
  onComplete: (file: File) => void;
  onClose: () => void;
}) {
  return (
    <RectifyEmbedFrame
      mode="single"
      format="pdf"
      maxKb={300}
      theme="dark"
      style={{ height: 680, borderRadius: 12 }}
      onComplete={(result) => onComplete(result.file)}
      onCancel={onClose}
    />
  );
}
```

## Quickstart 4: Headless Browser Scanner Engine

Build a completely custom UI on top of Rectify's browser pipeline (works in Vite, Next.js, Webpack, Turbopack, Rollup, Parcel, and Esbuild with zero bundler plugins):

```ts
import {
  applyExportDimensionsToCanvas,
  applyScanFilterToCanvas,
  detectHybridDocumentQuad,
  loadNormalizedImageCanvases,
  optimizeCanvasesToPdf,
  preloadHybridMlModel,
  warpDocumentCanvas,
} from "@iamabdullah/rectify-sdk";

// Optional: warm up the ~3.3 MB ONNX model & WASM runtime ahead of time
preloadHybridMlModel();

export async function scanImageToCompactPdf(inputFile: File): Promise<Blob> {
  // 1. Decode image with EXIF orientation normalized
  const { exportCanvas, previewCanvas } = await loadNormalizedImageCanvases(inputFile);

  // 2. Detect document corners (DocCornerNet ONNX + classical fallback)
  const detection = await detectHybridDocumentQuad(previewCanvas);

  // 3. Perspective-rectify full-resolution export canvas
  const warped = await warpDocumentCanvas(exportCanvas, detection.quad, "auto");

  // 4. Apply Magic Color paper whitening & ink sharpening
  const enhanced = await applyScanFilterToCanvas(warped, "magic-color", {
    brightness: 0,
    contrast: 0,
    strength: 80,
  });

  // 5. Fit onto A4 and optimize under 200 KB as a valid PDF 1.4 document
  const a4Page = applyExportDimensionsToCanvas(enhanced, { mode: "a4" });
  const { blob } = await optimizeCanvasesToPdf([a4Page], "200kb", {
    pageSize: "a4",
    title: "Scanned Document",
  });

  return blob;
}
```

### Privacy Redaction, Ink Signatures & ID Card Stitching

```ts
import {
  compositeAnnotationsOnCanvas,
  extractCleanSignatureDataUrl,
  stitchTwoSidedCardToFile,
} from "@iamabdullah/rectify-sdk";

// Extract a crisp transparent signature PNG from a white-paper capture or drawing canvas
const signatureDataUrl = extractCleanSignatureDataUrl(signatureCanvas, "blue");

// Burn irreversible redactions and composite signature overlays onto the scanned page
const finalCanvas = await compositeAnnotationsOnCanvas(scannedCanvas, {
  redactions: [{ id: "r1", x: 0.12, y: 0.4, w: 0.35, h: 0.06, style: "blackout" }],
  signatures: [{ id: "s1", dataUrl: signatureDataUrl, x: 0.65, y: 0.82, w: 0.24, h: 0.08, aspectRatio: 3 }],
});

// Combine front & back ID card captures onto a single A4 WebP sheet
const cardSheetFile = await stitchTwoSidedCardToFile(frontFile, backFile, "id-card-a4.webp");
```

## Self-Hosting ONNX WASM & Model Assets

By default, the headless detector loads its ONNX Runtime WASM and `DocCornerNet` model (~3.3 MB total) from `https://iamabdullah.dev/scanic-ml/`. For air-gapped networks, strict CSP policies, or zero third-party requests, copy the bundled files from `@iamabdullah/rectify-sdk/assets/` into your app's static public directory (e.g. `public/scanic-ml/`) and call `configureRectifyAssets` before scanning:

```bash
cp node_modules/@iamabdullah/rectify-sdk/assets/* public/scanic-ml/
```

```ts
import { configureRectifyAssets, preloadHybridMlModel } from "@iamabdullah/rectify-sdk";

configureRectifyAssets("/scanic-ml/");
preloadHybridMlModel();
```

Included assets:
- `doccornernet_lean.ort` — Quantized DocCornerNet corner localization model
- `ort-wasm-simd-threaded.wasm` — ONNX Runtime WebAssembly binary
- `ort-wasm-simd-threaded.mjs` — ONNX Runtime WebAssembly loader

## `postMessage` Protocol (`rectify-embed:v1`)

All messages use `{ namespace: "rectify-embed:v1", type, ... }` and enforce strict origin checks.

**Rectify to Host:**
- `rectify:ready` — `{ version: "1.0", capabilities: string[] }`
- `rectify:complete` — `{ payload: { fileName, mimeType, bytes, pageCount, format, blob, dataUrl? } }`
- `rectify:cancel`
- `rectify:error` — `{ message: string }`

**Host to Rectify:**
- `rectify:load` — `{ payload: { files: Array<File | Blob>, fileName?: string, mode?: "single" | "id-card" } }`
- `rectify:config` — `{ payload: Omit<RectifyEmbedConfig, "embed"> }`
- `rectify:reset`

## License

MIT — Copyright (c) Abdullah Al Mamun
