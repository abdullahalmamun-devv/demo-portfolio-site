import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Github, Linkedin, Mail } from "lucide-react";
import { PixelCorners, PixelMonogram } from "../components/PixelMonogram";
import { PixelGridCanvas } from "../components/PixelGridCanvas";
import { ThemeToggle } from "../components/ThemeToggle";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Abdullah Al Mamun — Senior Node.js & Full-Stack Developer for Hire" },
      {
        name: "description",
        content:
          "Senior full-stack engineer & founder of 4 live platforms. Hire me for Node.js/Next.js architecture, server-side tracking (CAPI/sGTM), payment systems & AI automation.",
      },
      {
        property: "og:title",
        content: "Abdullah Al Mamun — Senior Node.js & Full-Stack Developer for Hire",
      },
      {
        property: "og:description",
        content:
          "Senior full-stack engineer & founder of 4 live platforms. Hire me for Node.js/Next.js architecture, server-side tracking, payment systems & AI automation.",
      },
      { property: "og:url", content: "https://iamabdullah.dev/" },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: "https://iamabdullah.dev/og-image.png" },
      { property: "og:image:secure_url", content: "https://iamabdullah.dev/og-image.png" },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Abdullah Al Mamun — Senior Node.js & Full-Stack Developer for Hire",
      },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "Abdullah Al Mamun — Senior Node.js & Full-Stack Developer for Hire",
      },
      {
        name: "twitter:description",
        content:
          "Senior full-stack engineer & founder of 4 live platforms. Hire me for Node.js/Next.js architecture, server-side tracking, payment systems & AI automation.",
      },
      { name: "twitter:image", content: "https://iamabdullah.dev/og-image.png" },
    ],
    links: [{ rel: "canonical", href: "https://iamabdullah.dev/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            mainEntity: {
              "@type": "Person",
              name: "Abdullah Al Mamun",
              url: "https://iamabdullah.dev",
              jobTitle: "Senior Full-Stack Developer & Tech Founder",
              description:
                "Senior full-stack engineer & founder of 4 live platforms. Specializing in Node.js/Next.js architecture, server-side tracking, payment systems & AI automation.",
              image: "https://iamabdullah.dev/icon_site_match_1024.png",
              sameAs: [
                "https://github.com/abdullahalmamun-devv",
                "https://www.linkedin.com/in/abdullah-al-mamun-b07295329/",
              ],
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Professional Services by Abdullah Al Mamun",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                item: {
                  "@type": "Service",
                  name: "Full-Stack Web Development",
                  description:
                    "Production-grade Node.js, Next.js, and React application architecture with Redis caching, MongoDB optimization, and Docker containerization.",
                  provider: {
                    "@type": "Person",
                    name: "Abdullah Al Mamun",
                    url: "https://iamabdullah.dev",
                  },
                  serviceType: "Web Development",
                },
              },
              {
                "@type": "ListItem",
                position: 2,
                item: {
                  "@type": "Service",
                  name: "Server-Side Tracking & Analytics",
                  description:
                    "Meta CAPI, sGTM, and GA4 server-side implementation with event deduplication and ad-blocker bypass for accurate e-commerce attribution.",
                  provider: {
                    "@type": "Person",
                    name: "Abdullah Al Mamun",
                    url: "https://iamabdullah.dev",
                  },
                  serviceType: "Marketing Technology",
                },
              },
              {
                "@type": "ListItem",
                position: 3,
                item: {
                  "@type": "Service",
                  name: "Enterprise AI & Python Automation",
                  description:
                    "Python automation engines, Telegram bots, headless browser automation (Playwright/Selenium), custom omnichannel AI chatbots, and self-hosted n8n deployments.",
                  provider: {
                    "@type": "Person",
                    name: "Abdullah Al Mamun",
                    url: "https://iamabdullah.dev",
                  },
                  serviceType: "AI & Automation",
                },
              },
              {
                "@type": "ListItem",
                position: 4,
                item: {
                  "@type": "Service",
                  name: "VPS Security & Infrastructure Hardening",
                  description:
                    "Linux server hardening, UFW firewall configuration, MongoDB air-gapping, incident response, and Docker container isolation.",
                  provider: {
                    "@type": "Person",
                    name: "Abdullah Al Mamun",
                    url: "https://iamabdullah.dev",
                  },
                  serviceType: "DevOps & Security",
                },
              },
              {
                "@type": "ListItem",
                position: 5,
                item: {
                  "@type": "Service",
                  name: "Payment Gateway Integration",
                  description:
                    "Multi-rail FinTech payment systems with Stripe, SSLCommerz, EPS, bKash, Nagad, UddoktaPay, and international card processing with HMAC webhook verification.",
                  provider: {
                    "@type": "Person",
                    name: "Abdullah Al Mamun",
                    url: "https://iamabdullah.dev",
                  },
                  serviceType: "FinTech Development",
                },
              },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: "https://iamabdullah.dev/" },
            ],
          },
        ]),
      },
    ],
  }),
  component: HomePage,
});

const bioLinkClass =
  "text-[var(--foreground)] font-medium underline decoration-[var(--border-strong)] underline-offset-4 hover:decoration-[var(--foreground)] transition-colors";

const secondaryNavLinks = [
  { to: "/ventures", label: "Ventures" },
  { to: "/case-studies", label: "Case Studies" },
  { to: "/blogs", label: "Articles" },
  { to: "/tools", label: "Tools" },
  { to: "/skills", label: "Skills" },
] as const;

const socialLinkClass =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/60 text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)]";

const ETHIC_TEXT = "Zero bloat · Full ownership · Ship what survives production";

