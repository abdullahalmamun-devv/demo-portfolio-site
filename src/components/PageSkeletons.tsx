import { PixelCorners } from "./PixelMonogram";

export function SkeletonBar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-md border border-[var(--border)]/60 ${className}`}
    />
  );
}

export function SectionHeaderSkeleton({ hasEyebrow = false }: { hasEyebrow?: boolean }) {
  return (
    <div className="max-w-3xl">
      {hasEyebrow ? (
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 bg-[var(--border-strong)]" aria-hidden="true" />
          <SkeletonBar className="h-3.5 w-40" />
        </div>
      ) : null}
      <SkeletonBar className={`${hasEyebrow ? "mt-2" : ""} h-8 sm:h-10 w-3/4 sm:w-2/3`} />
      <div className="mt-2.5 space-y-2">
        <SkeletonBar className="h-4 w-full max-w-2xl" />
        <SkeletonBar className="h-4 w-5/6 max-w-xl" />
      </div>
    </div>
  );
}

function CodePanelSkeleton({ lines = 5, className = "" }: { lines?: number; className?: string }) {
  const widths = ["w-3/4", "w-5/6", "w-2/3", "w-11/12", "w-1/2", "w-4/5", "w-3/5"];
  return (
    <div
      className={`overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)] ${className}`}
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--code-header)] px-4 py-2.5">
        <SkeletonBar className="h-3 w-36" />
        <SkeletonBar className="h-5 w-14 rounded" />
      </div>
      <div className="space-y-2.5 p-4">
        {Array.from({ length: lines }).map((_, idx) => (
          <SkeletonBar key={idx} className={`h-3 ${widths[idx % widths.length]}`} />
        ))}
      </div>
    </div>
  );
}

export function VenturesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      <SectionHeaderSkeleton />

      <div className="mt-8 sm:mt-12 space-y-8 sm:space-y-12">
        {[0, 1, 2].map((cardIdx) => (
          <div key={cardIdx} className="paper-card relative rounded-2xl p-5 sm:p-8 lg:p-9">
            <PixelCorners inset="10px" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border)]">
              <div className="space-y-2">
                <SkeletonBar className="h-7 sm:h-8 w-44 sm:w-56" />
                <div className="flex flex-wrap items-center gap-2">
                  <SkeletonBar className="h-3.5 w-32" />
                  <SkeletonBar className="h-3.5 w-48" />
                </div>
              </div>
              <SkeletonBar className="h-8 w-36 rounded-lg self-start sm:self-auto" />
            </div>

            <div className="mt-6 grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-4">
                <SkeletonBar className="h-3.5 w-40" />
                <div className="space-y-2">
                  <SkeletonBar className="h-3.5 w-full" />
                  <SkeletonBar className="h-3.5 w-11/12" />
                  <SkeletonBar className="h-3.5 w-4/5" />
                </div>
                <div className="space-y-2">
                  <SkeletonBar className="h-3.5 w-full" />
                  <SkeletonBar className="h-3.5 w-10/12" />
                  <SkeletonBar className="h-3.5 w-3/4" />
                </div>
                <div className="pt-2">
                  <SkeletonBar className="h-3.5 w-52" />
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-5 flex flex-col justify-between">
                <div>
                  <div className="pb-3 border-b border-[var(--border)]">
                    <SkeletonBar className="h-3.5 w-36" />
                  </div>
                  <div className="mt-4 space-y-3">
                    {[0, 1, 2, 3].map((specIdx) => (
                      <div key={specIdx} className="space-y-1">
                        <SkeletonBar className="h-3 w-24" />
                        <SkeletonBar className="h-3.5 w-4/5" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-5 pt-3.5 border-t border-[var(--border)]">
                  <SkeletonBar className="h-3 w-36" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CaseStudiesSkeleton() {
  const pillWidths = ["w-24", "w-36", "w-44", "w-40", "w-36", "w-32"];

  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      <SectionHeaderSkeleton />

      <div className="mt-8 sm:mt-10 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {pillWidths.map((widthClass, idx) => (
          <SkeletonBar key={idx} className={`h-8 shrink-0 rounded-lg ${widthClass}`} />
        ))}
      </div>

      <div className="mt-8 sm:mt-12 space-y-8 sm:space-y-12">
        {[0, 1].map((cardIdx) => (
          <div key={cardIdx} className="paper-card relative rounded-2xl p-5 sm:p-8 lg:p-9">
            <PixelCorners inset="10px" />
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-[var(--border)]">
              <div className="space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SkeletonBar className="h-3.5 w-44" />
                  <SkeletonBar className="h-3.5 w-36" />
                </div>
                <SkeletonBar className="h-7 sm:h-8 w-11/12 max-w-2xl" />
                <SkeletonBar className="h-4 w-5/6 max-w-xl" />
              </div>
            </div>

            <div className="mt-6 sm:mt-8 grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-6">
                <div className="space-y-2">
                  <SkeletonBar className="h-3.5 w-44" />
                  <SkeletonBar className="h-3.5 w-full" />
                  <SkeletonBar className="h-3.5 w-11/12" />
                  <SkeletonBar className="h-3.5 w-4/5" />
                </div>

                <div className="space-y-2">
                  <SkeletonBar className="h-3.5 w-56" />
                  <SkeletonBar className="h-3.5 w-full" />
                  <SkeletonBar className="h-3.5 w-full" />
                  <SkeletonBar className="h-3.5 w-10/12" />
                  <SkeletonBar className="h-3.5 w-3/4" />
                </div>

                <div>
                  <SkeletonBar className="h-3.5 w-32" />
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {["w-24", "w-20", "w-28", "w-20", "w-24"].map((w, chipIdx) => (
                      <SkeletonBar key={chipIdx} className={`h-6 rounded-md ${w}`} />
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <SkeletonBar className="h-3.5 w-64" />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-5">
                  <div className="pb-3 border-b border-[var(--border)]">
                    <SkeletonBar className="h-3.5 w-44" />
                  </div>
                  <div className="mt-3.5 grid grid-cols-2 gap-3">
                    {[0, 1, 2, 3].map((metricIdx) => (
                      <div
                        key={metricIdx}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-1.5"
                      >
                        <SkeletonBar className="h-3 w-20" />
                        <SkeletonBar className="h-5 w-16" />
                        <SkeletonBar className="h-2.5 w-24" />
                      </div>
                    ))}
                  </div>
                </div>

                <CodePanelSkeleton lines={6} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkillsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      <SectionHeaderSkeleton hasEyebrow />

      <div className="mt-8 sm:mt-12 grid gap-6 sm:gap-8 lg:grid-cols-2">
        {[0, 1, 2, 3, 4, 5].map((cardIdx) => (
          <div
            key={cardIdx}
            className="paper-card relative rounded-2xl p-6 sm:p-7 flex flex-col justify-between h-full"
          >
            <div>
              <div className="space-y-2">
                <SkeletonBar className="h-5 w-52" />
                <SkeletonBar className="h-3.5 w-5/6" />
              </div>

              <div className="mt-5 divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {[0, 1, 2, 3, 4].map((rowIdx) => (
                  <div
                    key={rowIdx}
                    className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
                  >
                    <SkeletonBar className="h-3.5 w-36 shrink-0" />
                    <SkeletonBar className="h-3.5 w-48 sm:w-52" />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-3.5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <SkeletonBar className="h-3 w-36" />
              <SkeletonBar className="h-3 w-36" />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 sm:mt-16 paper-card relative rounded-2xl p-6 sm:p-8">
        <PixelCorners inset="10px" />
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />
          <SkeletonBar className="h-3.5 w-44" />
        </div>
        <SkeletonBar className="mt-2 h-7 w-72 sm:w-96 max-w-full" />
        <SkeletonBar className="mt-2 h-4 w-5/6 max-w-lg" />

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((sopIdx) => (
            <div
              key={sopIdx}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-2"
            >
              <SkeletonBar className="h-3 w-8" />
              <SkeletonBar className="h-4 w-36" />
              <SkeletonBar className="h-3 w-full" />
              <SkeletonBar className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ToolsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-16"
    >
      <SectionHeaderSkeleton hasEyebrow />

      <div className="mt-8 grid gap-6 sm:mt-12 lg:grid-cols-2">
        {/* Featured Studio Card 1: Rectify (Full Width) */}
        {[0, 1].map((studioIdx) => (
          <div
            key={studioIdx}
            className="paper-card relative flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-2"
          >
            <PixelCorners inset="10px" />
            <div>
              <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <SkeletonBar className="h-3.5 w-44" />
                  <SkeletonBar className="h-7 w-72 sm:w-96 max-w-full" />
                </div>
                <SkeletonBar className="h-6 w-36 rounded-md shrink-0 self-start" />
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <div className="space-y-2">
                    <SkeletonBar className="h-3.5 w-full" />
                    <SkeletonBar className="h-3.5 w-11/12" />
                    <SkeletonBar className="h-3.5 w-4/5" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {["w-24", "w-32", "w-32", "w-28", "w-24"].map((w, idx) => (
                      <SkeletonBar key={idx} className={`h-6 rounded-md ${w}`} />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 lg:col-span-5">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="space-y-1.5">
                      <SkeletonBar className="h-3 w-20" />
                      <SkeletonBar className="h-3.5 w-28" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <SkeletonBar className="h-9 w-44 rounded-lg" />
              <SkeletonBar className="h-3.5 w-60 max-w-full" />
            </div>
          </div>
        ))}

        {/* Featured Card 1: TempMail */}
        <div className="paper-card relative flex h-full flex-col justify-between rounded-2xl p-6 sm:p-7">
          <PixelCorners inset="10px" />
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
              <div className="space-y-2">
                <SkeletonBar className="h-3.5 w-32" />
                <SkeletonBar className="h-6 w-28" />
              </div>
              <SkeletonBar className="h-6 w-16 rounded-md shrink-0" />
            </div>

            <div className="mt-4 space-y-2">
              <SkeletonBar className="h-3.5 w-full" />
              <SkeletonBar className="h-3.5 w-11/12" />
              <SkeletonBar className="h-3.5 w-4/5" />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="space-y-1.5">
                  <SkeletonBar className="h-3 w-20" />
                  <SkeletonBar className="h-3.5 w-28" />
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {["w-24", "w-16", "w-20", "w-16"].map((w, idx) => (
                <SkeletonBar key={idx} className={`h-6 rounded-md ${w}`} />
              ))}
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <SkeletonBar className="h-9 w-40 rounded-lg" />
              <SkeletonBar className="h-9 w-28 rounded-lg" />
            </div>
            <SkeletonBar className="h-3.5 w-64" />
          </div>
        </div>

        {/* Featured Card 2: EnvLink CLI with embedded code block */}
        <div className="paper-card relative flex h-full flex-col justify-between rounded-2xl p-6 sm:p-7">
          <PixelCorners inset="10px" />
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
              <div className="space-y-2">
                <SkeletonBar className="h-3.5 w-24" />
                <SkeletonBar className="h-6 w-32" />
              </div>
              <SkeletonBar className="h-6 w-24 rounded-md shrink-0" />
            </div>

            <div className="mt-4 space-y-2">
              <SkeletonBar className="h-3.5 w-full" />
              <SkeletonBar className="h-3.5 w-11/12" />
              <SkeletonBar className="h-3.5 w-3/4" />
            </div>

            <div className="mt-4">
              <CodePanelSkeleton lines={4} />
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <SkeletonBar className="h-9 w-32 rounded-lg" />
              <SkeletonBar className="h-9 w-28 rounded-lg" />
            </div>
            <SkeletonBar className="h-3.5 w-60" />
          </div>
        </div>
      </div>

      {/* Ecosystem Utilities */}
      <div className="mt-8 sm:mt-10">
        <div className="mb-3 flex items-center justify-between">
          <SkeletonBar className="h-3.5 w-48" />
          <SkeletonBar className="h-3.5 w-20" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="paper-card flex items-start justify-between gap-4 rounded-xl p-5"
            >
              <div className="flex-1 space-y-2">
                <SkeletonBar className="h-3 w-36" />
                <SkeletonBar className="h-5 w-32" />
                <SkeletonBar className="h-3.5 w-full" />
                <SkeletonBar className="h-3.5 w-5/6" />
              </div>
              <SkeletonBar className="mt-1 h-4 w-4 shrink-0" />
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Meta CAPI Normalizer */}
      <div className="mt-10 sm:mt-14 paper-card relative rounded-2xl p-5 sm:p-8">
        <PixelCorners inset="10px" />
        <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 flex-1">
            <SkeletonBar className="h-3.5 w-36" />
            <SkeletonBar className="h-7 w-3/4 max-w-lg" />
            <SkeletonBar className="h-4 w-full max-w-2xl" />
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start">
            <SkeletonBar className="h-8 w-20 rounded-lg" />
            <SkeletonBar className="h-8 w-16 rounded-lg" />
          </div>
        </div>

        <SkeletonBar className="mt-4 h-9 w-full rounded-lg" />

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {[0, 1, 2].map((fieldIdx) => (
              <div key={fieldIdx} className="space-y-1.5">
                <SkeletonBar className="h-3.5 w-44" />
                <SkeletonBar className="h-10 w-full rounded-lg" />
                <SkeletonBar className="h-3 w-48" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-7">
            <CodePanelSkeleton lines={7} className="h-full" />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <SkeletonBar className="h-3.5 w-72 max-w-full" />
          <SkeletonBar className="h-3.5 w-56" />
        </div>
      </div>
    </div>
  );
}

export function RectifySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Rectify Studio"
      className="flex min-h-[100dvh] w-full flex-col bg-[var(--background)]"
    >
      {/* Studio Top Header Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 sm:gap-3 sm:px-4">
        {/* Left: Back link + Divider + Logo */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <SkeletonBar className="h-8 w-8 shrink-0 rounded-lg sm:w-16" />
          <span className="h-4 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-2">
            <SkeletonBar className="h-6 w-6 shrink-0 rounded-md" />
            <SkeletonBar className="h-4 w-14 sm:w-16" />
          </div>
        </div>

        {/* Right: Theme toggle button */}
        <div className="flex shrink-0 items-center justify-end">
          <SkeletonBar className="h-8 w-8 shrink-0 rounded-lg" />
        </div>
      </header>

      {/* Centered Empty-State Workspace Column */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        {/* Centered Page Heading + 1-line Subtitle */}
        <div className="flex w-full max-w-xl flex-col items-center text-center">
          <SkeletonBar className="h-8 w-64 max-w-full sm:h-9 sm:w-80" />
          <SkeletonBar className="mt-2.5 h-4 w-72 max-w-full sm:w-[28rem]" />
        </div>

        {/* Centered 2-Tab Mode Switcher Pill (Document | Two-Sided ID Card) */}
        <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] p-1">
          <SkeletonBar className="h-8 w-24 rounded-full sm:w-28" />
          <SkeletonBar className="h-8 w-32 rounded-full sm:w-40" />
        </div>

        {/* Single Unified Dashed Dropzone Card */}
        <div className="mt-5 flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-11 text-center sm:min-h-[290px] sm:px-10 sm:py-14">
          <SkeletonBar className="h-12 w-12 rounded-xl" />
          <SkeletonBar className="mt-4 h-4 w-60 max-w-full sm:w-80" />
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <SkeletonBar className="h-10 w-36 rounded-lg" />
            <SkeletonBar className="h-10 w-32 rounded-lg" />
          </div>
          <SkeletonBar className="mt-5 h-3.5 w-56 max-w-full sm:w-72" />
        </div>

        {/* Quiet "Try sample" Link Placeholder */}
        <SkeletonBar className="mt-5 h-3.5 w-40" />
      </main>
    </div>
  );
}

export function RasterSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Raster Studio"
      className="flex min-h-[100dvh] w-full flex-col bg-[var(--background)]"
    >
      {/* Studio Top Header Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 sm:gap-3 sm:px-4">
        {/* Left: Back link + Divider + Logo */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <SkeletonBar className="h-8 w-8 shrink-0 rounded-lg sm:w-16" />
          <span className="h-4 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-2">
            <SkeletonBar className="h-6 w-6 shrink-0 rounded-md" />
            <SkeletonBar className="h-4 w-14 sm:w-16" />
          </div>
        </div>

        {/* Right: Theme toggle button */}
        <div className="flex shrink-0 items-center justify-end">
          <SkeletonBar className="h-8 w-8 shrink-0 rounded-lg" />
        </div>
      </header>

      {/* Centered Empty-State Workspace Column */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        {/* Centered Page Heading + Subtitle */}
        <div className="flex w-full max-w-xl flex-col items-center text-center">
          <SkeletonBar className="h-8 w-64 max-w-full sm:h-9 sm:w-80" />
          <SkeletonBar className="mt-2.5 h-4 w-72 max-w-full sm:w-[28rem]" />
        </div>

        {/* Unified Dashed PDF Dropzone Card */}
        <div className="mt-7 flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-11 text-center sm:min-h-[290px] sm:px-10 sm:py-14">
          <SkeletonBar className="h-12 w-12 rounded-xl" />
          <SkeletonBar className="mt-4 h-4 w-60 max-w-full sm:w-80" />
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <SkeletonBar className="h-10 w-40 rounded-lg" />
          </div>
          <SkeletonBar className="mt-5 h-3.5 w-64 max-w-full sm:w-80" />
        </div>

        {/* Quiet Sample PDF Link Placeholder */}
        <SkeletonBar className="mt-5 h-3.5 w-44" />
      </main>
    </div>
  );
}

export function BlogsIndexSkeleton() {
  const categoryWidths = ["w-28", "w-48", "w-40", "w-44", "w-40"];

  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      <SectionHeaderSkeleton />

      {/* Featured Field Note Hero */}
      <div className="mt-8 sm:mt-12 paper-card relative rounded-2xl p-6 sm:p-8 lg:p-9">
        <PixelCorners inset="10px" />
        <div className="flex flex-wrap items-center gap-2">
          <SkeletonBar className="h-3.5 w-36" />
          <SkeletonBar className="h-3.5 w-28" />
          <SkeletonBar className="h-3.5 w-24" />
        </div>

        <SkeletonBar className="mt-3 h-7 sm:h-8 w-11/12 max-w-2xl" />
        <SkeletonBar className="mt-2.5 h-4 w-5/6 max-w-3xl" />

        <div className="mt-2.5 space-y-2 max-w-4xl">
          <SkeletonBar className="h-3.5 w-full" />
          <SkeletonBar className="h-3.5 w-4/5" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {["w-16", "w-20", "w-16", "w-24"].map((w, idx) => (
            <SkeletonBar key={idx} className={`h-5 rounded ${w}`} />
          ))}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-[var(--border)]">
          <SkeletonBar className="h-3.5 w-52" />
          <SkeletonBar className="h-9 w-44 rounded-lg self-start sm:self-auto" />
        </div>
      </div>

      {/* Search & Category Controls */}
      <div className="mt-10 sm:mt-12 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <SkeletonBar className="h-9 w-full max-w-md rounded-xl" />
          <SkeletonBar className="h-3.5 w-36" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pt-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
          {categoryWidths.map((w, idx) => (
            <SkeletonBar key={idx} className={`h-8 shrink-0 rounded-lg ${w}`} />
          ))}
        </div>
      </div>

      {/* Article Grid */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {[0, 1, 2, 3].map((cardIdx) => (
          <div
            key={cardIdx}
            className="paper-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between h-full"
          >
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <SkeletonBar className="h-3.5 w-28" />
                <SkeletonBar className="h-3.5 w-32" />
              </div>

              <div className="mt-4 space-y-2">
                <SkeletonBar className="h-5 w-full" />
                <SkeletonBar className="h-5 w-4/5" />
              </div>

              <div className="mt-3 space-y-2">
                <SkeletonBar className="h-3.5 w-full" />
                <SkeletonBar className="h-3.5 w-11/12" />
                <SkeletonBar className="h-3.5 w-3/4" />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border)]">
              <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
                <SkeletonBar className="h-5 w-16 rounded" />
                <SkeletonBar className="h-5 w-20 rounded" />
                <SkeletonBar className="h-5 w-16 rounded" />
              </div>
              <div className="flex items-center justify-between">
                <SkeletonBar className="h-3.5 w-28" />
                <SkeletonBar className="h-3.5 w-28" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Newsletter Box */}
      <div className="mt-12 sm:mt-16 paper-card relative rounded-2xl p-6 sm:p-8">
        <PixelCorners inset="10px" />
        <div className="grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-7 space-y-2.5">
            <SkeletonBar className="h-3.5 w-36" />
            <SkeletonBar className="h-7 w-4/5" />
            <SkeletonBar className="h-3.5 w-full max-w-xl" />
            <SkeletonBar className="h-3.5 w-5/6 max-w-lg" />
          </div>
          <div className="md:col-span-5 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <SkeletonBar className="h-10 flex-1 rounded-xl" />
              <SkeletonBar className="h-10 w-full sm:w-28 rounded-xl shrink-0" />
            </div>
            <SkeletonBar className="h-3 w-56" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function BlogPostSkeleton() {
  const tocWidths = ["w-4/5", "w-11/12", "w-3/4", "w-5/6", "w-2/3", "w-4/5"];

  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      {/* Back link */}
      <SkeletonBar className="h-3.5 w-36" />

      {/* Article Header */}
      <div className="mt-8 space-y-4 pb-8 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-center gap-2">
          <SkeletonBar className="h-3.5 w-32" />
          <SkeletonBar className="h-3.5 w-24" />
          <SkeletonBar className="h-3.5 w-20" />
        </div>

        <div className="space-y-2.5">
          <SkeletonBar className="h-8 sm:h-11 w-11/12" />
          <SkeletonBar className="h-8 sm:h-11 w-3/4" />
        </div>

        <div className="space-y-2 max-w-3xl">
          <SkeletonBar className="h-5 w-full" />
          <SkeletonBar className="h-5 w-4/5" />
        </div>

        <div className="pt-2">
          <SkeletonBar className="h-3.5 w-64" />
        </div>
      </div>

      {/* Hero Figure */}
      <div className="mt-8">
        <SkeletonBar className="aspect-[16/9] w-full rounded-xl" />
      </div>

      {/* 2-Column Content Layout */}
      <div className="mt-10 sm:mt-14 grid gap-10 lg:grid-cols-12 min-w-0">
        <div className="lg:col-span-8 space-y-10 min-w-0">
          {/* Executive Abstract Blockquote */}
          <div className="border-l-2 border-[var(--border-strong)] pl-4 sm:pl-5 py-1 space-y-2.5">
            <SkeletonBar className="h-4 w-full" />
            <SkeletonBar className="h-4 w-11/12" />
            <SkeletonBar className="h-4 w-4/5" />
          </div>

          {/* Mobile TOC Box */}
          <div className="lg:hidden paper-card rounded-xl p-4 flex items-center justify-between">
            <SkeletonBar className="h-3.5 w-48" />
            <SkeletonBar className="h-3 w-3" />
          </div>

          {/* Section 1 */}
          <div className="space-y-5">
            <SkeletonBar className="h-7 w-2/3" />
            <div className="space-y-2.5">
              <SkeletonBar className="h-4 w-full" />
              <SkeletonBar className="h-4 w-full" />
              <SkeletonBar className="h-4 w-11/12" />
              <SkeletonBar className="h-4 w-4/5" />
            </div>
            <div className="space-y-2.5">
              <SkeletonBar className="h-4 w-full" />
              <SkeletonBar className="h-4 w-10/12" />
              <SkeletonBar className="h-4 w-3/4" />
            </div>
          </div>

          {/* Section 2 with Code Block */}
          <div className="space-y-5">
            <SkeletonBar className="h-7 w-3/5" />
            <div className="space-y-2.5">
              <SkeletonBar className="h-4 w-full" />
              <SkeletonBar className="h-4 w-11/12" />
              <SkeletonBar className="h-4 w-5/6" />
            </div>
            <CodePanelSkeleton lines={6} />
          </div>
        </div>

        {/* Sticky Desktop TOC Sidebar */}
        <div className="hidden lg:block lg:col-span-4 relative">
          <div className="sticky top-28 space-y-6">
            <div>
              <div className="flex items-center justify-between pb-2.5">
                <SkeletonBar className="h-3 w-24" />
                <SkeletonBar className="h-3 w-8" />
              </div>
              <div className="mt-2 space-y-2.5 border-l border-[var(--border)] pl-3.5">
                {tocWidths.map((w, idx) => (
                  <SkeletonBar key={idx} className={`h-3 ${w}`} />
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-[var(--border)]">
              <SkeletonBar className="h-3.5 w-32" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-12"
    >
      <SectionHeaderSkeleton hasEyebrow />

      <div className="mt-6 sm:mt-8 grid gap-6 lg:grid-cols-12">
        {/* Form Card */}
        <div className="lg:col-span-7">
          <div className="paper-card relative rounded-2xl p-5 sm:p-7">
            <PixelCorners inset="10px" />
            <SkeletonBar className="h-6 w-48" />
            <SkeletonBar className="mt-1.5 h-3.5 w-72 max-w-full" />

            <div className="mt-4 space-y-3.5">
              {[0, 1, 2].map((fieldIdx) => (
                <div key={fieldIdx} className="space-y-1.5">
                  <SkeletonBar className="h-3 w-36" />
                  <SkeletonBar className="h-10 w-full rounded-lg" />
                </div>
              ))}

              <div className="space-y-1.5">
                <SkeletonBar className="h-3 w-28" />
                <SkeletonBar className="h-24 w-full rounded-lg" />
              </div>

              <SkeletonBar className="h-10 w-full sm:w-44 rounded-lg" />
            </div>
          </div>
        </div>

        {/* Direct Coordinates Sidebar */}
        <div className="lg:col-span-5 space-y-4">
          <div className="paper-card relative rounded-2xl p-5 sm:p-7">
            <PixelCorners inset="10px" />
            <SkeletonBar className="h-5 w-40" />
            <SkeletonBar className="mt-1.5 h-3.5 w-48" />

            <div className="mt-4 space-y-2.5">
              {[0, 1, 2].map((rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SkeletonBar className="h-8 w-8 shrink-0 rounded-lg" />
                    <div className="space-y-1.5">
                      <SkeletonBar className="h-3.5 w-24" />
                      <SkeletonBar className="h-3 w-36" />
                    </div>
                  </div>
                  <SkeletonBar className={rowIdx === 0 ? "h-6 w-14 rounded-md" : "h-4 w-4"} />
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
              <SkeletonBar className="h-3.5 w-44" />
              <div className="space-y-1.5">
                <SkeletonBar className="h-3.5 w-full" />
                <SkeletonBar className="h-3.5 w-5/6" />
              </div>
              <div className="pt-0.5 flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full bg-[var(--border-strong)]"
                  aria-hidden="true"
                />
                <SkeletonBar className="h-3 w-48" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DefaultPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16"
    >
      <SectionHeaderSkeleton />

      <div className="mt-8 sm:mt-12 grid gap-6 md:grid-cols-2">
        {[0, 1].map((idx) => (
          <div key={idx} className="paper-card relative rounded-2xl p-6 sm:p-7 space-y-4">
            <PixelCorners inset="10px" />
            <SkeletonBar className="h-5 w-48" />
            <div className="space-y-2">
              <SkeletonBar className="h-3.5 w-full" />
              <SkeletonBar className="h-3.5 w-11/12" />
              <SkeletonBar className="h-3.5 w-4/5" />
            </div>
            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
              <SkeletonBar className="h-3.5 w-28" />
              <SkeletonBar className="h-3.5 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
