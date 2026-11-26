export const RECTIFY_EMBED_NAMESPACE = "rectify-embed:v1" as const;

export interface RectifyEmbedConfig {
  embed: boolean;
  mode?: "single" | "id-card";
  format?: "pdf" | "webp" | "jpeg" | "png";
  maxKb?: 100 | 200 | 300 | 500 | null;
  sizeMode?: "document" | "a4" | "custom";
  customWidthPx?: number;
  customHeightPx?: number;
  theme?: "light" | "dark";
  returnDataUrl?: boolean;
  primaryLabel?: string;
  targetOrigin?: string;
}

export interface RectifyEmbedResultPayload {
  fileName: string;
  mimeType: string;
  bytes: number;
  pageCount: number;
  format: "pdf" | "webp" | "jpeg" | "png" | "zip";
  blob: Blob;
  dataUrl?: string;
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
        mode?: "single" | "id-card";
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

const VALID_MODES = new Set<NonNullable<RectifyEmbedConfig["mode"]>>(["single", "id-card"]);
const VALID_FORMATS = new Set<NonNullable<RectifyEmbedConfig["format"]>>([
  "pdf",
  "webp",
  "jpeg",
  "png",
]);
const VALID_MAX_KB = new Set<100 | 200 | 300 | 500>([100, 200, 300, 500]);
const VALID_SIZE_MODES = new Set<NonNullable<RectifyEmbedConfig["sizeMode"]>>([
  "document",
  "a4",
  "custom",
]);
const VALID_THEMES = new Set<NonNullable<RectifyEmbedConfig["theme"]>>(["light", "dark"]);

const MIN_CUSTOM_DIM_PX = 100;
const MAX_CUSTOM_DIM_PX = 4096;
const MAX_PRIMARY_LABEL_LENGTH = 64;

function parseValidatedHttpOrigin(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

function parseBooleanFlag(raw: string | null): boolean | undefined {
  if (raw === null) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "1" || normalized === "true") return true;
  if (normalized === "0" || normalized === "false") return false;
  return undefined;
}

function parseMode(raw: unknown): RectifyEmbedConfig["mode"] {
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim().toLowerCase();
  return VALID_MODES.has(normalized as NonNullable<RectifyEmbedConfig["mode"]>)
    ? (normalized as NonNullable<RectifyEmbedConfig["mode"]>)
    : undefined;
}

function parseFormat(raw: unknown): RectifyEmbedConfig["format"] {
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim().toLowerCase();
  const mapped = normalized === "jpg" ? "jpeg" : normalized;
  return VALID_FORMATS.has(mapped as NonNullable<RectifyEmbedConfig["format"]>)
    ? (mapped as NonNullable<RectifyEmbedConfig["format"]>)
    : undefined;
}

function parseMaxKb(raw: unknown): RectifyEmbedConfig["maxKb"] | undefined {
  if (raw === null) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    return VALID_MAX_KB.has(rounded as 100 | 200 | 300 | 500)
      ? (rounded as 100 | 200 | 300 | 500)
      : undefined;
  }
  if (typeof raw === "string") {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return undefined;
    if (
      normalized === "null" ||
      normalized === "none" ||
      normalized === "best" ||
      normalized === "0"
    ) {
      return null;
    }
    const numeric = Number(normalized.replace(/kb$/i, ""));
    if (Number.isFinite(numeric)) {
      const rounded = Math.round(numeric);
      if (VALID_MAX_KB.has(rounded as 100 | 200 | 300 | 500)) {
        return rounded as 100 | 200 | 300 | 500;
      }
    }
  }
  return undefined;
}

function parseSizeMode(raw: unknown): RectifyEmbedConfig["sizeMode"] {
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim().toLowerCase();
  return VALID_SIZE_MODES.has(normalized as NonNullable<RectifyEmbedConfig["sizeMode"]>)
    ? (normalized as NonNullable<RectifyEmbedConfig["sizeMode"]>)
    : undefined;
}

function parseCustomDimension(raw: unknown): number | undefined {
  const numeric =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw.trim())
        : Number.NaN;
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return Math.min(MAX_CUSTOM_DIM_PX, Math.max(MIN_CUSTOM_DIM_PX, Math.round(numeric)));
}

function parseTheme(raw: unknown): RectifyEmbedConfig["theme"] {
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim().toLowerCase();
  return VALID_THEMES.has(normalized as NonNullable<RectifyEmbedConfig["theme"]>)
    ? (normalized as NonNullable<RectifyEmbedConfig["theme"]>)
    : undefined;
}

function parsePrimaryLabel(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, MAX_PRIMARY_LABEL_LENGTH);
}

