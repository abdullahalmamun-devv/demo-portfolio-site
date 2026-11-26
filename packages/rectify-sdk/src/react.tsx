import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
} from "react";
import {
  mountRectifyEmbed,
  openRectifyPopup,
  type RectifyEmbedConfig,
  type RectifyEmbedHandle,
  type RectifyEmbedMode,
  type RectifyExportFormat,
  type RectifyMaxKb,
  type RectifyPopupOptions,
  type RectifyReadyInfo,
  type RectifyScanResult,
  type RectifySizeMode,
  type RectifyTheme,
} from "./embed.js";

export type {
  RectifyEmbedConfig,
  RectifyEmbedHandle,
  RectifyEmbedMode,
  RectifyExportFormat,
  RectifyMaxKb,
  RectifyPopupOptions,
  RectifyReadyInfo,
  RectifyScanResult,
  RectifySizeMode,
  RectifyTheme,
};

export interface RectifyEmbedFrameProps {
  /** Base URL of the hosted or self-hosted Rectify studio (defaults to https://iamabdullah.dev/tools/rectify). */
  embedUrl?: string;
  /** Capture workflow mode ("single" or "id-card"). */
  mode?: RectifyEmbedMode;
  /** Default export format ("pdf" | "webp" | "jpeg" | "png"). */
  format?: RectifyExportFormat;
  /** Optional file-size ceiling in KB (100, 200, 300, 500, or null for best quality). */
  maxKb?: RectifyMaxKb;
  /** Page dimension preset ("document" | "a4" | "custom"). */
  sizeMode?: RectifySizeMode;
  /** Custom export width in pixels when sizeMode is "custom". */
  customWidthPx?: number;
  /** Custom export height in pixels when sizeMode is "custom". */
  customHeightPx?: number;
  /** Studio UI color theme ("dark" | "light"). */
  theme?: RectifyTheme;
  /** When true, includes a base64 `dataUrl` alongside `blob` and `file` in the scan result. */
  returnDataUrl?: boolean;
  /** Custom label for the primary confirmation button inside the embed studio. */
  primaryLabel?: string;
  /** Explicit host origin passed to the embed URL (defaults to `window.location.origin`). */
  targetOrigin?: string;
  /** Accessible title for the underlying iframe element. */
  title?: string;
  /** Optional CSS class applied to the wrapper container `<div>`. */
  className?: string;
  /** Optional inline style applied to the wrapper container `<div>`. */
  style?: CSSProperties;
  /** Optional CSS class applied directly to the mounted `<iframe>`. */
  iframeClassName?: string;
  /** Initial image files to preload once the embedded scanner signals ready. */
  initialFiles?: Array<File | Blob>;
  /** Optional ref that receives the imperative `RectifyEmbedHandle` once mounted. */
  handleRef?: MutableRefObject<RectifyEmbedHandle | null>;
  /** Fired when the embedded Rectify studio finishes initializing. */
  onReady?: (info: RectifyReadyInfo) => void;
  /** Fired when the user confirms a scanned export. */
  onComplete?: (result: RectifyScanResult) => void;
  /** Fired when the user cancels the scan flow. */
  onCancel?: () => void;
  /** Fired when the embedded studio reports an error. */
  onError?: (error: Error) => void;
}

/**
 * Declarative React 18/19 wrapper around `mountRectifyEmbed`.
 * Mounts an origin-verified Rectify scanner `<iframe>` and pushes config updates
 * without reloading the frame.
 */
