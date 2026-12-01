import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  FileImage,
  Lock,
  Mail,
  Radio,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Terminal,
  Layers,
} from "lucide-react";
import { SectionHeader } from "../components/SectionHeader";
import { Reveal } from "../components/Reveal";
import { CodeBlock } from "../components/CodeBlock";
import { PixelCorners } from "../components/PixelMonogram";
import { ToolsSkeleton } from "../components/PageSkeletons";
import { absUrl, SITE_NAME, SITE_URL } from "../lib/seo";

const TOOLS_TITLE = "Developer Tools & Open-Source Utilities — Abdullah Al Mamun";
const TOOLS_DESCRIPTION =
  "Production utilities by Abdullah Al Mamun: Rectify client-side document scanner & multi-page PDF studio, Raster bulk PDF to JPG/PNG/WebP converter, TempMail (<28KB disposable inbox), EnvLink encrypted .env sharing CLI, and interactive Meta CAPI SHA-256 PII normalizer.";

const ENVLINK_SNIPPET = `# Encrypt & generate a short-lived transfer link
npx envlink create

# Decrypt & write .env locally with your passphrase
npx envlink install <unique-id>`;

const DEFAULT_EMAIL = "founder@subsdrop.com";
const DEFAULT_PHONE = "+880 1711-000000";
const DEFAULT_ORDER_ID = "ORD-2026-8491";

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D+/g, "");
}

function normalizeOrderId(raw: string): string {
  return raw.trim();
}

export const Route = createFileRoute("/tools/")({
  head: () => ({
    meta: [
      { title: TOOLS_TITLE },
      { name: "description", content: TOOLS_DESCRIPTION },
      { property: "og:title", content: TOOLS_TITLE },
      { property: "og:description", content: TOOLS_DESCRIPTION },
      { property: "og:url", content: absUrl("/tools") },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: absUrl("/og-image.png") },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: TOOLS_TITLE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TOOLS_TITLE },
      { name: "twitter:description", content: TOOLS_DESCRIPTION },
      { name: "twitter:image", content: absUrl("/og-image.png") },
    ],
    links: [{ rel: "canonical", href: absUrl("/tools") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
              { "@type": "ListItem", position: 2, name: "Tools", item: absUrl("/tools") },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: TOOLS_TITLE,
            description: TOOLS_DESCRIPTION,
            url: absUrl("/tools"),
            author: {
              "@type": "Person",
              name: SITE_NAME,
              url: SITE_URL,
            },
            hasPart: [
              {
                "@type": "WebApplication",
                name: "Rectify — Client-Side Document Scanner & Multi-Page PDF Studio",
                applicationCategory: "UtilitiesApplication",
                operatingSystem: "Web",
                url: absUrl("/tools/rectify"),
                description:
                  "100% browser-private document scanner for automatic perspective straightening, shadow cleanup, multi-page A4 PDF creation, under-100 KB / 300 KB file-size optimization, ink signatures & privacy redaction, and two-sided ID card A4 sheets.",
              },
              {
                "@type": "WebApplication",
                name: "Raster — Bulk PDF to JPG, PNG & WebP Converter",
                applicationCategory: "UtilitiesApplication",
                operatingSystem: "Web",
                url: absUrl("/tools/pdf-to-image"),
                description:
                  "100% browser-local single and bulk PDF to JPG, PNG, and WebP converter up to 300 DPI with page range selection, under-100 KB per-image compression, transparent PNG support, password-protected PDF unlocking, and organized ZIP archives.",
              },
              {
                "@type": "SoftwareApplication",
                name: "TempMail (temp.subsdrop.com)",
                applicationCategory: "DeveloperApplication",
                operatingSystem: "Web",
                url: "https://temp.subsdrop.com",
                description:
                  "Ultra-lightweight (<28KB gzip) disposable inbox with custom DNS MX routing, 5s non-blocking polling, and REST API documentation.",
              },
              {
                "@type": "SoftwareApplication",
                name: "EnvLink CLI",
                applicationCategory: "DeveloperApplication",
                operatingSystem: "Cross-Platform",
                url: "https://www.npmjs.com/package/envlink",
                description:
                  "Client-side AES-256-GCM encrypted .env sharing CLI with mandatory passphrase and ephemeral expiration.",
              },
              {
                "@type": "WebApplication",
                name: "Meta CAPI SHA-256 PII Normalizer & event_id Generator",
                applicationCategory: "DeveloperApplication",
                operatingSystem: "Web",
                url: `${absUrl("/tools")}#meta-capi-normalizer`,
                description:
                  "100% client-side Web Crypto API utility for normalizing and SHA-256 hashing Meta Conversions API user_data fields and generating deterministic event_id values.",
              },
            ],
          },
        ]),
      },
    ],
  }),
  pendingComponent: ToolsSkeleton,
  component: ToolsPage,
});

