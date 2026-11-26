export const DEFAULT_RECTIFY_ASSETS_URL = "https://iamabdullah.dev/scanic-ml/";

let activeRectifyAssetsBaseUrl = DEFAULT_RECTIFY_ASSETS_URL;

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (!trimmed) return DEFAULT_RECTIFY_ASSETS_URL;
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

/**
 * Configures the base URL where Rectify loads its ONNX Runtime WASM binaries and
 * DocCornerNet model (`doccornernet_lean.ort`, `ort-wasm-simd-threaded.mjs`,
 * `ort-wasm-simd-threaded.wasm`).
 *
 * Defaults to `"https://iamabdullah.dev/scanic-ml/"`. Pass a local path such as
 * `"/scanic-ml/"` when self-hosting the files from `@iamabdullah/rectify-sdk/assets/*`.
 */
export function configureRectifyAssets(baseUrl: string): void {
  activeRectifyAssetsBaseUrl = normalizeBaseUrl(baseUrl);
}

/** Returns the currently configured ONNX asset base URL (always trailing-slash terminated). */
export function getRectifyAssetsBaseUrl(): string {
  return activeRectifyAssetsBaseUrl;
}
