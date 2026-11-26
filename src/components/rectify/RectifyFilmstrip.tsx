import { useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "../../lib/utils";

export interface FilmstripPageItem {
  id: string;
  thumbnailUrl: string;
  label?: string;
  isProcessing?: boolean;
  hasAnnotations?: boolean;
}

export interface RectifyFilmstripProps {
  pages: FilmstripPageItem[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPages: () => void;
  onMovePage: (id: string, direction: "up" | "down") => void;
  onDeletePage: (id: string) => void;
}

function formatPageNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function RectifyFilmstrip({
  pages,
  activePageId,
  onSelectPage,
  onAddPages,
  onMovePage,
  onDeletePage,
}: RectifyFilmstripProps) {
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const canReorderOrDelete = pages.length > 1;

  // Keep the active page smoothly scrolled into view when switching or adding pages
  useEffect(() => {
    const node = itemRefs.current.get(activePageId);
    if (!node) return;
    node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [activePageId, pages.length]);

  return (
    <aside
      aria-label="Document pages"
      className="flex h-[62px] w-full max-w-full shrink-0 flex-row items-center overflow-x-auto overflow-y-hidden overscroll-contain border-b border-[#e2e6ee] bg-[#f7f8fa] px-2.5 no-scrollbar lg:h-full lg:min-h-0 lg:w-[116px] lg:flex-col lg:items-stretch lg:overflow-x-hidden lg:overflow-y-auto lg:border-r lg:border-b-0 lg:px-2.5 lg:py-3 dark:border-white/[0.08] dark:bg-[#111318]"
    >
      {/* Desktop Header */}
      <div className="mb-2.5 hidden items-center justify-between px-0.5 lg:flex">
        <span className="text-[11px] font-semibold tracking-[-0.01em] text-[#4b5362] dark:text-[#9098a6]">
          Pages
        </span>
        <span className="font-mono text-[10.5px] font-medium text-[#6b7280] tabular-nums dark:text-[#7f8796]">
          {String(pages.length).padStart(2, "0")}
        </span>
      </div>

      {/* Pages Track */}
      <div className="flex flex-row items-center gap-2 lg:flex-col lg:items-stretch lg:gap-2.5">
        {pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const pageNum = formatPageNumber(index);
          const canMoveUp = index > 0;
          const canMoveDown = index < pages.length - 1;

          return (
            <div
              key={page.id}
              ref={(el) => {
                if (el) {
                  itemRefs.current.set(page.id, el);
                } else {
                  itemRefs.current.delete(page.id);
                }
              }}
              className="group relative flex shrink-0 items-center gap-1.5 lg:flex-col lg:gap-0"
            >
              {/* Thumbnail Surface Wrapper */}
              <div className="relative w-[36px] shrink-0 lg:w-full">
                <button
                  type="button"
                  onClick={() => onSelectPage(page.id)}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={
                    page.label ? `Select page ${pageNum}: ${page.label}` : `Select page ${pageNum}`
                  }
                  title={page.label || `Page ${pageNum}`}
                  className={cn(
                    "relative flex h-[46px] w-[36px] cursor-pointer items-center justify-center overflow-hidden rounded-md bg-[#eaedf2] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] lg:aspect-[3/4] lg:h-auto lg:w-full lg:rounded-lg dark:bg-[#0e1015]",
                    isActive
                      ? "ring-2 ring-[#111318] shadow-[0_3px_10px_rgba(15,23,42,0.14)] dark:ring-[#f4f5f7] dark:shadow-[0_4px_14px_rgba(0,0,0,0.48)]"
                      : "ring-1 ring-black/[0.09] hover:ring-black/[0.22] dark:ring-white/[0.10] dark:hover:ring-white/[0.24]",
                  )}
                >
                  {page.thumbnailUrl ? (
                    <img
                      src={page.thumbnailUrl}
                      alt={page.label ? `${page.label} thumbnail` : `Page ${pageNum} thumbnail`}
                      draggable={false}
                      className="h-full w-full object-contain p-0.5 select-none lg:p-1"
                    />
                  ) : (
                    <FileText
                      className="h-4 w-4 text-[#9ca3af] lg:h-5 lg:w-5 dark:text-[#4b5563]"
                      aria-hidden="true"
                    />
                  )}

                  {/* Processing Overlay */}
                  {page.isProcessing ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-white/65 backdrop-blur-[1px] dark:bg-[#0e1015]/65">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#111318] lg:h-4 lg:w-4 dark:text-[#f4f5f7]" />
                    </span>
                  ) : null}

                  {/* Zero-padded Mono Page Number Badge */}
                  <span
                    className={cn(
                      "pointer-events-none absolute bottom-0.5 left-0.5 rounded px-1 py-0.5 font-mono text-[8.5px] leading-none font-medium tabular-nums lg:bottom-1 lg:left-1 lg:text-[9.5px]",
                      isActive
                        ? "bg-[#111318] text-white dark:bg-[#f4f5f7] dark:text-[#0b0d10]"
                        : "bg-white/92 text-[#111318] ring-1 ring-black/[0.08] dark:bg-[#161920]/92 dark:text-[#f4f5f7] dark:ring-white/[0.10]",
                    )}
                  >
                    {pageNum}
                  </span>

                  {/* Subtle Emerald Annotation Indicator */}
                  {page.hasAnnotations ? (
                    <span
                      title="Has annotations"
                      aria-label="Has annotations"
                      className="pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full bg-[#10b981] ring-[1.5px] ring-white lg:right-1.5 lg:bottom-1.5 lg:h-2 lg:w-2 dark:ring-[#111318]"
                    />
                  ) : null}
                </button>

                {/* Desktop Hover / Focus Reorder & Delete Controls */}
                {canReorderOrDelete ? (
                  <div className="pointer-events-none absolute inset-x-1 top-1 hidden items-center justify-between opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 lg:flex">
                    <div className="pointer-events-auto flex items-center gap-0.5 rounded-md border border-black/[0.08] bg-white/94 p-0.5 shadow-sm backdrop-blur-sm dark:border-white/[0.10] dark:bg-[#161920]/94">
                      <button
                        type="button"
                        onClick={() => onMovePage(page.id, "up")}
                        disabled={!canMoveUp}
                        title="Move page up"
                        aria-label={`Move page ${pageNum} up`}
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#4b5362] transition-colors hover:bg-black/[0.07] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#9ba3b2] dark:hover:bg-white/[0.10] dark:hover:text-white"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMovePage(page.id, "down")}
                        disabled={!canMoveDown}
                        title="Move page down"
                        aria-label={`Move page ${pageNum} down`}
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[#4b5362] transition-colors hover:bg-black/[0.07] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#9ba3b2] dark:hover:bg-white/[0.10] dark:hover:text-white"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeletePage(page.id)}
                      title="Delete page"
                      aria-label={`Delete page ${pageNum}`}
                      className="pointer-events-auto inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-black/[0.08] bg-white/94 text-[#4b5362] shadow-sm backdrop-blur-sm transition-colors hover:border-[#dc2626]/30 hover:bg-[#fef2f2] hover:text-[#dc2626] dark:border-white/[0.10] dark:bg-[#161920]/94 dark:text-[#9ba3b2] dark:hover:border-[#f87171]/35 dark:hover:bg-[#dc2626]/15 dark:hover:text-[#f87171]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Optional Subtle Label (Desktop) */}
              {page.label ? (
                <span className="mt-1 hidden w-full truncate text-center text-[10px] leading-tight text-[#5c6472] lg:block dark:text-[#8f97a6]">
                  {page.label}
                </span>
              ) : null}

              {/* Mobile Inline Touch Controls for Active Page */}
              {isActive && canReorderOrDelete ? (
                <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-black/[0.08] bg-white p-0.5 shadow-xs lg:hidden dark:border-white/[0.09] dark:bg-[#171a21]">
                  <button
                    type="button"
                    onClick={() => onMovePage(page.id, "up")}
                    disabled={!canMoveUp}
                    aria-label={`Move page ${pageNum} left`}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMovePage(page.id, "down")}
                    disabled={!canMoveDown}
                    aria-label={`Move page ${pageNum} right`}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#4b5362] transition-colors hover:bg-black/[0.06] hover:text-[#111318] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#9ba3b2] dark:hover:bg-white/[0.09] dark:hover:text-white"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePage(page.id)}
                    aria-label={`Delete page ${pageNum}`}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#4b5362] transition-colors hover:bg-[#fef2f2] hover:text-[#dc2626] dark:text-[#9ba3b2] dark:hover:bg-[#dc2626]/15 dark:hover:text-[#f87171]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}

        {/* Add Page Dashed Card */}
        <button
          type="button"
          onClick={onAddPages}
          aria-label="Add page"
          className="flex h-[46px] min-w-[60px] shrink-0 cursor-pointer flex-row items-center justify-center gap-1 rounded-md border border-dashed border-[#c4cbd6] bg-transparent px-2 text-[#4b5362] transition-colors hover:border-[#8c95a6] hover:bg-black/[0.03] hover:text-[#111318] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6] active:scale-[0.98] lg:aspect-[3/4] lg:h-auto lg:w-full lg:min-w-0 lg:flex-col lg:rounded-lg dark:border-white/[0.16] dark:text-[#9098a6] dark:hover:border-white/[0.32] dark:hover:bg-white/[0.04] dark:hover:text-[#f4f5f7]"
        >
          <Plus className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
          <span className="text-[10.5px] leading-tight font-medium lg:hidden">Add</span>
          <span className="hidden text-[10.5px] leading-tight font-medium lg:inline">Add Page</span>
        </button>
      </div>
    </aside>
  );
}
