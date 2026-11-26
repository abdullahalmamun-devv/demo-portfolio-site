import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowRight, Check, Copy, Download, Layers, Loader2, Printer } from "lucide-react";
import type { ScanExportFormat } from "../../lib/document-scanner/filters";
import type { TargetFileSizePreset } from "../../lib/document-scanner/size-optimizer";
import { cn } from "../../lib/utils";

export type RectifyExportFormat = "pdf" | ScanExportFormat;
export type RectifyExportScope = "current" | "all-merged" | "all-zip";
export type RectifyExportSizeMode = "document" | "a4" | "custom";
export type RectifyCustomFitMode = "contain" | "stretch";

export interface RectifyExportSettingsProps {
  exportFormat: RectifyExportFormat;
  onExportFormatChange: (fmt: RectifyExportFormat) => void;
  exportScope: RectifyExportScope;
  onExportScopeChange: (scope: RectifyExportScope) => void;
  exportSizeMode: RectifyExportSizeMode;
  onExportSizeModeChange: (mode: RectifyExportSizeMode) => void;
  customWidthPx: number;
  customHeightPx: number;
  customFitMode: RectifyCustomFitMode;
  onCustomSizeChange: (next: {
    widthPx: number;
    heightPx: number;
    fitMode: RectifyCustomFitMode;
  }) => void;
  targetSize: TargetFileSizePreset;
  onTargetSizeChange: (size: TargetFileSizePreset) => void;
  pageCount: number;
  isIdCardWorkflow?: boolean;
  className?: string;
}

export interface RectifyExportActionsProps {
  exportSizeMode: RectifyExportSizeMode;
  estimatedBytes: number | null;
  isEstimatingSize?: boolean;
  isIdCardWorkflow?: boolean;
  onExportPrimary: () => void;
  onPrint: () => void;
  onCopyImage: () => void;
  isExporting: boolean;
  isCopying: boolean;
  justCopied?: boolean;
  isDisabled?: boolean;
  primaryActionLabel: string;
  primaryActionKind?: "download" | "next" | "stitch";
  className?: string;
}

export type RectifyExportHubProps = Omit<RectifyExportSettingsProps, "className"> &
  Omit<RectifyExportActionsProps, "className">;

const MIN_CUSTOM_PX = 100;
const MAX_CUSTOM_PX = 4096;

const EXPORT_FORMATS: Array<{ id: RectifyExportFormat; label: string }> = [
  { id: "pdf", label: "PDF" },
  { id: "webp", label: "WebP" },
  { id: "jpeg", label: "JPEG" },
  { id: "png", label: "PNG" },
];

const PDF_SCOPE_OPTIONS: Array<{ id: RectifyExportScope; label: string }> = [
  { id: "all-merged", label: "Merged PDF" },
  { id: "current", label: "This Page" },
  { id: "all-zip", label: "ZIP PDFs" },
];

const IMAGE_SCOPE_OPTIONS: Array<{ id: RectifyExportScope; label: string }> = [
  { id: "current", label: "This Page" },
  { id: "all-zip", label: "All as ZIP" },
];

const SIZE_MODE_OPTIONS: Array<{ id: RectifyExportSizeMode; label: string; title: string }> = [
  { id: "document", label: "Document", title: "Export at exact natural document size" },
  { id: "a4", label: "A4", title: "Fit onto standard A4 page" },
  { id: "custom", label: "Custom", title: "Export at custom pixel dimensions" },
];

const TARGET_SIZE_PRESETS: Array<{ id: TargetFileSizePreset; label: string }> = [
  { id: "best", label: "Best" },
  { id: "100kb", label: "< 100 KB" },
  { id: "200kb", label: "< 200 KB" },
  { id: "300kb", label: "< 300 KB" },
  { id: "500kb", label: "< 500 KB" },
];