function EthicTypewriter({ text }: { text: string }) {
  const [charCount, setCharCount] = useState(text.length);
  const [showCaret, setShowCaret] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    setCharCount(0);
    setShowCaret(true);

    let intervalId: number | undefined;
    const startTimer = window.setTimeout(() => {
      let current = 0;
      intervalId = window.setInterval(() => {
        current += 1;
        setCharCount(current);
        if (current >= text.length) {
          window.clearInterval(intervalId);
          setShowCaret(false);
        }
      }, 11);
    }, 280);

    return () => {
      window.clearTimeout(startTimer);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, [text]);

  return (
    <span className="relative inline-block text-[var(--foreground)]">
      <span className="invisible select-none" aria-hidden="true">
        {text}
      </span>
      <span className="absolute inset-0">
        {text.slice(0, charCount)}
        <span aria-hidden="true" className="relative inline-block h-[12px] w-0 align-[-1.5px]">
          <span
            className={`absolute left-[2px] top-0 h-[12px] w-[2px] bg-[var(--accent-blue)] transition-opacity duration-200 ${
              showCaret ? "opacity-100" : "opacity-0"
            }`}
          />
        </span>
      </span>
    </span>
  );
}

function HomePage() {
  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <PixelGridCanvas />

      <article className="paper-card relative z-10 w-full max-w-[760px] rounded-2xl px-6 py-7 sm:px-11 sm:py-9 transition-colors">
        <PixelCorners inset="12px" />

        {/* Row 1 — Identity & Theme Toggle */}
        <div
          className="ink-unfold flex items-start justify-between gap-4"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-14 w-14 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--foreground)] shrink-0">
              <PixelMonogram size={30} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--foreground)] leading-snug">
                Abdullah Al Mamun
              </h1>
              <p className="font-mono text-xs sm:text-[13px] text-[var(--muted-foreground)] mt-0.5">
                Systems Architect &amp; Founder
              </p>
            </div>
          </div>
          <ThemeToggle className="h-9 w-9 shrink-0" />
        </div>

        {/* Row 2 — Live Status Micro-Line */}
        <div className="ink-unfold mt-6 flex items-center gap-2" style={{ animationDelay: "90ms" }}>
          <span
            className="h-2 w-2 rounded-full bg-[var(--status-live)] shrink-0"
            aria-hidden="true"
          />
          <span className="font-mono text-xs text-[var(--muted-foreground)] tabular-nums">
            Dhaka, UTC+6 · Operating 4 live platforms
          </span>
        </div>

        {/* Row 3 — Crisp Editorial Bio */}
        <p
          className="ink-unfold mt-4 text-sm sm:text-[15.5px] leading-[1.7] text-[var(--foreground-secondary)]"
          style={{ animationDelay: "170ms" }}
        >
          I architect resilient Node.js &amp; Python backends, multi-tier Redis systems, payment
          rails, and custom AI automation. Founder of{" "}
          <a
            href="https://subsdrop.com"
            target="_blank"
            rel="noopener noreferrer"
            className={bioLinkClass}
          >
            SubsDrop
          </a>
          , co-founder of{" "}
          <a
            href="https://quickmation.online"
            target="_blank"
            rel="noopener noreferrer"
            className={bioLinkClass}
          >
            QuickMation
          </a>
          , and builder of{" "}
          <a
            href="https://www.protrainerit.com"
            target="_blank"
            rel="noopener noreferrer"
            className={bioLinkClass}
          >
            Pro Trainer IT
          </a>{" "}
          &amp;{" "}
          <a
            href="https://www.monetrix.shop"
            target="_blank"
            rel="noopener noreferrer"
            className={bioLinkClass}
          >
            MoneTrix
          </a>
          .
        </p>

        {/* Row 4 — Work Ethic Strip */}
        <div
          className="ink-unfold mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 font-mono text-xs flex flex-wrap items-center gap-x-3 gap-y-1"
          style={{ animationDelay: "250ms" }}
        >
          <span className="text-[var(--muted-foreground)] shrink-0">ETHIC //</span>
          <EthicTypewriter text={ETHIC_TEXT} />
        </div>

        {/* Row 5 — Clean Navigation Buttons */}
        <nav
          aria-label="Primary Sections"
          className="ink-unfold border-t border-[var(--border)] mt-6 pt-5 flex flex-wrap items-center justify-between gap-2.5"
          style={{ animationDelay: "340ms" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {secondaryNavLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs sm:text-[13px] font-medium text-[var(--foreground)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)] transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--primary)] bg-[var(--primary)] px-4 py-2 text-xs sm:text-[13px] font-semibold text-[var(--primary-foreground)] hover:opacity-90 transition-opacity"
          >
            Contact
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        </nav>

        {/* Row 6 — Social Icon Row & Domain Stamp */}
        <div
          className="ink-unfold border-t border-[var(--border)] mt-6 pt-5 flex items-center justify-between gap-3"
          style={{ animationDelay: "420ms" }}
        >
          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/abdullahalmamun-devv"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              title="GitHub"
              className={socialLinkClass}
            >
              <Github className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </a>
            <a
              href="https://www.linkedin.com/in/abdullah-al-mamun-b07295329/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              title="LinkedIn"
              className={socialLinkClass}
            >
              <Linkedin className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </a>
            <a
              href="mailto:hello@iamabdullah.dev"
              aria-label="Email"
              title="Email"
              className={socialLinkClass}
            >
              <Mail className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </a>
          </div>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">iamabdullah.dev</span>
        </div>
      </article>
    </div>
  );
}