function MetaCapiNormalizer() {
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [phone, setPhone] = useState(DEFAULT_PHONE);
  const [orderId, setOrderId] = useState(DEFAULT_ORDER_ID);

  const [emailHash, setEmailHash] = useState<string | null>(null);
  const [phoneHash, setPhoneHash] = useState<string | null>(null);
  const [cryptoError, setCryptoError] = useState<string | null>(null);

  const normalizedEmail = useMemo(() => normalizeEmail(email), [email]);
  const normalizedPhone = useMemo(() => normalizePhone(phone), [phone]);
  const normalizedOrderId = useMemo(() => normalizeOrderId(orderId), [orderId]);
  const eventId = normalizedOrderId ? `purchase_${normalizedOrderId}` : "";

  useEffect(() => {
    let cancelled = false;

    async function computeHashes() {
      if (typeof crypto === "undefined" || !crypto.subtle) {
        if (!cancelled) {
          setCryptoError("Web Crypto API requires a secure browser context (HTTPS or localhost).");
          setEmailHash(null);
          setPhoneHash(null);
        }
        return;
      }

      try {
        const [nextEmailHash, nextPhoneHash] = await Promise.all([
          normalizedEmail ? sha256Hex(normalizedEmail) : Promise.resolve(null),
          normalizedPhone ? sha256Hex(normalizedPhone) : Promise.resolve(null),
        ]);

        if (!cancelled) {
          setCryptoError(null);
          setEmailHash(nextEmailHash);
          setPhoneHash(nextPhoneHash);
        }
      } catch {
        if (!cancelled) {
          setCryptoError("Unable to compute SHA-256 digest in this browser context.");
        }
      }
    }

    void computeHashes();

    return () => {
      cancelled = true;
    };
  }, [normalizedEmail, normalizedPhone]);

  const payloadJson = useMemo(() => {
    const userData: Record<string, string[]> = {};
    if (emailHash) {
      userData.em = [emailHash];
    }
    if (phoneHash) {
      userData.ph = [phoneHash];
    }

    const payload: Record<string, unknown> = {
      event_name: "Purchase",
      event_id: eventId || "purchase_<order_id>",
      action_source: "website",
      user_data: userData,
    };

    return JSON.stringify(payload, null, 2);
  }, [eventId, emailHash, phoneHash]);

  const handleReset = () => {
    setEmail(DEFAULT_EMAIL);
    setPhone(DEFAULT_PHONE);
    setOrderId(DEFAULT_ORDER_ID);
  };

  const handleClear = () => {
    setEmail("");
    setPhone("");
    setOrderId("");
  };

  return (
    <section
      id="meta-capi-normalizer"
      aria-labelledby="meta-capi-heading"
      className="paper-card relative rounded-2xl p-5 sm:p-8"
    >
      <PixelCorners inset="10px" />
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
              Interactive Utility
            </span>
          </div>
          <h2
            id="meta-capi-heading"
            className="mt-2 text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl"
          >
            Meta CAPI SHA-256 PII Normalizer &amp;{" "}
            <code className="font-mono text-[var(--accent-blue)]">event_id</code> Generator
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            Normalize customer identifiers per Meta Conversions API specifications, hash them with
            SHA-256, and produce a deterministic deduplication key for browser Pixel + sGTM parity.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 font-mono text-xs text-[var(--foreground-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Sample
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1.5 font-mono text-xs text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 font-mono text-[11px] text-[var(--muted-foreground)]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--status-live)]" aria-hidden />
        <span>
          Runs 100% locally in your browser via Web Crypto API — no data leaves your device
        </span>
      </div>

      {cryptoError ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[var(--status-amber)]/30 bg-[var(--status-amber-soft)] px-4 py-3 font-mono text-xs text-[var(--status-amber)]"
        >
          {cryptoError}
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label
              htmlFor="capi-email"
              className="block font-mono text-xs font-medium text-[var(--foreground-secondary)]"
            >
              Email Address <span className="text-[var(--muted-foreground)]">(user_data.em)</span>
            </label>
            <input
              id="capi-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="customer@domain.com"
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--muted-foreground)]">
              Normalized (trim + lowercase):{" "}
              <span className="text-[var(--foreground-secondary)]">{normalizedEmail || "—"}</span>
            </p>
          </div>

          <div>
            <label
              htmlFor="capi-phone"
              className="block font-mono text-xs font-medium text-[var(--foreground-secondary)]"
            >
              Phone Number <span className="text-[var(--muted-foreground)]">(user_data.ph)</span>
            </label>
            <input
              id="capi-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1711-000000"
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--muted-foreground)]">
              Normalized (digits only):{" "}
              <span className="text-[var(--foreground-secondary)]">{normalizedPhone || "—"}</span>
            </p>
          </div>

          <div>
            <label
              htmlFor="capi-order-id"
              className="block font-mono text-xs font-medium text-[var(--foreground-secondary)]"
            >
              Order ID <span className="text-[var(--muted-foreground)]">(event_id seed)</span>
            </label>
            <input
              id="capi-order-id"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="ORD-2026-8491"
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--muted-foreground)]">
              Deterministic <code className="text-[var(--foreground-secondary)]">event_id</code>:{" "}
              <span className="text-[var(--foreground-secondary)]">{eventId || "—"}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <CodeBlock
            code={payloadJson}
            language="json"
            filename="meta-capi-payload.json"
            className="h-full"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
          Pass the exact same <code className="text-[var(--foreground-secondary)]">event_id</code>{" "}
          to both browser{" "}
          <code className="text-[var(--foreground-secondary)]">fbq(&quot;track&quot;, ...)</code>{" "}
          and your server-side CAPI endpoint.
        </p>
        <Link
          to="/blogs/$slug"
          params={{ slug: "engineering-server-side-meta-capi-sgtm-tracking" }}
          className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-blue)] transition-colors hover:underline underline-offset-4"
        >
          Read the Meta CAPI &amp; sGTM Architecture Guide
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

function ToolsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-16">
      <SectionHeader
        eyebrow="Developer Utilities"
        title="Open-Source Tools & Production Utilities"
        description="Lightweight utilities and workflows built to solve real operational friction across our live platforms — zero bloat, zero trackers."
      />

      {/* Featured Production Tools Grid */}
      <div className="mt-8 grid gap-6 sm:mt-12 lg:grid-cols-2">
        {/* Rectify — Full-Width Featured Studio Card */}
        <Reveal className="lg:col-span-2">
          <article className="paper-card relative flex flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[var(--border-strong)] sm:p-7">
            <PixelCorners inset="10px" />
            <div>
              <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)]">
                    <ScanLine className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden />
                    <span>CLIENT-SIDE DOCUMENT SCANNER</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
                    Rectify
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]" aria-hidden />
                  100% On-Device · Free
                </span>
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <p className="text-sm leading-relaxed text-[var(--foreground-secondary)]">
                    Turn skewed phone photos into crisp, ready-to-submit scans right in your
                    browser. Automatically straighten perspective, clean up harsh shadows, combine
                    pages into multi-page A4 PDFs, hit strict under-100 KB or 300 KB portal limits,
                    add ink signatures or redact sensitive fields, and stitch two-sided ID cards
                    onto a single printable A4 sheet — processed privately on your device with zero
                    uploads.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {[
                      "Multi-Page PDF",
                      "Under 100 KB Optimizer",
                      "Sign & Redact",
                      "ID Card A4 Sheet",
                      "100% Browser Private",
                    ].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 font-mono text-xs lg:col-span-5">
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Processing</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">100% On-Device</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Export</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">PDF · WebP · JPEG · PNG</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Privacy</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">Zero Server Uploads</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Cost</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">Free · No Watermark</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <Link
                to="/tools/rectify"
                className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
              >
                Open Rectify Studio
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                Route: /tools/rectify · PDF / WebP / JPEG / PNG / ZIP
              </span>
            </div>
          </article>
        </Reveal>

        {/* Raster — Full-Width Featured Studio Card */}
        <Reveal delay={0.03} className="lg:col-span-2">
          <article className="paper-card relative flex flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[var(--border-strong)] sm:p-7">
            <PixelCorners inset="10px" />
            <div>
              <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)]">
                    <FileImage className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden />
                    <span>BULK PDF TO IMAGE CONVERTER</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl">
                    Raster
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]" aria-hidden />
                  100% On-Device · Free
                </span>
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <p className="text-sm leading-relaxed text-[var(--foreground-secondary)]">
                    Convert single or bulk multi-PDF batches into crisp JPG, PNG, or WebP images up
                    to 300 DPI directly inside your browser. Pick exact pages with visual thumbnails
                    or range syntax, keep PNG backgrounds transparent, cap every image under 100 KB
                    for strict upload portals, unlock password-protected PDFs locally, and download
                    organized ZIP archives — with zero server uploads.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {[
                      "Bulk Multi-PDF",
                      "JPG · PNG · WebP",
                      "Up to 300 DPI",
                      "Under 100 KB Cap",
                      "Organized ZIP",
                    ].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 font-mono text-xs lg:col-span-5">
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Processing</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">100% On-Device</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Output</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">JPG · PNG · WebP · ZIP</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Privacy</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">Zero Server Uploads</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Cost</dt>
                    <dd className="mt-0.5 text-[var(--foreground)]">Free · No Watermark</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <Link
                to="/tools/pdf-to-image"
                className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
              >
                Open Raster Studio
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                Route: /tools/pdf-to-image · JPG / PNG / WebP / ZIP
              </span>
            </div>
          </article>
        </Reveal>

        {/* TempMail */}
        <Reveal className="h-full">
          <article className="paper-card relative flex h-full flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[var(--border-strong)] sm:p-7">
            <PixelCorners inset="10px" />
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                    <Mail className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden />
                    <span>temp.subsdrop.com</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[var(--foreground)]">
                    TempMail
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]" aria-hidden />
                  Live
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Ultra-lightweight (&lt;28KB gzip) disposable inbox built for high-speed QA, signup
                testing, and throwaway verification flows. Powered by custom DNS MX routing (
                <code className="font-mono text-xs text-[var(--foreground)]">
                  smtp.catchmail.io
                </code>
                , Priority 10), 5s non-blocking polling, and an open REST API reference.
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 font-mono text-xs">
                <div>
                  <dt className="text-[var(--muted-foreground)]">Bundle Size</dt>
                  <dd className="mt-0.5 text-[var(--foreground)]">24.8 KB gzipped</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">MX Ingress</dt>
                  <dd className="mt-0.5 text-[var(--foreground)]">smtp.catchmail.io (P10)</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">Inbox Sync</dt>
                  <dd className="mt-0.5 text-[var(--foreground)]">5s non-blocking poll</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">Integration</dt>
                  <dd className="mt-0.5 text-[var(--foreground)]">REST API + Docs</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                {["Vanilla ES6+", "Vite 8", "DNS MX", "24.8 KB"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://temp.subsdrop.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                  Open temp.subsdrop.com
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
                <a
                  href="https://github.com/abdullahalmamun-devv/tempmail-site"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                  GitHub Source
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>

              <Link
                to="/blogs/$slug"
                params={{ slug: "architecting-ultra-lightweight-disposable-email-platform-28kb" }}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-blue)] transition-colors hover:underline underline-offset-4"
              >
                Read Architecture Note: 28KB Disposable Email Engine
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </article>
        </Reveal>

        {/* EnvLink CLI */}
        <Reveal delay={0.05} className="h-full">
          <article className="paper-card relative flex h-full flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[var(--border-strong)] sm:p-7">
            <PixelCorners inset="10px" />
            <div>
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                    <Terminal className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden />
                    <span>npx envlink</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[var(--foreground)]">
                    EnvLink CLI
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--foreground-secondary)]">
                  <Lock className="h-3 w-3 text-[var(--accent-blue)]" aria-hidden />
                  AES-256-GCM
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-secondary)]">
                Client-side AES-256-GCM encrypted{" "}
                <code className="font-mono text-xs text-[var(--foreground)]">.env</code> file
                sharing workflow with mandatory passphrase protection and ephemeral expiration —
                zero account setup, zero plaintext secrets left in Slack or email threads.
              </p>

              <div className="mt-4">
                <CodeBlock code={ENVLINK_SNIPPET} language="bash" filename="envlink-workflow.sh" />
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://www.npmjs.com/package/envlink"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                  NPM Package
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
                <a
                  href="https://github.com/AbabilCore/envlink"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                >
                  GitHub Repo
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>

              <Link
                to="/blogs/$slug"
                params={{ slug: "stop-sharing-env-files-inboxes-envlink-guide" }}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-blue)] transition-colors hover:underline underline-offset-4"
              >
                Read Guide: Stop Sharing .env Files in Inboxes
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </article>
        </Reveal>
      </div>

      {/* SubsDrop Ecosystem Utilities */}
      <Reveal delay={0.1} className="mt-8 sm:mt-10">
        <section aria-labelledby="ecosystem-utilities-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="ecosystem-utilities-heading"
              className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              SubsDrop Ecosystem Utilities
            </h2>
            <Link
              to="/ventures"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
            >
              All ventures
              <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <a
              href="https://tv.subsdrop.com"
              target="_blank"
              rel="noopener noreferrer"
              className="paper-card group flex items-start justify-between gap-4 rounded-xl p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                  <Radio className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden />
                  <span>Live Streaming Ingress</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-[var(--foreground)] transition-colors group-hover:text-[var(--accent-blue)]">
                  tv.subsdrop.com
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  Live TV streaming ingress engineered for low-latency channel switching and
                  lightweight browser playback across desktop and mobile networks.
                </p>
              </div>
              <ArrowUpRight
                className="mt-1 h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-colors group-hover:text-[var(--foreground)]"
                aria-hidden
              />
            </a>

            <a
              href="https://subsdrop.com"
              target="_blank"
              rel="noopener noreferrer"
              className="paper-card group flex items-start justify-between gap-4 rounded-xl p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden />
                  <span>Digital Tools Hub &amp; R2 CDN</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-[var(--foreground)] transition-colors group-hover:text-[var(--accent-blue)]">
                  subsdrop.com
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
                  25+ digital tools hub backed by automated credential delivery, multi-rail payment
                  reconciliation, and a dedicated Cloudflare R2 media CDN.
                </p>
              </div>
              <ArrowUpRight
                className="mt-1 h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-colors group-hover:text-[var(--foreground)]"
                aria-hidden
              />
            </a>
          </div>
        </section>
      </Reveal>

      {/* Interactive Meta CAPI Utility */}
      <Reveal delay={0.1} className="mt-10 sm:mt-14">
        <MetaCapiNormalizer />
      </Reveal>
    </div>
  );
}