export function RectifyEmbedFrame({
  embedUrl,
  mode,
  format,
  maxKb,
  sizeMode,
  customWidthPx,
  customHeightPx,
  theme,
  returnDataUrl,
  primaryLabel,
  targetOrigin,
  title,
  className,
  style,
  iframeClassName,
  initialFiles,
  handleRef,
  onReady,
  onComplete,
  onCancel,
  onError,
}: RectifyEmbedFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const embedHandleRef = useRef<RectifyEmbedHandle | null>(null);
  const didMountConfigSyncRef = useRef(false);

  const callbacksRef = useRef({ onReady, onComplete, onCancel, onError });
  callbacksRef.current = { onReady, onComplete, onCancel, onError };

  const initialConfigRef = useRef({
    mode,
    format,
    maxKb,
    sizeMode,
    customWidthPx,
    customHeightPx,
    theme,
    returnDataUrl,
    primaryLabel,
    title,
    iframeClassName,
    initialFiles,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const init = initialConfigRef.current;
    const handle = mountRectifyEmbed(container, {
      embedUrl,
      targetOrigin,
      mode: init.mode,
      format: init.format,
      maxKb: init.maxKb,
      sizeMode: init.sizeMode,
      customWidthPx: init.customWidthPx,
      customHeightPx: init.customHeightPx,
      theme: init.theme,
      returnDataUrl: init.returnDataUrl,
      primaryLabel: init.primaryLabel,
      title: init.title,
      className: init.iframeClassName,
      initialFiles: init.initialFiles,
      onReady: (info) => callbacksRef.current.onReady?.(info),
      onComplete: (result) => callbacksRef.current.onComplete?.(result),
      onCancel: () => callbacksRef.current.onCancel?.(),
      onError: (err) => callbacksRef.current.onError?.(err),
    });

    embedHandleRef.current = handle;
    if (handleRef) {
      handleRef.current = handle;
    }
    didMountConfigSyncRef.current = false;

    return () => {
      handle.destroy();
      embedHandleRef.current = null;
      if (handleRef) {
        handleRef.current = null;
      }
    };
  }, [embedUrl, targetOrigin, handleRef]);

  useEffect(() => {
    const handle = embedHandleRef.current;
    if (!handle) return;
    if (!didMountConfigSyncRef.current) {
      didMountConfigSyncRef.current = true;
      return;
    }

    const patch: Omit<RectifyEmbedConfig, "embed"> = {};
    if (mode !== undefined) patch.mode = mode;
    if (format !== undefined) patch.format = format;
    if (maxKb !== undefined) patch.maxKb = maxKb;
    if (sizeMode !== undefined) patch.sizeMode = sizeMode;
    if (customWidthPx !== undefined) patch.customWidthPx = customWidthPx;
    if (customHeightPx !== undefined) patch.customHeightPx = customHeightPx;
    if (theme !== undefined) patch.theme = theme;
    if (returnDataUrl !== undefined) patch.returnDataUrl = returnDataUrl;
    if (primaryLabel !== undefined) patch.primaryLabel = primaryLabel;

    if (Object.keys(patch).length > 0) {
      handle.updateConfig(patch);
    }
  }, [
    mode,
    format,
    maxKb,
    sizeMode,
    customWidthPx,
    customHeightPx,
    theme,
    returnDataUrl,
    primaryLabel,
  ]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        minHeight: 560,
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    />
  );
}

export interface UseRectifyEmbedReturn {
  /** Opens the centered Rectify popup scanner and resolves with the scan result (or `null` if cancelled/errored). */
  openPopup: (overrideOptions?: RectifyPopupOptions) => Promise<RectifyScanResult | null>;
  /** True while the Rectify popup window is currently open and awaiting completion. */
  isOpen: boolean;
  /** Most recently completed scan result, if any. */
  lastResult: RectifyScanResult | null;
  /** Most recent error (e.g. blocked popup or scan failure), if any. */
  error: Error | null;
  /** Clears both `lastResult` and `error`. */
  clearResult: () => void;
}

/**
 * React 18/19 hook for launching Rectify in a popup window from any button or upload field.
 */
export function useRectifyEmbed(defaultOptions?: RectifyPopupOptions): UseRectifyEmbedReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [lastResult, setLastResult] = useState<RectifyScanResult | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const defaultOptionsRef = useRef<RectifyPopupOptions | undefined>(defaultOptions);
  defaultOptionsRef.current = defaultOptions;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const openPopup = useCallback(
    async (overrideOptions?: RectifyPopupOptions): Promise<RectifyScanResult | null> => {
      const mergedOptions: RectifyPopupOptions = {
        ...defaultOptionsRef.current,
        ...overrideOptions,
      };

      if (isMountedRef.current) {
        setIsOpen(true);
        setError(null);
      }

      try {
        const result = await openRectifyPopup(mergedOptions);
        if (isMountedRef.current && result) {
          setLastResult(result);
        }
        return result;
      } catch (err) {
        const normalizedError =
          err instanceof Error ? err : new Error("Rectify popup scan failed.");
        if (isMountedRef.current) {
          setError(normalizedError);
        }
        return null;
      } finally {
        if (isMountedRef.current) {
          setIsOpen(false);
        }
      }
    },
    [],
  );

  const clearResult = useCallback(() => {
    setLastResult(null);
    setError(null);
  }, []);

  return {
    openPopup,
    isOpen,
    lastResult,
    error,
    clearResult,
  };
}
