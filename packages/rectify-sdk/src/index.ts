// Embed postMessage client & popup helpers
export {
  buildRectifyEmbedUrl,
  DEFAULT_RECTIFY_URL,
  mountRectifyEmbed,
  openRectifyPopup,
  RECTIFY_EMBED_NAMESPACE,
  type HostToRectifyMessage,
  type RectifyEmbedConfig,
  type RectifyEmbedHandle,
  type RectifyEmbedMode,
  type RectifyEmbedMountOptions,
  type RectifyEmbedOptions,
  type RectifyEmbedResultPayload,
  type RectifyExportFormat,
  type RectifyMaxKb,
  type RectifyPopupOptions,
  type RectifyReadyInfo,
  type RectifyResultFormat,
  type RectifyScanResult,
  type RectifySizeMode,
  type RectifyTheme,
  type RectifyToHostMessage,
} from "./embed.js";

// Core types
export type {
  CornerQuad,
  DocumentAspectPreset,
  FilterAdjustments,
  MediaStudioConfirmPayload,
  MediaStudioMode,
  Point,
  PortraitAspectRatio,
  PortraitBackgroundPreset,
  PortraitCropState,
  ScanFilterMode,
  UploadSlotType,
} from "./core/types.js";

// Hybrid ONNX + Classical corner detection & asset configuration
export {
  configureRectifyAssets,
  DEFAULT_RECTIFY_ASSETS_URL,
  detectHybridDocumentQuad,
  fuseNeuralAndClassicalQuad,
  getRectifyAssetsBaseUrl,
  preloadHybridMlModel,
  repairNeuralOutlierCorner,
  type HybridDetectionMethod,
  type HybridDetectionResult,
  type HybridSubPath,
  type NeuralCornerCandidate,
} from "./core/hybrid-detector.js";

// Perspective warp, geometry & image loading
export {
  computeQuadAreaRatio,
  computeQuadRectangularity,
  DEFAULT_INSET_QUAD,
  detectCornersWithScanic,
  detectForegroundSheetQuad,
  detectLocalBestQuad,
  estimateDocumentAspectRatio,
  evaluateQuadQuality,
  FULL_FRAME_QUAD,
  inspectQuadGeometry,
  isFullFrameQuad,
  loadNormalizedImageCanvases,
  orderQuadClockwise,
  resolveDocumentOutputDimensions,
  rotateCanvas90,
  snapQuadEdgesToGradient,
  solveHomography,
  warpDocumentCanvas,
  warpImageDataPure,
  type CornerDetectionResult,
  type LoadedImageCanvases,
} from "./core/perspective.js";

// Magic Color, Grayscale Pro & Bradley B&W filters + canvas encoding
export {
  applyScanFilterToCanvas,
  canvasToExportFile,
  canvasToOptimizedFile,
  processScanFilterPixels,
  type ScanExportFormat,
} from "./core/filters.js";

// Target-KB compression & dimension presets (document / A4 / custom)
export {
  applyExportDimensionsToCanvas,
  optimizeCanvasesToPdf,
  optimizeCanvasToTargetSize,
  TARGET_SIZE_BYTES,
  type CustomFitMode,
  type ExportDimensionsConfig,
  type ExportSizeMode,
  type OptimizedExportResult,
  type TargetFileSizePreset,
} from "./core/size-optimizer.js";

// Zero-dependency PDF 1.4 writer & browser print helpers
export {
  buildPdfFromCanvases,
  printCanvases,
  printCanvasesA4,
  type PdfExportOptions,
  type PdfPageInput,
  type PdfPageSizeMode,
} from "./core/pdf-export.js";

// Zero-dependency ZIP 2.0 archive writer
export { buildZipBlob, type ZipFileEntry } from "./core/zip-export.js";

// Destructive privacy redaction & transparent ink signature compositing
export {
  compositeAnnotationsOnCanvas,
  EMPTY_PAGE_ANNOTATIONS,
  extractCleanSignatureDataUrl,
  type PageAnnotations,
  type RedactionBox,
  type RedactionStyle,
  type SignatureOverlay,
} from "./core/annotations.js";

// Two-sided ID card A4 sheet stitching
export {
  computeTwoSidedSheetLayout,
  stitchTwoSidedCardToFile,
  type RectBox,
  type TwoSidedSheetLayout,
} from "./core/card-stitch.js";
