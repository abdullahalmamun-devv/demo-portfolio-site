import { useState, useEffect, useRef } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { postImagePath, postOgImagePath, postLastmod, absUrl } from "../lib/seo";
import { ArrowLeft, ArrowRight, Copy, Check, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { blogPosts, BlogPost } from "../data/blogPosts";
import { CodeBlock } from "../components/CodeBlock";
import { Reveal } from "../components/Reveal";
import { BlogPostSkeleton } from "../components/PageSkeletons";

export const Route = createFileRoute("/blogs/$slug")({
  // True HTTP 404 for unknown slugs (prevents Google soft-404 classification)
  beforeLoad: ({ params }) => {
    if (!blogPosts.some((p) => p.slug === params.slug)) {
      throw notFound();
    }
  },
  head: ({ params }) => {
    const post = blogPosts.find((p) => p.slug === params.slug);
    if (!post) {
      return {
        meta: [{ title: "Article Not Found — Abdullah Al Mamun" }],
      };
    }

    const postUrl = absUrl(`/blogs/${post.slug}`);
    const headerImage = absUrl(postImagePath(post.slug));
    const ogImage = absUrl(postOgImagePath(post.slug));

    const techArticleLd = {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: post.title,
      description: post.seo.metaDescription,
      image: [ogImage, headerImage],
      author: {
        "@type": "Person",
        name: "Abdullah Al Mamun",
        url: "https://iamabdullah.dev",
        image: "https://iamabdullah.dev/icon_site_match_1024.png",
        sameAs: [
          "https://github.com/abdullahalmamun-devv",
          "https://www.linkedin.com/in/abdullah-al-mamun-b07295329/",
        ],
        jobTitle: "Systems Architect & Tech Founder",
      },
      publisher: {
        "@type": "Person",
        name: "Abdullah Al Mamun",
        url: "https://iamabdullah.dev",
      },
      datePublished: post.isoDate,
      dateModified: postLastmod(post.isoDate, post.dateModified),
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": postUrl,
      },
      keywords: post.seo.keywords.join(", "),
      articleSection: post.categoryLabel,
      inLanguage: "en",
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: ["article h1", "[data-aeo-summary]"],
      },
    };

    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Blog", item: absUrl("/blogs") },
        { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
      ],
    };

    return {
      meta: [
        { title: post.seo.metaTitle },
        { name: "description", content: post.seo.metaDescription },
        { name: "keywords", content: post.seo.keywords.join(", ") },
        { name: "author", content: "Abdullah Al Mamun" },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.subtitle },
        { property: "og:type", content: "article" },
        { property: "og:url", content: postUrl },
        { property: "og:image", content: ogImage },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: post.imageAlt },
        { property: "og:locale", content: "en_US" },
        { property: "article:published_time", content: post.isoDate },
        {
          property: "article:modified_time",
          content: postLastmod(post.isoDate, post.dateModified),
        },
        { property: "article:author", content: "Abdullah Al Mamun" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: post.title },
        { name: "twitter:description", content: post.subtitle },
        { name: "twitter:image", content: ogImage },
      ],
      links: [{ rel: "canonical", href: postUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(techArticleLd),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify(breadcrumbLd),
        },
        ...(post.faq && post.faq.length > 0
          ? [
              {
                type: "application/ld+json" as const,
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: post.faq.map((f) => ({
                    "@type": "Question",
                    name: f.question,
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: f.answer,
                    },
                  })),
                }),
              },
            ]
          : []),
      ],
    };
  },
  pendingComponent: BlogPostSkeleton,
  component: BlogPostDetail,
});

