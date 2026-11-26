export const RECTIFY_EMBED_NAMESPACE = "rectify-embed:v1" as const;
export const DEFAULT_RECTIFY_URL = "https://iamabdullah.dev/tools/rectify";

export type RectifyEmbedMode = "single" | "id-card";
export type RectifyExportFormat = "pdf" | "webp" | "jpeg" | "png";
export type RectifyResultFormat = RectifyExportFormat | "zip";
export type RectifyMaxKb = 100 | 200 | 300 | 500 | null;
export type RectifySizeMode = "document" | "a4" | "custom";
export type RectifyTheme = "light" | "dark";

export interface RectifyEmbedConfig {
  embed: boolean;
  mode?: RectifyEmbedMode;
  format?: RectifyExportFormat;
  maxKb?: RectifyMaxKb;
  sizeMode?: RectifySizeMode;
  customWidthPx?: number;
  customHeightPx?: number;
  theme?: RectifyTheme;
  returnDataUrl?: boolean;
  primaryLabel?: string;
  targetOrigin?: string;
}

export interface RectifyEmbedResultPayload {
  fileName: string;
  mimeType: string;
  bytes: number;
  pageCount: number;
  format: RectifyResultFormat;
  blob: Blob;
  dataUrl?: string;
}

export interface RectifyScanResult extends RectifyEmbedResultPayload {
  /** Ready-to-upload browser File constructed from the returned Blob and metadata. */
  file: File;
}

export interface RectifyReadyInfo {
  version: "1.0";
  capabilities: string[];
}

export type RectifyToHostMessage =
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:ready";
      version: "1.0";
      capabilities: string[];
    }
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:complete";
      payload: RectifyEmbedResultPayload;
    }
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:cancel";
    }
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:error";
      message: string;
    };

export type HostToRectifyMessage =
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:load";
      payload: {
        files: Array<File | Blob>;
        fileName?: string;
        mode?: RectifyEmbedMode;
      };
    }
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:config";
      payload: Omit<RectifyEmbedConfig, "embed">;
    }
  | {
      namespace: typeof RECTIFY_EMBED_NAMESPACE;
      type: "rectify:reset";
    };

export interface RectifyEmbedOptions extends Omit<RectifyEmbedConfig, "embed"> {
  /** Base URL of the hosted or self-hosted Rectify studio (defaults to https://iamabdullah.dev/tools/rectify). */
  embedUrl?: string;
}

export interface RectifyEmbedMountOptions extends RectifyEmbedOptions {
  /** Accessible title for the mounted iframe. */
  title?: string;
  /** Optional CSS class name applied to the mounted iframe. */
  className?: string;
  /** Initial files to load automatically once Rectify signals ready. */
  initialFiles?: Array<File | Blob>;
  /** Fired when the embedded Rectify studio has mounted and is ready to receive commands. */
  onReady?: (info: RectifyReadyInfo) => void;
  /** Fired when the user finishes scanning and confirms export. */
  onComplete?: (result: RectifyScanResult) => void;
  /** Fired when the user cancels or closes the scan flow. */
  onCancel?: () => void;
  /** Fired when Rectify reports an export or processing error. */
  onError?: (error: Error) => void;
}

export interface RectifyEmbedHandle {
  /** The mounted iframe element. */
  iframe: HTMLIFrameElement;
  /** Programmatically load one or more image files into the embedded scanner. */
  loadFiles: (
    files: Array<File | Blob>,
    options?: { fileName?: string; mode?: RectifyEmbedMode },
  ) => void;
  /** Update embed scanner configuration at runtime without reloading the iframe. */
  updateConfig: (config: Omit<RectifyEmbedConfig, "embed">) => void;
  /** Clear all pages and reset the scanner back to its empty dropzone state. */
  reset: () => void;
  /** Remove event listeners and unmount the iframe cleanly. */
  destroy: () => void;
}