function clampCustomPx(value: number): number {
  if (!Number.isFinite(value)) return MIN_CUSTOM_PX;
  return Math.max(MIN_CUSTOM_PX, Math.min(MAX_CUSTOM_PX, Math.round(value)));
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RectifyExportSettings({
  exportFormat,
  onExportFormatChange,
  exportScope,
  onExportScopeChange,
  exportSizeMode,
  onExportSizeModeChange,
  customWidthPx,
  customHeightPx,
  customFitMode,
  onCustomSizeChange,
  targetSize,
  onTargetSizeChange,
  pageCount,
  isIdCardWorkflow = false,
  className,
}: RectifyExportSettingsProps) {
  const [widthDraft, setWidthDraft] = useState(() => String(clampCustomPx(customWidthPx)));
  const [heightDraft, setHeightDraft] = useState(() => String(clampCustomPx(customHeightPx)));

  useEffect(() => {
    setWidthDraft(String(clampCustomPx(customWidthPx)));
  }, [customWidthPx]);

  useEffect(() => {
    setHeightDraft(String(clampCustomPx(customHeightPx)));
  }, [customHeightPx]);

  const commitDimension = (axis: "width" | "height", raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    const fallback = axis === "width" ? customWidthPx : customHeightPx;
    const clamped = Number.isNaN(parsed) ? clampCustomPx(fallback) : clampCustomPx(parsed);

    if (axis === "width") {
      setWidthDraft(String(clamped));
      if (clamped !== customWidthPx) {
        onCustomSizeChange({
          widthPx: clamped,
          heightPx: clampCustomPx(customHeightPx),
          fitMode: customFitMode,
        });
      }
    } else {
      setHeightDraft(String(clamped));
      if (clamped !== customHeightPx) {
        onCustomSizeChange({
          widthPx: clampCustomPx(customWidthPx),
          heightPx: clamped,
          fitMode: customFitMode,
        });
      }
    }
  };

  const handleDimensionInputChange = (axis: "width" | "height", raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, "").slice(0, 4);
    if (axis === "width") {
      setWidthDraft(cleaned);
    } else {
      setHeightDraft(cleaned);
    }

    const parsed = Number.parseInt(cleaned, 10);
    if (!Number.isNaN(parsed) && parsed >= MIN_CUSTOM_PX && parsed <= MAX_CUSTOM_PX) {
      if (axis === "width" && parsed !== customWidthPx) {
        onCustomSizeChange({
          widthPx: parsed,
          heightPx: clampCustomPx(customHeightPx),
          fitMode: customFitMode,
        });
      } else if (axis === "height" && parsed !== customHeightPx) {
        onCustomSizeChange({
          widthPx: clampCustomPx(customWidthPx),
          heightPx: parsed,
          fitMode: customFitMode,
        });
      }
    }
  };

  const handleDimensionKeyDown = (
    axis: "width" | "height",
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
      commitDimension(axis, event.currentTarget.value);
    }
  };

  const showScopeSelector = !isIdCardWorkflow && pageCount > 1;
  const scopeOptions = exportFormat === "pdf" ? PDF_SCOPE_OPTIONS : IMAGE_SCOPE_OPTIONS;
  const effectiveScope: RectifyExportScope =
    exportFormat !== "pdf" && exportScope === "all-merged" ? "all-zip" : exportScope;

  const showSizeSelector = !isIdCardWorkflow;

  return (
    <section
      aria-label="Export settings"
      className={cn("space-y-3 border-t border-[#e2e6ee] pt-4 dark:border-white/[0.08]", className)}
    >
      {/* Format 4-Segment Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
            Format
          </span>
          {!isIdCardWorkflow && pageCount > 1 ? (
            <span className="font-mono text-[10.5px] text-[#5c6472] tabular-nums dark:text-[#8f97a6]">
              {pageCount} pages
            </span>
          ) : null}
        </div>
        <div
          role="radiogroup"
          aria-label="Export format"
          className="grid grid-cols-4 gap-1 rounded-xl border border-black/[0.07] bg-[#eef0f4] p-1 dark:border-white/[0.07] dark:bg-[#191d25]"
        >
          {EXPORT_FORMATS.map((fmt) => {
            const isActive = exportFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => onExportFormatChange(fmt.id)}
                className={cn(
                  "h-7 cursor-pointer rounded-lg font-mono text-[11px] font-medium transition-all",
                  isActive
                    ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] dark:bg-[#262c38] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
                    : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                )}
              >
                {fmt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Page Export Scope Selector */}
      {showScopeSelector ? (
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
            Export Scope
          </span>
          <div
            role="radiogroup"
            aria-label="Export scope"
            className={cn(
              "grid gap-1 rounded-xl border border-black/[0.07] bg-[#eef0f4] p-1 dark:border-white/[0.07] dark:bg-[#191d25]",
              scopeOptions.length === 3 ? "grid-cols-3" : "grid-cols-2",
            )}
          >
            {scopeOptions.map((opt) => {
              const isActive = effectiveScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => onExportScopeChange(opt.id)}
                  className={cn(
                    "h-7 cursor-pointer truncate rounded-lg px-1.5 text-[11px] font-medium transition-all",
                    isActive
                      ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] dark:bg-[#262c38] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
                      : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Output / Page Size Selector */}
      {showSizeSelector ? (
        <div className="space-y-1.5">
          <span className="block text-[11.5px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
            Output Size
          </span>
          <div
            role="radiogroup"
            aria-label="Output size"
            className="grid grid-cols-3 gap-1 rounded-xl border border-black/[0.07] bg-[#eef0f4] p-1 dark:border-white/[0.07] dark:bg-[#191d25]"
          >
            {SIZE_MODE_OPTIONS.map((opt) => {
              const isActive = exportSizeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  title={opt.title}
                  onClick={() => onExportSizeModeChange(opt.id)}
                  className={cn(
                    "h-7 cursor-pointer rounded-lg text-[11px] font-medium transition-all",
                    isActive
                      ? "bg-white text-[#111318] shadow-[0_1px_3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] dark:bg-[#262c38] dark:text-[#f4f5f7] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
                      : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {exportSizeMode === "custom" ? (
            <div className="flex items-center gap-1.5 pt-0.5">
              <label className="flex h-7 min-w-0 flex-1 items-center gap-1 rounded-lg border border-black/[0.09] bg-[#f6f7f9] px-2 focus-within:border-[#3b82f6] dark:border-white/[0.09] dark:bg-[#191d25] dark:focus-within:border-[#3b82f6]">
                <span className="text-[10px] font-medium text-[#5c6472] select-none dark:text-[#8f97a6]">
                  W
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Custom width in pixels"
                  value={widthDraft}
                  onChange={(e) => handleDimensionInputChange("width", e.target.value)}
                  onBlur={(e) => commitDimension("width", e.target.value)}
                  onKeyDown={(e) => handleDimensionKeyDown("width", e)}
                  className="w-full min-w-0 bg-transparent font-mono text-[11px] font-medium text-[#111318] tabular-nums focus:outline-none dark:text-[#f4f5f7]"
                />
              </label>

              <span
                className="shrink-0 text-[11px] text-[#5c6472] select-none dark:text-[#8f97a6]"
                aria-hidden="true"
              >
                ×
              </span>

              <label className="flex h-7 min-w-0 flex-1 items-center gap-1 rounded-lg border border-black/[0.09] bg-[#f6f7f9] px-2 focus-within:border-[#3b82f6] dark:border-white/[0.09] dark:bg-[#191d25] dark:focus-within:border-[#3b82f6]">
                <span className="text-[10px] font-medium text-[#5c6472] select-none dark:text-[#8f97a6]">
                  H
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Custom height in pixels"
                  value={heightDraft}
                  onChange={(e) => handleDimensionInputChange("height", e.target.value)}
                  onBlur={(e) => commitDimension("height", e.target.value)}
                  onKeyDown={(e) => handleDimensionKeyDown("height", e)}
                  className="w-full min-w-0 bg-transparent font-mono text-[11px] font-medium text-[#111318] tabular-nums focus:outline-none dark:text-[#f4f5f7]"
                />
              </label>

              <span className="shrink-0 font-mono text-[10px] text-[#5c6472] select-none dark:text-[#8f97a6]">
                px
              </span>

              <div
                role="radiogroup"
                aria-label="Custom size fit mode"
                className="grid shrink-0 grid-cols-2 gap-0.5 rounded-lg border border-black/[0.07] bg-[#eef0f4] p-0.5 dark:border-white/[0.07] dark:bg-[#191d25]"
              >
                {(
                  [
                    { id: "contain", label: "Fit", title: "Contain inside dimensions" },
                    { id: "stretch", label: "Fill", title: "Stretch to exact dimensions" },
                  ] as const
                ).map((mode) => {
                  const isActive = customFitMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      title={mode.title}
                      onClick={() =>
                        onCustomSizeChange({
                          widthPx: clampCustomPx(customWidthPx),
                          heightPx: clampCustomPx(customHeightPx),
                          fitMode: mode.id,
                        })
                      }
                      className={cn(
                        "h-6 cursor-pointer rounded-md px-2 text-[10.5px] font-medium transition-all",
                        isActive
                          ? "bg-white text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:bg-[#262c38] dark:text-[#f4f5f7]"
                          : "text-[#5c6472] hover:text-[#111318] dark:text-[#8f97a6] dark:hover:text-[#f4f5f7]",
                      )}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Max File Size Limiter / PNG Lossless Note */}
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-semibold tracking-[-0.01em] text-[#111318] dark:text-[#f4f5f7]">
          Max File Size
        </span>
        {exportFormat === "png" ? (
          <p className="rounded-lg border border-black/[0.06] bg-[#f6f7f9] px-2.5 py-2 text-[11px] leading-snug text-[#5c6472] dark:border-white/[0.06] dark:bg-[#191d25] dark:text-[#8f97a6]">
            PNG is lossless — switch to PDF, JPEG, or WebP for size limits
          </p>
        ) : (
          <div role="radiogroup" aria-label="Maximum file size" className="flex flex-wrap gap-1.5">
            {TARGET_SIZE_PRESETS.map((preset) => {
              const isActive = targetSize === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => onTargetSizeChange(preset.id)}
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center justify-center rounded-md border px-2 font-mono text-[10.5px] font-medium whitespace-nowrap transition-colors tabular-nums",
                    isActive
                      ? "border-[#111318] bg-[#111318] text-white dark:border-[#f4f5f7] dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                      : "border-black/[0.08] bg-[#f6f7f9] text-[#4b5362] hover:border-black/[0.18] hover:text-[#111318] dark:border-white/[0.08] dark:bg-[#191d25] dark:text-[#98a0ae] dark:hover:border-white/[0.18] dark:hover:text-[#f4f5f7]",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function RectifyExportActions({
  exportSizeMode,
  estimatedBytes,
  isEstimatingSize = false,
  isIdCardWorkflow = false,
  onExportPrimary,
  onPrint,
  onCopyImage,
  isExporting,
  isCopying,
  justCopied = false,
  isDisabled = false,
  primaryActionLabel,
  primaryActionKind = "download",
  className,
}: RectifyExportActionsProps) {
  const formattedEstimatedSize = estimatedBytes !== null ? `~${formatBytes(estimatedBytes)}` : null;
  const showSizeBadge = primaryActionKind !== "next";
  const printLabel = exportSizeMode === "a4" || isIdCardWorkflow ? "Print A4" : "Print";
  const actionsDisabled = isExporting || isDisabled;

  return (
    <div
      className={cn(
        "shrink-0 space-y-2 border-t border-[#e2e6ee] bg-white px-3.5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-[#13161d]",
        className,
      )}
    >
      <button
        type="button"
        onClick={onExportPrimary}
        disabled={actionsDisabled}
        className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#111318] px-3.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16)] transition-colors hover:bg-[#1f242e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 dark:bg-[#f4f5f7] dark:text-[#0b0d10] dark:hover:bg-white"
      >
        {isExporting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Exporting…</span>
          </>
        ) : (
          <>
            {primaryActionKind === "download" ? <Download className="h-4 w-4 shrink-0" /> : null}
            {primaryActionKind === "stitch" ? <Layers className="h-4 w-4 shrink-0" /> : null}
            <span className="truncate">{primaryActionLabel}</span>
            {primaryActionKind === "next" ? <ArrowRight className="h-4 w-4 shrink-0" /> : null}
            {showSizeBadge ? (
              isEstimatingSize ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin opacity-75" />
              ) : formattedEstimatedSize ? (
                <span className="shrink-0 rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-white/95 tabular-nums dark:bg-black/10 dark:text-[#0b0d10]/85">
                  {formattedEstimatedSize}
                </span>
              ) : null
            ) : null}
          </>
        )}
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onPrint}
          disabled={actionsDisabled}
          className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] bg-[#fafbfc] px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-black/[0.16] hover:bg-[#f1f3f6] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.09] dark:bg-[#181c23] dark:text-[#f4f5f7] dark:hover:border-white/[0.18] dark:hover:bg-[#1e232c]"
        >
          <Printer className="h-3.5 w-3.5 text-[#5c6472] dark:text-[#8f97a6]" />
          <span>{printLabel}</span>
        </button>

        <button
          type="button"
          onClick={onCopyImage}
          disabled={isCopying || actionsDisabled}
          className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] bg-[#fafbfc] px-2.5 text-xs font-medium text-[#111318] transition-colors hover:border-black/[0.16] hover:bg-[#f1f3f6] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.09] dark:bg-[#181c23] dark:text-[#f4f5f7] dark:hover:border-white/[0.18] dark:hover:bg-[#1e232c]"
        >
          {isCopying ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : justCopied ? (
            <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#10b981]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#5c6472] dark:text-[#8f97a6]" />
          )}
          <span>{justCopied ? "Copied" : "Copy Image"}</span>
        </button>
      </div>
    </div>
  );
}

export function RectifyExportHub(props: RectifyExportHubProps) {
  return (
    <div className="shrink-0 border-t border-[#e2e6ee] bg-white dark:border-white/[0.08] dark:bg-[#13161d]">
      <div className="px-3.5 pt-3.5 pb-1">
        <RectifyExportSettings
          exportFormat={props.exportFormat}
          onExportFormatChange={props.onExportFormatChange}
          exportScope={props.exportScope}
          onExportScopeChange={props.onExportScopeChange}
          exportSizeMode={props.exportSizeMode}
          onExportSizeModeChange={props.onExportSizeModeChange}
          customWidthPx={props.customWidthPx}
          customHeightPx={props.customHeightPx}
          customFitMode={props.customFitMode}
          onCustomSizeChange={props.onCustomSizeChange}
          targetSize={props.targetSize}
          onTargetSizeChange={props.onTargetSizeChange}
          pageCount={props.pageCount}
          isIdCardWorkflow={props.isIdCardWorkflow}
          className="border-t-0 pt-0"
        />
      </div>
      <RectifyExportActions
        exportSizeMode={props.exportSizeMode}
        estimatedBytes={props.estimatedBytes}
        isEstimatingSize={props.isEstimatingSize}
        isIdCardWorkflow={props.isIdCardWorkflow}
        onExportPrimary={props.onExportPrimary}
        onPrint={props.onPrint}
        onCopyImage={props.onCopyImage}
        isExporting={props.isExporting}
        isCopying={props.isCopying}
        justCopied={props.justCopied}
        isDisabled={props.isDisabled}
        primaryActionLabel={props.primaryActionLabel}
        primaryActionKind={props.primaryActionKind}
        className="border-t-0"
      />
    </div>
  );
}