/** Contextual blog → case-study CTA (internal linking / relevance transfer). */
const PROJECT_CTA: Record<string, { anchor: string; label: string }> = {
  "surviving-react2shell-cve-2025-55182-vps-recovery": {
    anchor: "cve-react2shell-postmortem",
    label: "React2Shell Incident Post-Mortem",
  },
  "air-gapping-mongodb-production-ufw-payment-proxy": {
    anchor: "monetrix-vpc-proxy",
    label: "Air-Gapped MongoDB & Payment Proxy Case Study",
  },
  "engineering-server-side-meta-capi-sgtm-tracking": {
    anchor: "server-side-meta-capi",
    label: "Server-Side Meta CAPI Architecture",
  },
  "singleflight-redis-cache-stampede-prevention-nodejs": {
    anchor: "caching-fabric",
    label: "Redis Caching & Singleflight Case Study",
  },
  "building-proprietary-ai-automation-engines-vs-saas-tax": {
    anchor: "quickmation-automation-engine",
    label: "Proprietary Automation Engine Case Study",
  },
  "architecting-ultra-lightweight-disposable-email-platform-28kb": {
    anchor: "tempmail-open-source",
    label: "TempMail Ingress Architecture Case Study",
  },
  "stop-sharing-env-files-inboxes-envlink-guide": {
    anchor: "monetrix-vpc-proxy",
    label: "Production Ingress & Security Case Study",
  },
};

const ALERT_STYLES: Record<
  NonNullable<BlogPost["sections"][number]["alert"]>["type"],
  { container: string; label: string }