export interface RectifyPopupOptions extends RectifyEmbedOptions {
  /** Popup width in CSS pixels (default: 1120). */
  width?: number;
  /** Popup height in CSS pixels (default: 780). */
  height?: number;
  /** Optional popup window name (default: "rectify-scanner"). */
  windowName?: string;
  /** Optional initial image files to push into the popup as soon as it signals ready. */
  files?: Array<File | Blob>;
  /** Optional callback fired when the popup studio finishes loading. */
  onReady?: (info: RectifyReadyInfo) => void;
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

function toScanResult(payload: RectifyEmbedResultPayload): RectifyScanResult {
  const mimeType = payload.mimeType || payload.blob.type || "application/octet-stream";
  const fileName = payload.fileName || "rectify-scan";
  const file = new File([payload.blob], fileName, {
    type: mimeType,
    lastModified: Date.now(),
  });
  return {
    ...payload,
    fileName,
    mimeType,
    file,
  };
}

/**
 * Builds the configured Rectify embed URL with `embed=1`, validated host `origin`,
 * and all requested scanner presets serialized as query parameters.
 */
export function buildRectifyEmbedUrl(options: RectifyEmbedOptions = {}): string {
  const baseUrl = options.embedUrl?.trim() || DEFAULT_RECTIFY_URL;
  const resolvedBase =
    typeof window !== "undefined" ? new URL(baseUrl, window.location.href) : new URL(baseUrl);
  const params = resolvedBase.searchParams;

  params.set("embed", "1");

  if (options.mode) params.set("mode", options.mode);
  if (options.format) params.set("format", options.format);
  if (options.maxKb !== undefined) {
    params.set("maxKb", options.maxKb === null ? "null" : String(options.maxKb));
  }
  if (options.sizeMode) params.set("sizeMode", options.sizeMode);
  if (typeof options.customWidthPx === "number" && Number.isFinite(options.customWidthPx)) {
    params.set("customWidthPx", String(Math.round(options.customWidthPx)));
  }
  if (typeof options.customHeightPx === "number" && Number.isFinite(options.customHeightPx)) {
    params.set("customHeightPx", String(Math.round(options.customHeightPx)));
  }
  if (options.theme) params.set("theme", options.theme);
  if (typeof options.returnDataUrl === "boolean") {
    params.set("returnDataUrl", options.returnDataUrl ? "1" : "0");
  }
  if (options.primaryLabel) params.set("primaryLabel", options.primaryLabel);

  const hostOrigin =
    options.targetOrigin || (typeof window !== "undefined" ? window.location.origin : undefined);
  if (hostOrigin && hostOrigin !== "null") {
    params.set("origin", hostOrigin);
  }

  return resolvedBase.toString();
}

/**
 * Mounts an embedded Rectify scanner `<iframe>` inside `container` and wires a strict
 * origin-checked `postMessage` bridge for receiving scanned documents.
 */
export function mountRectifyEmbed(
  container: HTMLElement,
  options: RectifyEmbedMountOptions = {},
): RectifyEmbedHandle {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("mountRectifyEmbed can only be called in a browser environment.");
  }

  const embedUrl = buildRectifyEmbedUrl(options);
  const expectedOrigin = new URL(embedUrl).origin;

  const iframe = document.createElement("iframe");
  iframe.src = embedUrl;
  iframe.title = options.title ?? "Rectify Document Scanner";
  iframe.allow = "camera; clipboard-write";
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.border = "0";
  iframe.style.display = "block";
  if (options.className) {
    iframe.className = options.className;
  }

  let isReady = false;
  let isDestroyed = false;
  const pendingMessages: HostToRectifyMessage[] = [];

  if (options.initialFiles && options.initialFiles.length > 0) {
    pendingMessages.push({
      namespace: RECTIFY_EMBED_NAMESPACE,
      type: "rectify:load",
      payload: {
        files: options.initialFiles,
        mode: options.mode,
      },
    });
  }

  const sendMessage = (message: HostToRectifyMessage): void => {
    if (isDestroyed) return;
    if (!isReady || !iframe.contentWindow) {
      pendingMessages.push(message);
      return;
    }
    iframe.contentWindow.postMessage(message, expectedOrigin);
  };

  const handleMessage = (event: MessageEvent): void => {
    if (isDestroyed) return;
    if (event.origin !== expectedOrigin) return;
    if (iframe.contentWindow && event.source !== iframe.contentWindow) return;
    if (!isRectifyToHostMessage(event.data)) return;

    const message = event.data;
    switch (message.type) {
      case "rectify:ready": {
        isReady = true;
        while (pendingMessages.length > 0 && iframe.contentWindow) {
          const next = pendingMessages.shift();
          if (next) {
            iframe.contentWindow.postMessage(next, expectedOrigin);
          }
        }
        options.onReady?.({
          version: message.version,
          capabilities: message.capabilities,
        });
        break;
      }
      case "rectify:complete": {
        options.onComplete?.(toScanResult(message.payload));
        break;
      }
      case "rectify:cancel": {
        options.onCancel?.();
        break;
      }
      case "rectify:error": {
        options.onError?.(new Error(message.message || "Rectify scan failed."));
        break;
      }
    }
  };

