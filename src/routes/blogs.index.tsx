import { useState, useMemo, useEffect } from "react";
import { createFileRoute, Link, useSearch, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Search, X, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "../components/SectionHeader";
import { Reveal } from "../components/Reveal";
import { PixelCorners } from "../components/PixelMonogram";
import { BlogsIndexSkeleton } from "../components/PageSkeletons";
import { blogPosts } from "../data/blogPosts";
import { absUrl, postOgImagePath, SITE_URL } from "../lib/seo";
import { subscribeNewsletter } from "../functions/contact";

export const Route = createFileRoute("/blogs/")({
  // Support /blogs?q=... search query syncing
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = typeof search.q === "string" ? search.q : undefined;
    return q ? { q } : {};
  },
  head: () => {
    const blogsUrl = absUrl("/blogs");
    const ogImage = absUrl("/og-image.png");

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Abdullah Al Mamun — Engineering Field Notes & Technical Articles",
      description:
        "Field-tested engineering articles, incident post-mortems, server-side tracking blueprints, Redis caching strategies, and venture architecture by Abdullah Al Mamun.",
      url: blogsUrl,
      author: {
        "@type": "Person",
        name: "Abdullah Al Mamun",
        url: SITE_URL,
      },
      publisher: {
        "@type": "Person",
        name: "Abdullah Al Mamun",
        url: SITE_URL,
      },
      inLanguage: "en",
      blogPost: blogPosts.map((p) => ({
        "@type": "BlogPosting",
        headline: p.title,
        url: absUrl(`/blogs/${p.slug}`),
        datePublished: p.isoDate,
        image: absUrl(postOgImagePath(p.slug)),
        description: p.summary,
      })),
    };

    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Blog", item: blogsUrl },
      ],
    };

    return {
      meta: [
        { title: "Engineering Blog — Node.js, Server Architecture & Tracking Field Notes" },
        {
          name: "description",
          content:
            "Production-tested engineering articles: zero-day incident recovery, Node.js & Redis performance, server-side tracking (Meta CAPI, sGTM), and AI automation architecture by Abdullah Al Mamun.",
        },
        {
          property: "og:title",
          content: "Engineering Blog — Node.js, Server Architecture & Tracking Field Notes",
        },
        {
          property: "og:description",
          content:
            "Hard-won production blueprints, zero-day CVE recovery, and real-world system architecture field notes.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: blogsUrl },
        { property: "og:locale", content: "en_US" },
        { property: "og:image", content: ogImage },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content: "Engineering Blog — Node.js, Server Architecture & Tracking Field Notes",
        },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "twitter:title",
          content: "Engineering Blog — Node.js, Server Architecture & Tracking Field Notes",
        },
        {
          name: "twitter:description",
          content:
            "Hard-won production blueprints, zero-day CVE recovery, and real-world system architecture field notes.",
        },
        { name: "twitter:image", content: ogImage },
      ],
      links: [{ rel: "canonical", href: blogsUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(jsonLd),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify(breadcrumbLd),
        },
      ],
    };
  },
  pendingComponent: BlogsIndexSkeleton,
  component: BlogsPage,
});

const CATEGORIES = [
  { id: "all", label: "All Notes" },
  { id: "security", label: "Incident Recovery & Security" },
  { id: "systems", label: "Backend & Systems" },
  { id: "tracking", label: "Marketing Infrastructure" },
  { id: "venture", label: "Venture Architecture" },
];