> = {
  security: {
    container: "border-[var(--status-amber)] bg-[var(--status-amber-soft)]",
    label: "text-[var(--status-amber)]",
  },
  warning: {
    container: "border-[var(--status-amber)] bg-[var(--status-amber-soft)]",
    label: "text-[var(--status-amber)]",
  },
  tip: {
    container: "border-[var(--status-emerald)] bg-[var(--status-emerald-soft)]",
    label: "text-[var(--status-emerald)]",
  },
  info: {
    container: "border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]",
    label: "text-[var(--accent-blue)]",
  },
};

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[0.875em] text-[var(--foreground)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function BlogPostDetail() {
  const { slug } = Route.useParams();
  const post = blogPosts.find((p) => p.slug === slug);

  const [copiedLink, setCopiedLink] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>("");
  const copyLinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setScrollProgress(0);
    setActiveId("");
    setCopiedLink(false);
    if (copyLinkTimerRef.current !== null) {
      clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = null;
    }
  }, [slug]);

  useEffect(() => {
    return () => {
      if (copyLinkTimerRef.current !== null) {
        clearTimeout(copyLinkTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollTop;
      const windowHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (windowHeight > 0) {
        setScrollProgress((totalScroll / windowHeight) * 100);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // IntersectionObserver for active Table of Contents section highlighting
  useEffect(() => {
    if (!post) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      { rootMargin: "-80px 0% -60% 0%" },
    );

    post.sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [post]);

  if (!post) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">Article Not Found</h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          The requested field note could not be located.
        </p>
        <Link
          to="/blogs"
          className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" /> Return to all articles
        </Link>
      </div>
    );
  }

  const copyArticleLink = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error("Clipboard unavailable in this browser");
      return;
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success("Article link copied");

      if (copyLinkTimerRef.current !== null) {
        clearTimeout(copyLinkTimerRef.current);
      }
      copyLinkTimerRef.current = setTimeout(() => {
        setCopiedLink(false);
        copyLinkTimerRef.current = null;
      }, 2000);
    } catch {
      toast.error("Failed to copy article link");
    }
  };

  const currentIndex = blogPosts.findIndex((p) => p.slug === slug);
  const prevPost = currentIndex > 0 ? blogPosts[currentIndex - 1] : null;
  const nextPost = currentIndex < blogPosts.length - 1 ? blogPosts[currentIndex + 1] : null;
  const relatedPosts = post.relatedSlugs
    .map((s) => blogPosts.find((p) => p.slug === s))
    .filter((p): p is BlogPost => Boolean(p));

  return (
    <>
      {/* Reading Progress Indicator */}
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[var(--border)]">
        <div
          className="h-full bg-[var(--accent-blue)] transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <article className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16">
        {/* Navigation Breadcrumb Bar */}
        <div>
          <Link
            to="/blogs"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          >
            <ArrowLeft className="h-3 w-3" /> Back to Field Notes
          </Link>
        </div>

        {/* Article Header */}
        <header className="mt-8 space-y-4 pb-8 border-b border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
            <span className="text-[var(--accent-blue)] font-medium">{post.categoryLabel}</span>
            <span>•</span>
            <span>{post.date}</span>
            <span>•</span>
            <span>{post.readTime}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--foreground)] leading-tight sm:leading-[1.15]">
            {post.title}
          </h1>

          <p className="text-base sm:text-lg text-[var(--foreground-secondary)] leading-relaxed font-normal max-w-3xl">
            {post.subtitle}
          </p>

          <div className="pt-2 font-mono text-xs text-[var(--muted-foreground)]">
            By <span className="text-[var(--foreground)] font-medium">Abdullah Al Mamun</span> •
            Systems Architect &amp; Founder
          </div>
        </header>

        {/* Hero Figure */}
        <Reveal>
          <figure className="mt-8">
            <img
              src={postImagePath(post.slug)}
              alt={post.imageAlt}
              width={1200}
              height={675}
              loading="eager"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] object-cover"
            />
          </figure>
        </Reveal>

        {/* 2-Column Content Layout with Sticky Sidebar TOC */}
        <div className="mt-10 sm:mt-14 grid gap-10 lg:grid-cols-12 min-w-0">
          {/* Main Article Content */}
          <div className="lg:col-span-8 space-y-10 min-w-0">
            {/* Executive Abstract (Clean Blockquote Lead) */}
            <div
              data-aeo-summary
              className="border-l-2 border-[var(--border-strong)] pl-4 sm:pl-5 py-1"
            >
              <p className="text-[15px] sm:text-[17px] text-[var(--foreground)] leading-[1.8] font-normal italic">
                {renderInlineCode(post.summary)}
              </p>
            </div>

            {/* Mobile Table of Contents Accordion */}
            <details className="lg:hidden paper-card rounded-xl p-4 group">
              <summary className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold cursor-pointer list-none flex items-center justify-between">
                <span>Table of Contents ({post.toc.length} sections)</span>
                <span className="text-[var(--muted-foreground)] text-[10px] group-open:rotate-180 transition-transform">
                  ▼
                </span>
              </summary>
              <nav className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                {post.toc.map((item, idx) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block font-mono text-xs text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors leading-snug"
                  >
                    <span className="text-[var(--muted-foreground)] mr-2 tabular-nums">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                    {item.title.replace(/^[0-9]+\.\s*/, "")}
                  </a>
                ))}
              </nav>
            </details>

            {/* Sections */}
            {post.sections.map((section, idx) => (
              <Reveal key={section.id} delay={Math.min(idx * 0.04, 0.12)}>
                <section id={section.id} className="scroll-mt-28 space-y-5">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--foreground)] pt-2">
                    {section.title}
                  </h2>

                  <div className="space-y-4">
                    {section.paragraphs.map((p, pIdx) => (
                      <p
                        key={pIdx}
                        className="text-[15px] sm:text-[16px] text-[var(--foreground-secondary)] leading-[1.8] font-normal"
                      >
                        {renderInlineCode(p)}
                      </p>
                    ))}
                  </div>

                  {/* Structured Comparison / Benchmark Table */}
                  {section.table && (
                    <div className="my-6 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40">
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs sm:text-sm">
                        {section.table.caption && (
                          <caption className="px-4 py-2.5 text-left font-mono text-[11px] text-[var(--muted-foreground)] border-b border-[var(--border)]">
                            {section.table.caption}
                          </caption>
                        )}
                        <thead>
                          <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]">
                            {section.table.headers.map((header, hIdx) => (
                              <th
                                key={hIdx}
                                scope="col"
                                className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="transition-colors hover:bg-[var(--surface-subtle)]/60"
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3.5 py-2.5 align-top leading-relaxed ${
                                    cIdx === 0
                                      ? "font-medium text-[var(--foreground)] whitespace-nowrap"
                                      : "text-[var(--foreground-secondary)]"
                                  }`}
                                >
                                  {renderInlineCode(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Clean Architectural Alert Note */}
                  {section.alert && (
                    <div
                      className={`my-6 border-l-2 ${ALERT_STYLES[section.alert.type].container} px-4 py-2.5 space-y-1 rounded-r-lg`}
                    >
                      <div
                        className={`font-mono text-xs font-semibold ${ALERT_STYLES[section.alert.type].label} uppercase tracking-wider`}
                      >
                        {section.alert.title}
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed">
                        {renderInlineCode(section.alert.content)}
                      </p>
                    </div>
                  )}

                  {/* Clean Code Block */}
                  {section.codeBlock && (
                    <CodeBlock
                      code={section.codeBlock.code}
                      language={section.codeBlock.language}
                      filename={
                        section.codeBlock.filename || `${section.codeBlock.language} configuration`
                      }
                      className="my-6"
                    />
                  )}

                  {/* Resource Links / Action Buttons */}
                  {section.links && section.links.length > 0 && (
                    <div className="my-6 grid gap-2.5 sm:grid-cols-2">
                      {section.links.map((link, lIdx) => {
                        const isInternal = link.url.startsWith("/");
                        const cardClasses =
                          "group flex flex-col justify-between p-3.5 paper-card rounded-xl hover:border-[var(--border-strong)] transition-colors text-left";
                        const inner = (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors">
                                {link.label}
                              </span>
                              {isInternal ? (
                                <ArrowRight className="h-3.5 w-3.5 text-[var(--muted-foreground)] group-hover:text-[var(--accent-blue)] transition-colors shrink-0" />
                              ) : (
                                <ExternalLink className="h-3.5 w-3.5 text-[var(--muted-foreground)] group-hover:text-[var(--accent-blue)] transition-colors shrink-0" />
                              )}
                            </div>
                            {link.description && (
                              <p className="text-[11px] text-[var(--muted-foreground)] mt-1 line-clamp-1 font-mono">
                                {link.description}
                              </p>
                            )}
                          </>
                        );
                        return isInternal ? (
                          <Link key={lIdx} to={link.url} className={cardClasses}>
                            {inner}
                          </Link>
                        ) : (
                          <a
                            key={lIdx}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cardClasses}
                          >
                            {inner}
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {/* Clean Key Takeaway */}
                  {section.keyTakeaway && (
                    <div className="my-6 border-l-2 border-[var(--status-emerald)] bg-[var(--status-emerald-soft)] px-4 py-2.5 space-y-1 rounded-r-lg">
                      <div className="font-mono text-xs font-semibold text-[var(--status-emerald)] uppercase tracking-wider">
                        Key Takeaway
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed">
                        {renderInlineCode(section.keyTakeaway)}
                      </p>
                    </div>
                  )}
                </section>
              </Reveal>
            ))}

            {/* Contextual Case Study Link */}
            {PROJECT_CTA[post.slug] && (
              <div className="mt-8 paper-card rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-xs text-[var(--accent-blue)] font-semibold uppercase tracking-wider">
                    Production Implementation
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--foreground-secondary)] mt-1 leading-relaxed">
                    Review the verified telemetry in the{" "}
                    <Link
                      to="/case-studies"
                      hash={PROJECT_CTA[post.slug].anchor}
                      className="text-[var(--foreground)] hover:text-[var(--accent-blue)] underline underline-offset-4 font-medium"
                    >
                      {PROJECT_CTA[post.slug].label}
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}

            {/* Frequently Asked Questions */}
            {post.faq && post.faq.length > 0 && (
              <Reveal>
                <section className="pt-8 border-t border-[var(--border)] space-y-6">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--foreground)]">
                    Frequently Asked Questions
                  </h2>
                  <dl className="space-y-6">
                    {post.faq.map((f, fIdx) => (
                      <div key={fIdx} className="space-y-1.5">
                        <dt className="text-sm sm:text-base font-semibold text-[var(--foreground)]">
                          {f.question}
                        </dt>
                        <dd className="text-sm text-[var(--foreground-secondary)] leading-relaxed">
                          {f.answer}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </Reveal>
            )}

            {/* Related Field Notes */}
            {relatedPosts.length > 0 && (
              <Reveal>
                <div className="pt-8 border-t border-[var(--border)]">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold mb-4">
                    Related Field Notes
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {relatedPosts.map((rp) => (
                      <Link
                        key={rp.slug}
                        to="/blogs/$slug"
                        params={{ slug: rp.slug }}
                        className="group paper-card rounded-xl p-5 transition-colors hover:border-[var(--border-strong)] flex flex-col justify-between"
                      >
                        <div>
                          <span className="font-mono text-[10px] text-[var(--accent-blue)] uppercase tracking-wider">
                            {rp.categoryLabel}
                          </span>
                          <div className="mt-1.5 text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors leading-snug">
                            {rp.title}
                          </div>
                          <p className="mt-1.5 text-xs text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                            {rp.subtitle}
                          </p>
                        </div>
                        <span className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-[var(--muted-foreground)] group-hover:text-[var(--accent-blue)] transition-colors">
                          Read Field Note <ArrowRight className="h-3 w-3" />
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </Reveal>
            )}

            {/* Tags footer */}
            <div className="pt-6 border-t border-[var(--border)]">
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-[var(--muted-foreground)]">
                <span className="mr-1">Tags:</span>
                {post.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[var(--muted-foreground)]"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>

            {/* Author Footer Sign-off */}
            <footer className="pt-8 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[var(--foreground)]">
                  Abdullah Al Mamun
                </div>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  Systems Architect &amp; Founder of SubsDrop, QuickMation, and MoneTrix.
                </p>
              </div>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--accent-blue)] hover:opacity-80 transition-opacity self-start sm:self-auto"
              >
                Discuss Systems <ArrowRight className="h-3 w-3" />
              </Link>
            </footer>

            {/* Prev & Next Post Navigation */}
            <div className="grid gap-4 sm:grid-cols-2 pt-6 border-t border-[var(--border)]">
              {prevPost ? (
                <Link
                  to="/blogs/$slug"
                  params={{ slug: prevPost.slug }}
                  className="paper-card rounded-xl p-4 transition-colors hover:border-[var(--border-strong)] flex flex-col justify-between group"
                >
                  <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase tracking-wider flex items-center gap-1">
                    <ArrowLeft className="h-3 w-3" /> Previous Note
                  </span>
                  <div className="mt-2 text-xs font-medium text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors">
                    {prevPost.title}
                  </div>
                </Link>
              ) : (
                <div />
              )}

              {nextPost && (
                <Link
                  to="/blogs/$slug"
                  params={{ slug: nextPost.slug }}
                  className="paper-card rounded-xl p-4 transition-colors hover:border-[var(--border-strong)] flex flex-col justify-between text-left sm:text-right group"
                >
                  <span className="font-mono text-[10px] text-[var(--muted-foreground)] uppercase tracking-wider flex items-center sm:justify-end gap-1">
                    Next Note <ArrowRight className="h-3 w-3" />
                  </span>
                  <div className="mt-2 text-xs font-medium text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors">
                    {nextPost.title}
                  </div>
                </Link>
              )}
            </div>
          </div>

          {/* Minimalist Floating Table of Contents Sidebar */}
          <aside className="hidden lg:block lg:col-span-4 relative">
            <div className="sticky top-28 z-20 space-y-6">
              <div>
                <div className="flex items-center justify-between pb-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
                    On this page
                  </span>
                  <span className="font-mono text-[10px] text-[var(--muted-foreground)] tabular-nums">
                    {Math.round(scrollProgress)}%
                  </span>
                </div>
                <nav className="mt-2 space-y-1.5 border-l border-[var(--border)]">
                  {post.toc.map((item) => {
                    const isActive = activeId === item.id;
                    return (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`block text-xs font-mono transition-colors pl-3.5 -ml-px border-l py-0.5 leading-snug ${
                          isActive
                            ? "border-[var(--accent-blue)] text-[var(--accent-blue)] font-semibold"
                            : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {item.title.replace(/^[0-9]+\.\s*/, "")}
                      </a>
                    );
                  })}
                </nav>
              </div>

              {/* Share & Actions */}
              <div className="pt-4 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={copyArticleLink}
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-emerald)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedLink ? "Link Copied" : "Copy Article Link"}</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
