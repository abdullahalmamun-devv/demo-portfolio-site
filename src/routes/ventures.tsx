import { Fragment } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { SectionHeader } from "../components/SectionHeader";
import { Reveal } from "../components/Reveal";
import { PixelCorners } from "../components/PixelMonogram";
import { VenturesSkeleton } from "../components/PageSkeletons";
import { ventures } from "../data/ventures";
import { absUrl, SITE_NAME, SITE_URL } from "../lib/seo";

export const Route = createFileRoute("/ventures")({
  head: () => ({
    meta: [
      { title: "Ventures & Live Platforms — SubsDrop, QuickMation, Pro Trainer IT, MoneTrix" },
      {
        name: "description",
        content:
          "Four active platforms architected and operated by Abdullah Al Mamun: SubsDrop, QuickMation, Pro Trainer IT, and MoneTrix.",
      },
      { property: "og:title", content: "Ventures & Live Platforms — Abdullah Al Mamun" },
      {
        property: "og:description",
        content:
          "Operating leadership, product strategy, and technical architecture across 4 live platforms.",
      },
      { property: "og:url", content: absUrl("/ventures") },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: absUrl("/og-image.png") },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Ventures & Live Platforms — Abdullah Al Mamun" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Ventures & Live Platforms — Abdullah Al Mamun" },
      {
        name: "twitter:description",
        content:
          "Operating leadership, product strategy, and technical architecture across 4 live platforms.",
      },
      { name: "twitter:image", content: absUrl("/og-image.png") },
    ],
    links: [{ rel: "canonical", href: absUrl("/ventures") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
              {
                "@type": "ListItem",
                position: 2,
                name: "Ventures",
                item: absUrl("/ventures"),
              },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Ventures founded or operated by Abdullah Al Mamun",
            itemListElement: ventures.map((v, index) => ({
              "@type": "ListItem",
              position: index + 1,
              item: {
                "@type": "Organization",
                name: v.name,
                url: v.url,
                description: v.schemaDescription,
                [v.schemaOrgRole]: {
                  "@type": "Person",
                  name: SITE_NAME,
                  url: SITE_URL,
                },
              },
            })),
          },
        ]),
      },
    ],
  }),
  pendingComponent: VenturesSkeleton,
  component: VenturesPage,
});

function VenturesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16">
      <SectionHeader
        title="Four Operating Platforms. Built from Ground Up."
        description="I combine product strategy, operational management, and hands-on system engineering. Every platform listed below is live, generating real commercial value, and backed by production code."
      />

      <div className="mt-8 sm:mt-12 space-y-8 sm:space-y-12">
        {ventures.map((venture, idx) => (
          <Reveal key={venture.id} delay={Math.min(idx * 0.05, 0.2)}>
            <article className="paper-card relative rounded-2xl p-5 sm:p-8 lg:p-9 transition-colors hover:border-[var(--border-strong)]">
              <PixelCorners inset="10px" />
              <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border)]">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
                    {venture.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                    <span className="font-medium text-[var(--foreground-secondary)]">
                      {venture.role}
                    </span>
                    <span aria-hidden>•</span>
                    <span>{venture.tagline}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <a
                    href={venture.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                  >
                    Visit {venture.domain}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </div>
              </header>

              {venture.ecosystemLinks && venture.ecosystemLinks.length > 0 ? (
                <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--muted-foreground)]">
                  <span>Ecosystem utilities:</span>
                  {venture.ecosystemLinks.map((eco, idx) => (
                    <Fragment key={eco.url}>
                      {idx > 0 ? <span aria-hidden>•</span> : null}
                      <a
                        href={eco.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] underline underline-offset-4 transition-colors"
                      >
                        {eco.label} ↗
                      </a>
                    </Fragment>
                  ))}
                </div>
              ) : null}

              <div className="mt-6 grid gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
                    Overview &amp; Architecture
                  </h3>
                  {venture.overviewParagraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-sm text-[var(--foreground-secondary)] leading-relaxed"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {venture.relatedBlogs.length > 0 ? (
                    <div
                      className={
                        venture.relatedBlogs.length > 1
                          ? "pt-2 flex flex-col sm:flex-row sm:flex-wrap gap-3"
                          : "pt-2"
                      }
                    >
                      {venture.relatedBlogs.map((blog) => (
                        <Link
                          key={blog.slug}
                          to="/blogs/$slug"
                          params={{ slug: blog.slug }}
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-blue)] hover:underline underline-offset-4 transition-colors"
                        >
                          {blog.label}
                          <ArrowRight className="h-3 w-3" aria-hidden />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>

                <aside className="lg:col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold pb-3 border-b border-[var(--border)]">
                      Technical Specifications
                    </h4>
                    <dl className="mt-4 space-y-3 text-xs font-mono">
                      {venture.specs.map((spec) => (
                        <div key={spec.label}>
                          <dt className="text-[var(--muted-foreground)]">{spec.label}</dt>
                          <dd className="text-[var(--foreground)] mt-0.5">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div className="mt-5 pt-3.5 border-t border-[var(--border)] text-[11px] font-mono text-[var(--muted-foreground)]">
                    {venture.status}
                  </div>
                </aside>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
