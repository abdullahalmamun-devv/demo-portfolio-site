export interface MlCornerPoint {
  x: number;
  y: number;
}

export interface MlCornerQuad {
  topLeft: MlCornerPoint;
  topRight: MlCornerPoint;
  bottomRight: MlCornerPoint;
  bottomLeft: MlCornerPoint;
}

export type MlWasmPaths = string | { mjs?: string; wasm?: string };

export interface MlDetectOptions {
  assetBaseUrl?: string;
  modelUrl?: string;
  wasmPaths?: MlWasmPaths;
  minScore?: number;
  modelFetchTimeoutMs?: number;
  numThreads?: number;
}

export interface MlDetectResult {
  success: boolean;
  corners: MlCornerQuad | null;
  confidence: number | null;
  score?: number | null;
}

export function detectDocumentMl(
  image: HTMLCanvasElement,
  options?: MlDetectOptions,
): Promise<MlDetectResult>;

export function initializeMl(options?: {
  assetBaseUrl?: string;
  wasmPaths?: MlWasmPaths;
  modelFetchTimeoutMs?: number;
  numThreads?: number;
}): Promise<void>;
