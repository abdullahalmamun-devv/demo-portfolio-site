import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  RECTIFY_CAPABILITIES,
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
          <p className="mt-3 text-sm leading-relaxed text-[#5c6370] sm:text-[15px] dark:text-[#9098a6]">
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
                <div className="px-5 pb-4 text-xs leading-relaxed text-[#5c6370] sm:text-[13px] dark:text-[#9098a6]">
                  {item.answer}
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* Quiet Studio Footer Row */}
        <footer className="flex flex-col gap-3 border-t border-[#e2e6ee] pt-8 text-xs text-[#5c6370] sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:text-[#9098a6]">
          <p>Rectify — Client-side document scanner &amp; PDF studio.</p>
          <nav aria-label="Related links" className="flex flex-wrap items-center gap-x-5 gap-y-2">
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
