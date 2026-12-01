import { Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import {
  RECTIFY_CAPABILITIES,
  RECTIFY_COMPARISON_ROWS,
  RECTIFY_COMPATIBILITY_LINE,
  RECTIFY_FAQS,
  RECTIFY_GEO_HEADING,
  RECTIFY_GEO_SUMMARY,
  RECTIFY_HOW_TO_STEPS,
} from "../../data/rectifySeo";

export function RectifySeoGuide() {
  return (
    <section
      aria-label="About Rectify Document Scanner"
      className="w-full border-t border-[#e2e6ee] bg-[#f7f8fa] text-[#111318] dark:border-white/[0.08] dark:bg-[#090a0d] dark:text-[#f4f5f7]"
    >
      <div className="mx-auto max-w-4xl space-y-14 px-4 py-14 sm:space-y-16 sm:px-6 sm:py-20">
        {/* Direct Answer GEO Summary */}
        <div className="max-w-3xl">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#111318] sm:text-2xl dark:text-[#f4f5f7]">
            {RECTIFY_GEO_HEADING}
          </h2>
          <p
            data-aeo-summary=""
            className="mt-3 text-sm leading-relaxed text-[#5c6370] sm:text-[15px] dark:text-[#9098a6]"
          >
            {RECTIFY_GEO_SUMMARY}
          </p>
          <p className="mt-3 font-mono text-xs text-[#6b7280] dark:text-[#7c8594]">
            {RECTIFY_COMPATIBILITY_LINE}
          </p>
        </div>

        {/* How It Works (3 numbered steps) */}
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#111318] sm:text-lg dark:text-[#f4f5f7]">
            How it works
          </h2>
          <ol className="mt-5 grid gap-5 sm:grid-cols-3">
            {RECTIFY_HOW_TO_STEPS.map((step) => (
              <li
                key={step.stepNumber}
                className="rounded-xl border border-[#e2e6ee] bg-white p-5 dark:border-white/[0.08] dark:bg-[#111318]"
              >
                <span className="font-mono text-xs font-medium text-[#3b82f6]">
                  {step.stepNumber}
                </span>
                <h3 className="mt-2 font-display text-sm font-semibold text-[#111318] dark:text-[#f4f5f7]">
                  {step.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </div>

        {/* Capabilities (6 clean hairline-bordered cards) */}
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#111318] sm:text-lg dark:text-[#f4f5f7]">
            Capabilities
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RECTIFY_CAPABILITIES.map((capability) => (
              <article
                key={capability.id}
                className="rounded-xl border border-[#e2e6ee] bg-white p-5 dark:border-white/[0.08] dark:bg-[#111318]"
              >
                <h3 className="font-display text-sm font-semibold text-[#111318] dark:text-[#f4f5f7]">
                  {capability.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c6370] dark:text-[#9098a6]">
                  {capability.description}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Browser-Local vs Cloud Scanners Comparison Table */}
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#111318] sm:text-lg dark:text-[#f4f5f7]">
            Why Browser-Local vs Cloud Scanners
          </h2>
          <div className="mt-5 overflow-hidden rounded-xl border border-[#e2e6ee] bg-white dark:border-white/[0.08] dark:bg-[#111318]">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-[#e2e6ee] bg-[#f7f8fa]/70 dark:border-white/[0.08] dark:bg-white/[0.02]">
                    <th
                      scope="col"
                      className="px-4 py-3 font-medium text-[#5c6370] sm:px-5 dark:text-[#9098a6]"
                    >
                      Capability
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 font-semibold text-emerald-700 sm:px-5 dark:text-emerald-400"
                    >
                      Rectify (Browser-Local)
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 font-medium text-[#5c6370] sm:px-5 dark:text-[#9098a6]"
                    >
                      Cloud Document Scanners
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e6ee] dark:divide-white/[0.08]">
                  {RECTIFY_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="align-top">
                      <th
                        scope="row"
                        className="px-4 py-3.5 font-medium text-[#111318] sm:px-5 dark:text-[#f4f5f7]"
                      >
                        {row.feature}
                      </th>
                      <td className="px-4 py-3.5 text-[#111318] sm:px-5 dark:text-[#f4f5f7]">
                        <span className="inline-flex items-start gap-2">
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{row.rectify}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#5c6370] sm:px-5 dark:text-[#9098a6]">
                        {row.cloudScanners}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Frequently Asked Questions (8 native HTML <details>/<summary> items) */}
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#111318] sm:text-lg dark:text-[#f4f5f7]">
            Frequently asked questions
          </h2>
          <div className="mt-5 divide-y divide-[#e2e6ee] overflow-hidden rounded-xl border border-[#e2e6ee] bg-white dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#111318]">
            {RECTIFY_FAQS.map((item) => (
              <details key={item.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-[#111318] transition-colors hover:bg-[#f7f8fa] dark:text-[#f4f5f7] dark:hover:bg-white/[0.02] [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#7b8291] transition-transform duration-150 group-open:rotate-180 dark:text-[#7c8594]"
                    aria-hidden="true"
                  />
                </summary>
                <p
                  data-aeo-answer=""
                  className="px-5 pb-4 text-xs leading-relaxed text-[#5c6370] sm:text-[13px] dark:text-[#9098a6]"
                >
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>

        {/* Companion Tool Cross-Link Card */}
        <aside
          aria-label="Companion tool: Raster PDF to Image"
          className="flex flex-col gap-4 rounded-xl border border-[#e2e6ee] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:bg-[#111318]"
        >
          <p className="max-w-xl text-xs leading-relaxed text-[#5c6370] sm:text-[13px] dark:text-[#9098a6]">
            Working the other direction? Convert single or bulk PDF files into crisp JPG, PNG, or
            WebP images up to 300 DPI with{" "}
            <strong className="font-semibold text-[#111318] dark:text-[#f4f5f7]">Raster</strong>.
          </p>
          <Link
            to="/tools/pdf-to-image"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#d6dce6] bg-[#f7f8fa] px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:border-[#b9c2d1] hover:bg-[#eef1f6] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-[#f4f5f7] dark:hover:border-white/[0.2] dark:hover:bg-white/[0.08]"
          >
            Open Raster PDF to Image →
          </Link>
        </aside>

        {/* Quiet Studio Footer Row */}
        <footer className="flex flex-col gap-3 border-t border-[#e2e6ee] pt-8 text-xs text-[#5c6370] sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:text-[#9098a6]">
          <p>Rectify — Client-side document scanner &amp; PDF studio.</p>
          <nav aria-label="Related links" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              to="/tools/pdf-to-image"
              className="font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              Raster PDF to Image
            </Link>
            <Link
              to="/tools/rectify/docs"
              className="font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              Embed API &amp; SDK Docs
            </Link>
            <Link
              to="/tools"
              className="font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              All Tools
            </Link>
            <Link
              to="/blogs"
              className="font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              Technical Articles
            </Link>
            <Link
              to="/"
              className="font-medium text-[#5c6370] transition-colors hover:text-[#111318] dark:text-[#9098a6] dark:hover:text-[#f4f5f7]"
            >
              Abdullah Al Mamun
            </Link>
          </nav>
        </footer>
      </div>
    </section>
  );
}