  window.addEventListener("message", handleMessage);
  container.appendChild(iframe);

  return {
    iframe,
    loadFiles(files, loadOptions) {
      sendMessage({
        namespace: RECTIFY_EMBED_NAMESPACE,
        type: "rectify:load",
        payload: {
          files,
          fileName: loadOptions?.fileName,
          mode: loadOptions?.mode,
        },
      });
    },
    updateConfig(config) {
      sendMessage({
        namespace: RECTIFY_EMBED_NAMESPACE,
        type: "rectify:config",
        payload: config,
      });
    },
    reset() {
      sendMessage({
        namespace: RECTIFY_EMBED_NAMESPACE,
        type: "rectify:reset",
      });
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      pendingMessages.length = 0;
      window.removeEventListener("message", handleMessage);
      iframe.remove();
    },
  };
}

/**
 * Opens Rectify in a centered popup window (default 1120×780) and resolves with the
 * scanned `RectifyScanResult` (including a ready-to-upload `File` + `Blob`), or `null`
 * if the user cancels or closes the popup.
 */
export function openRectifyPopup(
  options: RectifyPopupOptions = {},
): Promise<RectifyScanResult | null> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("openRectifyPopup can only be called in a browser environment."),
    );
  }

  const embedUrl = buildRectifyEmbedUrl(options);
  const expectedOrigin = new URL(embedUrl).origin;

  const width = Math.max(480, Math.round(options.width ?? 1120));
  const height = Math.max(480, Math.round(options.height ?? 780));
  const dualScreenLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualScreenTop = window.screenTop ?? window.screenY ?? 0;
  const viewportW = window.innerWidth || document.documentElement.clientWidth || screen.width;
  const viewportH = window.innerHeight || document.documentElement.clientHeight || screen.height;
  const left = Math.max(0, Math.round(dualScreenLeft + (viewportW - width) / 2));
  const top = Math.max(0, Math.round(dualScreenTop + (viewportH - height) / 2));

  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    "resizable=yes",
    "scrollbars=yes",
    "noopener=no",
  ].join(",");

  const popup = window.open(embedUrl, options.windowName ?? "rectify-scanner", features);
  if (!popup) {
    return Promise.reject(
      new Error("Rectify popup was blocked by the browser. Allow popups for this site and retry."),
    );
  }

  try {
    popup.focus();
  } catch {
    // Ignore focus restrictions in embedded contexts
  }

  return new Promise<RectifyScanResult | null>((resolve, reject) => {
    let settled = false;

    const cleanup = (closeWindow: boolean): void => {
      window.removeEventListener("message", handleMessage);
      window.clearInterval(closePollId);
      if (closeWindow && !popup.closed) {
        try {
          popup.close();
        } catch {
          // Ignore cross-origin close restrictions
        }
      }
    };

    const handleMessage = (event: MessageEvent): void => {
      if (settled) return;
      if (event.origin !== expectedOrigin) return;
      if (event.source !== popup) return;
      if (!isRectifyToHostMessage(event.data)) return;

      const message = event.data;
      switch (message.type) {
        case "rectify:ready": {
          if (options.files && options.files.length > 0) {
            const loadMsg: HostToRectifyMessage = {
              namespace: RECTIFY_EMBED_NAMESPACE,
              type: "rectify:load",
              payload: {
                files: options.files,
                mode: options.mode,
              },
            };
            popup.postMessage(loadMsg, expectedOrigin);
          }
          options.onReady?.({
            version: message.version,
            capabilities: message.capabilities,
          });
          break;
        }
        case "rectify:complete": {
          settled = true;
          cleanup(true);
          resolve(toScanResult(message.payload));
          break;
        }
        case "rectify:cancel": {
          settled = true;
          cleanup(true);
          resolve(null);
          break;
        }
        case "rectify:error": {
          settled = true;
          cleanup(true);
          reject(new Error(message.message || "Rectify scan failed."));
          break;
        }
      }
    };

    const closePollId = window.setInterval(() => {
      if (settled) return;
      if (popup.closed) {
        settled = true;
        cleanup(false);
        resolve(null);
      }
    }, 350);

    window.addEventListener("message", handleMessage);
  });
}