function BlogsPage() {
  const { q } = useSearch({ from: "/blogs/" });
  const navigate = useNavigate({ from: "/blogs/" });
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState(q ?? "");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);

  useEffect(() => {
    const nextQ = q ?? "";
    setSearchQuery((prev) => (prev === nextQ ? prev : nextQ));
  }, [q]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    navigate({ search: value.trim() ? { q: value } : {}, replace: true });
  };

  const filteredPosts = useMemo(() => {
    return blogPosts.filter((post) => {
      const matchesCategory = selectedCategory === "all" || post.category === selectedCategory;
      const matchesSearch =
        searchQuery.trim() === "" ||
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const featuredPost = useMemo(() => {
    return blogPosts.find((p) => p.featured) || blogPosts[0];
  }, []);

  const showFeaturedHero = Boolean(
    featuredPost && selectedCategory === "all" && searchQuery.trim() === "",
  );

  const gridPosts = useMemo(() => {
    if (!showFeaturedHero || !featuredPost) return filteredPosts;
    return filteredPosts.filter((p) => p.slug !== featuredPost.slug);
  }, [filteredPosts, showFeaturedHero, featuredPost]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = newsletterEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      toast.error("Please provide a valid engineering email");
      return;
    }
    setIsSubscribing(true);
    try {
      const result = await subscribeNewsletter({ data: { email: trimmedEmail } });
      if (result.ok) {
        setNewsletterSubscribed(true);
        setNewsletterEmail("");
        toast.success("Subscribed to engineering dispatch.");
      } else {
        toast.error(
          result.error || "Unable to subscribe right now. Please email hello@iamabdullah.dev.",
        );
      }
    } catch {
      toast.error("Unable to subscribe right now. Please email hello@iamabdullah.dev.");
    } finally {
      setIsSubscribing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16">
      <SectionHeader
        title="Engineering Logs & Architectural Field Notes"
        description="Real-world system blueprints, incident post-mortems, high-concurrency caching strategies, and infrastructure decisions written from live commercial systems."
      />

      {/* Featured Post Card (Editorial Highlight) */}
      {showFeaturedHero && featuredPost && (
        <Reveal>
          <div className="mt-8 sm:mt-12 paper-card relative rounded-2xl p-6 sm:p-8 lg:p-9 transition-colors hover:border-[var(--border-strong)] group">
            <PixelCorners />
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="text-[var(--accent-blue)] font-semibold uppercase tracking-wider">
                Featured Field Note
              </span>
              <span className="text-[var(--muted-foreground)]">•</span>
              <span className="text-[var(--muted-foreground)]">{featuredPost.categoryLabel}</span>
              <span className="text-[var(--muted-foreground)]">•</span>
              <span className="text-[var(--muted-foreground)]">{featuredPost.date}</span>
              <span className="text-[var(--muted-foreground)]">•</span>
              <span className="text-[var(--muted-foreground)]">{featuredPost.readTime}</span>
            </div>

            <Link
              to="/blogs/$slug"
              params={{ slug: featuredPost.slug }}
              className="mt-3 block transition-colors"
            >
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors leading-snug">
                {featuredPost.title}
              </h2>
            </Link>

            <p className="mt-2 text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed max-w-4xl">
              {featuredPost.subtitle}
            </p>

            <p className="mt-2 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed max-w-4xl line-clamp-3">
              {featuredPost.summary}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {featuredPost.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)]"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-[var(--border)]">
              <div className="font-mono text-xs text-[var(--muted-foreground)]">
                By Abdullah Al Mamun • Systems Architect
              </div>

              <Link
                to="/blogs/$slug"
                params={{ slug: featuredPost.slug }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 self-start sm:self-auto"
              >
                Read Full Post-Mortem <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </Reveal>
      )}

      {/* Search & Category Filter Controls */}
      <Reveal>
        <div className="mt-10 sm:mt-12 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Search input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--muted-foreground)]" />
              <input
                type="text"
                placeholder="Filter by CVE, Redis, CAPI, Python, proxy..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 py-2 text-xs font-mono text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent-blue)] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => handleSearchChange("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="font-mono text-xs text-[var(--muted-foreground)]">
              {filteredPosts.length} field {filteredPosts.length === 1 ? "note" : "notes"} available
            </div>
          </div>

          {/* Category tabs */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pt-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            {CATEGORIES.map((cat) => {
              const count =
                cat.id === "all"
                  ? blogPosts.length
                  : blogPosts.filter((p) => p.category === cat.id).length;
              const active = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold shadow-sm"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] ${
                      active ? "opacity-75 font-semibold" : "text-[var(--muted-foreground)]"
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Reveal>

      {/* Article Grid */}
      {gridPosts.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {gridPosts.map((post, idx) => (
            <Reveal key={post.id} delay={Math.min(idx * 0.05, 0.2)}>
              <article className="flex flex-col justify-between h-full paper-card rounded-2xl p-6 sm:p-7 transition-colors hover:border-[var(--border-strong)] group">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                    <span className="font-mono text-xs font-semibold text-[var(--accent-blue)] uppercase tracking-wider">
                      {post.categoryLabel}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                      <span>{post.date}</span>
                      <span>•</span>
                      <span>{post.readTime}</span>
                    </div>
                  </div>

                  <Link to="/blogs/$slug" params={{ slug: post.slug }} className="mt-4 block">
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--foreground)] group-hover:text-[var(--accent-blue)] transition-colors leading-snug line-clamp-2">
                      {post.title}
                    </h3>
                  </Link>

                  <p className="mt-2 text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed line-clamp-2">
                    {post.subtitle}
                  </p>

                  <p className="mt-2 text-xs text-[var(--muted-foreground)] leading-relaxed line-clamp-3">
                    {post.summary}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--border)]">
                  <div className="flex flex-wrap items-center gap-1.5 mb-3.5">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)]"
                      >
                        #{tag}
                      </span>
                    ))}
                    {post.tags.length > 3 && (
                      <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                        +{post.tags.length - 3}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[var(--muted-foreground)]">
                      Architecture Log
                    </span>
                    <Link
                      to="/blogs/$slug"
                      params={{ slug: post.slug }}
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--accent-blue)] hover:opacity-80 group-hover:translate-x-0.5 transition-all"
                    >
                      Read Field Note <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      )}

      {/* Empty State */}
      {filteredPosts.length === 0 && (
        <div className="mt-12 paper-card rounded-2xl p-12 text-center">
          <h3 className="text-base font-semibold text-[var(--foreground)]">
            No field notes matched
          </h3>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Try adjusting your search query or clear the selected category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              handleSearchChange("");
            }}
            className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Newsletter Box */}
      <Reveal>
        <div className="mt-12 sm:mt-16 paper-card relative rounded-2xl p-6 sm:p-8">
          <PixelCorners />
          <div className="grid gap-6 md:grid-cols-12 items-center">
            <div className="md:col-span-7">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
                Engineering Dispatch
              </span>
              <h3 className="mt-1.5 text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight">
                Get Raw Production Post-Mortems in Your Inbox
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed max-w-xl">
                I write about Linux kernel recoveries, distributed Redis singleflight deduplication,
                and zero-day security incident responses as they happen across SubsDrop,
                QuickMation, and MoneTrix. Strictly technical post-mortems with zero spam.
              </p>
            </div>

            <div className="md:col-span-5">
              {newsletterSubscribed ? (
                <div className="rounded-xl border border-[var(--status-emerald)]/30 bg-[var(--status-emerald-soft)] p-4 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-[var(--status-emerald)]" />
                  <p className="mt-1.5 text-xs font-semibold text-[var(--status-emerald)]">
                    You are on the dispatch list!
                  </p>
                  <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                    Next post-mortem will be sent directly to your inbox.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      required
                      placeholder="engineer@company.com"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs font-mono text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent-blue)] focus:bg-[var(--surface)] focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={isSubscribing}
                      className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] hover:opacity-90 transition-opacity shrink-0 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />{" "}
                      {isSubscribing ? "Subscribing..." : "Subscribe"}
                    </button>
                  </div>
                  <p className="text-[11px] font-mono text-[var(--muted-foreground)]">
                    Zero marketing fluff. Unsubscribe at any time with one click.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