export function parseEmbedConfigFromSearch(search: string): RectifyEmbedConfig {
  const params = new URLSearchParams(search);
  const embed = parseBooleanFlag(params.get("embed")) === true;

  const config: RectifyEmbedConfig = { embed };

  const mode = parseMode(params.get("mode"));
  if (mode) config.mode = mode;

  const format = parseFormat(params.get("format"));
  if (format) config.format = format;

  const maxKb = parseMaxKb(params.get("maxKb"));
  if (maxKb !== undefined) config.maxKb = maxKb;

  const sizeMode = parseSizeMode(params.get("sizeMode"));
  if (sizeMode) config.sizeMode = sizeMode;

  const customWidthPx = parseCustomDimension(params.get("customWidthPx"));
  if (customWidthPx !== undefined) config.customWidthPx = customWidthPx;

  const customHeightPx = parseCustomDimension(params.get("customHeightPx"));
  if (customHeightPx !== undefined) config.customHeightPx = customHeightPx;

  const theme = parseTheme(params.get("theme"));
  if (theme) config.theme = theme;

  const returnDataUrl = parseBooleanFlag(params.get("returnDataUrl"));
  if (returnDataUrl !== undefined) config.returnDataUrl = returnDataUrl;

  const primaryLabel = parsePrimaryLabel(params.get("primaryLabel"));
  if (primaryLabel) config.primaryLabel = primaryLabel;

  const originParam = params.get("origin") ?? params.get("targetOrigin");
  const validatedOrigin = parseValidatedHttpOrigin(originParam);
  if (validatedOrigin) config.targetOrigin = validatedOrigin;

  return config;
}

export function sanitizeEmbedConfigPatch(raw: unknown): Omit<RectifyEmbedConfig, "embed"> {
  if (!raw || typeof raw !== "object") return {};
  const record = raw as Record<string, unknown>;
  const patch: Omit<RectifyEmbedConfig, "embed"> = {};

  const mode = parseMode(record.mode);
  if (mode) patch.mode = mode;

  const format = parseFormat(record.format);
  if (format) patch.format = format;

  if ("maxKb" in record) {
    const maxKb = parseMaxKb(record.maxKb);
    if (maxKb !== undefined) patch.maxKb = maxKb;
  }

  const sizeMode = parseSizeMode(record.sizeMode);
  if (sizeMode) patch.sizeMode = sizeMode;

  const customWidthPx = parseCustomDimension(record.customWidthPx);
  if (customWidthPx !== undefined) patch.customWidthPx = customWidthPx;

  const customHeightPx = parseCustomDimension(record.customHeightPx);
  if (customHeightPx !== undefined) patch.customHeightPx = customHeightPx;

  const theme = parseTheme(record.theme);
  if (theme) patch.theme = theme;

  if (typeof record.returnDataUrl === "boolean") {
    patch.returnDataUrl = record.returnDataUrl;
  }

  if ("primaryLabel" in record) {
    const primaryLabel = parsePrimaryLabel(record.primaryLabel);
    if (primaryLabel !== undefined) {
      patch.primaryLabel = primaryLabel;
    } else if (record.primaryLabel === "" || record.primaryLabel === null) {
      patch.primaryLabel = "";
    }
  }

  if (typeof record.targetOrigin === "string") {
    const validatedOrigin = parseValidatedHttpOrigin(record.targetOrigin);
    if (validatedOrigin) patch.targetOrigin = validatedOrigin;
  }

  return patch;
}

export function resolveEmbedTargetOrigin(explicitOrigin?: string): string {
  const fromExplicit = parseValidatedHttpOrigin(explicitOrigin);
  if (fromExplicit) return fromExplicit;

  if (typeof document !== "undefined" && document.referrer) {
    const fromReferrer = parseValidatedHttpOrigin(document.referrer);
    if (fromReferrer) return fromReferrer;
  }

  return "*";
}

export function postMessageToEmbedHost(
  message: RectifyToHostMessage,
  targetOrigin: string,
): boolean {
  if (typeof window === "undefined") return false;

  const origin = targetOrigin === "*" ? "*" : (parseValidatedHttpOrigin(targetOrigin) ?? "*");

  try {
    if (window.opener && window.opener !== window && !window.opener.closed) {
      window.opener.postMessage(message, origin);
      return true;
    }
  } catch {
    // Opener may be cross-origin or unavailable; fall through to parent check
  }

  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(message, origin);
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to encode Blob as data URL."));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("FileReader failed while reading Blob."));
    };
    reader.readAsDataURL(blob);
  });
}

export function isHostToRectifyMessage(data: unknown): data is HostToRectifyMessage {
  if (!data || typeof data !== "object") return false;
  const candidate = data as { namespace?: unknown; type?: unknown };
  if (candidate.namespace !== RECTIFY_EMBED_NAMESPACE) return false;
  return (
    candidate.type === "rectify:load" ||
    candidate.type === "rectify:config" ||
    candidate.type === "rectify:reset"
  );
}
