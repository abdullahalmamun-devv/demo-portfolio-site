import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SectionHeader } from "../components/SectionHeader";
import { TechChip } from "../components/TechChip";
import { Reveal } from "../components/Reveal";
import { CodeBlock } from "../components/CodeBlock";
import { ArchitectureDiagram } from "../components/ArchitectureDiagram";
import { PixelCorners } from "../components/PixelMonogram";
import { CaseStudiesSkeleton } from "../components/PageSkeletons";
import { SITE_URL, absUrl } from "../lib/seo";

export const Route = createFileRoute("/case-studies")({
  head: () => ({
    meta: [
      { title: "Production Case Studies — Systems Architecture & Engineering Logs" },
      {
        name: "description",
        content:
          "Production engineering case studies: zero-day CVE recovery, Redis caching at 22ms P99, air-gapped MongoDB, server-side CAPI tracking, Python automation engines, and 28KB email infra.",
      },
      {
        name: "keywords",
        content:
          "production engineering case studies, systems architecture, cve incident response, redis caching singleflight, mongodb ufw security, meta capi tracking",
      },
      { name: "author", content: "Abdullah Al Mamun" },
      {
        property: "og:title",
        content: "Production Case Studies — Systems Architecture & Engineering Logs",
      },
      {
        property: "og:description",
        content:
          "Production engineering case studies: zero-day CVE recovery, Redis caching at 22ms P99, air-gapped MongoDB, server-side CAPI tracking, Python automation engines, and 28KB email infra.",
      },
      { property: "og:url", content: absUrl("/case-studies") },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: absUrl("/og-image.png") },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Production Case Studies — Systems Architecture & Engineering Logs",
      },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "Production Case Studies — Systems Architecture & Engineering Logs",
      },
      {
        name: "twitter:description",
        content:
          "Production engineering case studies: zero-day CVE recovery, Redis caching at 22ms P99, air-gapped MongoDB, server-side CAPI tracking, Python automation engines, and 28KB email infra.",
      },
      { name: "twitter:image", content: absUrl("/og-image.png") },
    ],
    links: [{ rel: "canonical", href: absUrl("/case-studies") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Production Case Studies",
            description:
              "Real production engineering: zero-day CVE recovery, Redis caching at 22ms P99, air-gapped MongoDB, server-side CAPI tracking, Python automation engines, and 28KB email infra.",
            url: absUrl("/case-studies"),
            author: {
              "@type": "Person",
              name: "Abdullah Al Mamun",
              url: SITE_URL,
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
              {
                "@type": "ListItem",
                position: 2,
                name: "Case Studies",
                item: absUrl("/case-studies"),
              },
            ],
          },
        ]),
      },
    ],
  }),
  pendingComponent: CaseStudiesSkeleton,
  component: CaseStudiesPage,
});

type Category = "all" | "security" | "infra" | "automation" | "tracking" | "tools";

interface CaseStudyLink {
  label: string;
  url: string;
  isPrimary?: boolean;
}

interface CaseStudy {
  id: string;
  category: Category;
  codeBadge: string;
  title: string;
  subtitle: string;
  problem: string;
  solution: string;
  telemetry: { label: string; value: string; change: string }[];
  stack: string[];
  codeSnippet: string;
  links?: CaseStudyLink[];
  blogSlug?: string;
}

const caseStudies: CaseStudy[] = [
  {
    id: "cve-react2shell-postmortem",
    blogSlug: "surviving-react2shell-cve-2025-55182-vps-recovery",
    category: "security",
    codeBadge: "Incident Post-Mortem • CVE-2025-55182",
    title: "Surviving a Zero-Day React2Shell Attack & 100% CPU Recovery Under Live Traffic",
    subtitle:
      "Regaining root control, purging malware persistence, and restoring Pro Trainer IT & SubsDrop with zero data loss.",
    problem:
      "Our production Linux VPS suddenly became unresponsive with CPU, RAM, and disk I/O pinned at 100% (normal baseline is 15-20%). Even standard SSH logins were hanging. At the time, both Pro Trainer IT and SubsDrop were co-located on this host. With hundreds of active students trying to stream classes and customers attempting checkout on SubsDrop, furious error tickets flooded in. Our core services were completely suffocating.",
    solution:
      "Accessed the server via out-of-band VNC rescue console. Through process inspection and socket analysis, discovered an active Remote Code Execution (RCE) intrusion via the React2Shell vulnerability (CVE-2025-55182) that had spawned an unauthorized cryptominer and hidden persistence scripts in /tmp and cron. Killed malicious process trees, removed unauthorized cronjobs and root SSH keys, patched vulnerable packages, isolated SubsDrop and Pro Trainer IT into separate Docker containers with strict CPU/memory limits, hardened the UFW firewall, and brought both production services back online with zero database loss.",
    telemetry: [
      { label: "Data Loss", value: "0 bytes", change: "100% integrity" },
      { label: "Recovery Time", value: "< 45 mins", change: "From detection to live" },
      { label: "Post-Patch CPU", value: "14%", change: "Normalized baseline" },
      { label: "Persistence Cleared", value: "100%", change: "Cron + sockets + binaries" },
    ],
    stack: [
      "Linux VPS (Ubuntu)",
      "VNC Console",
      "Bash",
      "Docker Container Limits",
      "UFW Firewall",
      "PM2",
    ],
    codeSnippet: `#!/usr/bin/env bash
# Production Incident Response & Process Isolation Script
# 1. Inspect top resource-consuming processes and abnormal socket connections
ps aux --sort=-%cpu | head -n 10
ss -tulpn | grep -E ':(4444|6666|3333|8080)'

# 2. Terminate rogue miner/exploit process tree immediately
kill -9 $(pgrep -f "malicious_binary_name")
kill -9 $(pgrep -f "/tmp/.*shell")

# 3. Clean malicious crontabs and systemd timer persistence
crontab -r
rm -f /etc/cron.d/malware_* /var/spool/cron/crontabs/*
rm -rf /tmp/.miner* /dev/shm/.shell*

# 4. Enforce strict Docker container resource capping (prevent future host CPU freezes)
# docker-compose.prod.yml snippet:
# deploy:
#   resources:
#     limits:
#       cpus: '1.50'
#       memory: 2048M
#     reservations:
#       cpus: '0.25'
#       memory: 512M

# 5. Pin patched React / framework versions in package.json & lockfile
npm ci --omit=dev
docker compose -f docker-compose.prod.yml up -d --build`,
  },
  {
    id: "monetrix-vpc-proxy",
    blogSlug: "air-gapping-mongodb-production-ufw-payment-proxy",
    category: "security",
    codeBadge: "Security Architecture • VPC & Hardened Proxy",
    title: "Isolated Private Database Environment & Hardened Payment Proxy Gateway (MoneTrix)",
    subtitle:
      "Zero public database port exposure with application IP whitelisting and reverse proxy payment validation.",
    problem:
      "Digital product merchants face aggressive port scans, database injection attempts, and fraudulent payment callbacks. Leaving database ports exposed to 0.0.0.0 or allowing client browsers to interact directly with payment gateway webhook endpoints exposes the platform to catastrophic breach and fraudulent order crediting.",
    solution:
      "Architected an air-gapped database deployment for MoneTrix: MongoDB is bound strictly to private network interfaces with zero public IP routing. Implemented strict UFW/iptables firewall rules allowing inbound connections on port 27017 exclusively from our dedicated application server's static IP. Built a dedicated payment proxy layer that terminates client checkouts, cryptographically signs orders, validates incoming local MFS webhooks (UddoktaPay, IT Pay BD) with replay locks, and updates internal order state only after multi-factor signature verification.",
    telemetry: [
      { label: "Public DB Port Access", value: "0.0.0.0 BLOCKED", change: "UFW dropped" },
      { label: "Whitelisted Sources", value: "App Server Only", change: "Static IP bound" },
      { label: "Fraudulent Callbacks", value: "0 Accepted", change: "Proxy terminated" },
      { label: "Ledger Accuracy", value: "100%", change: "Zero discrepancies" },
    ],
    stack: [
      "Linux VPS",
      "UFW Firewall",
      "Private Subnet MongoDB",
      "Node.js Payment Proxy",
      "HMAC-SHA256",
    ],
    codeSnippet: `// 1. Linux Server Firewall Rule Configuration (Air-Gapping MongoDB)
# Deny all public traffic to MongoDB default port
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Whitelist ONLY dedicated Application Proxy Server IP (e.g. 192.168.1.100 or static public IP)
sudo ufw allow from 203.0.113.45 to any port 27017 proto tcp comment 'App Server Mongo Access'
sudo ufw enable

// 2. Hardened Payment Proxy Webhook Verifier (Node.js / Express)
export async function paymentProxyHandler(req: Request, res: Response) {
  const incomingSignature = req.headers["x-gateway-signature"] as string | undefined;
  if (!incomingSignature || !/^[a-f0-9]+$/i.test(incomingSignature)) {
    return res.status(401).json({ error: "Missing or malformed signature" });
  }
  const rawBody = req.body;

  // Cryptographic signature verification before any database interaction
  const expectedSignature = crypto
    .createHmac("sha256", process.env.PAYMENT_GATEWAY_SECRET!)
    .update(JSON.stringify(rawBody))
    .digest("hex");

  const incomingBuf = Buffer.from(incomingSignature, "hex");
  const expectedBuf = Buffer.from(expectedSignature, "hex");

  if (
    incomingBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(incomingBuf, expectedBuf)
  ) {
    logger.warn(\`Unauthorized payment proxy webhook from IP: \${req.ip}\`);
    return res.status(401).json({ error: "Invalid signature payload" });
  }

  // Forward sanitized event to private database worker via internal network
  await internalQueue.publish("payment.verified", {
    orderId: rawBody.order_id,
    amount: rawBody.amount,
    transactionId: rawBody.transaction_id,
  });

  return res.status(200).json({ received: true });
}`,
  },
  {
    id: "server-side-meta-capi",
    blogSlug: "engineering-server-side-meta-capi-sgtm-tracking",
    category: "tracking",
    codeBadge: "Marketing Infrastructure • Meta CAPI & sGTM",
    title: "Server-Side Tracking (sGTM & Meta CAPI) with 100% Event Deduplication",
    subtitle:
      "Bypassing iOS 14.5+ restrictions and ad-blockers for accurate e-commerce attribution and ROAS optimization.",
    problem:
      "Client-side tracking pixels (Meta Pixel, Google Analytics) lose 25-40% of conversion data due to Safari ITP, iOS 14.5+ privacy restrictions, and browser ad-blockers. Furthermore, sending both browser and server events without a proper deduplication architecture leads to double-counted conversions, inflated metrics, and corrupted ad optimization algorithms.",
    solution:
      "Implemented an enterprise server-side tracking architecture using a dedicated Google Tag Manager (sGTM) server container hosted on Stape. Built a custom e-commerce DataLayer capturing all funnel actions ('view_item', 'add_to_cart', 'begin_checkout', 'purchase'). Engineered a dual-stream tracking pipeline where client actions fire to browser pixel while simultaneously dispatching to sGTM and Meta Conversions API (CAPI). Built deterministic unique event_id generation ensuring Meta deduplicates browser and server hits with 100% precision.",
    telemetry: [
      { label: "Attribution Recovery", value: "+32%", change: "vs browser-only pixel" },
      { label: "Event Deduplication", value: "100%", change: "Unique event_id" },
      { label: "Ad-Blocker Bypass", value: "100%", change: "Server-to-Server CAPI" },
      { label: "Event Quality Score", value: "8.8 / 10", change: "Meta Event Manager" },
    ],
    stack: [
      "Server-Side GTM (sGTM)",
      "Stape.io",
      "Meta Conversions API (CAPI)",
      "GA4 DataLayer",
      "TypeScript",
    ],
    codeSnippet: `// Server-Side Meta CAPI Event Dispatcher with Event Deduplication
import crypto from "crypto";

interface PurchaseEventParams {
  orderId: string;
  amount: number;
  currency: string;
  email: string;
  phone?: string;
  clientIp: string;
  userAgent: string;
}

export async function dispatchServerSidePurchase(params: PurchaseEventParams) {
  // 1. Generate deterministic event_id shared between browser and server
  const eventId = \`purchase_\${params.orderId}\`;

  // 2. Hash user identifiers (SHA-256) per Meta privacy standards
  const hashedEmail = crypto.createHash("sha256").update(params.email.trim().toLowerCase()).digest("hex");
  const hashedPhone = params.phone 
    ? crypto.createHash("sha256").update(params.phone.replace(/[^0-9]/g, "")).digest("hex") 
    : undefined;

  // 3. Construct Meta Conversions API payload
  const capiPayload = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId, // Critical for Meta event deduplication
        event_source_url: \`https://www.monetrix.shop/checkout/success?order=\${params.orderId}\`,
        action_source: "website",
        user_data: {
          em: [hashedEmail],
          ph: hashedPhone ? [hashedPhone] : [],
          client_ip_address: params.clientIp,
          client_user_agent: params.userAgent,
        },
        custom_data: {
          currency: params.currency,
          value: params.amount,
          order_id: params.orderId,
        },
      },
    ],
  };

  // 4. Dispatch directly to sGTM container / Meta CAPI endpoint
  return await fetch(\`https://graph.facebook.com/v19.0/\${process.env.META_PIXEL_ID}/events?access_token=\${process.env.META_CAPI_TOKEN}\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(capiPayload),
  });
}`,
  },
  {
    id: "caching-fabric",
    blogSlug: "singleflight-redis-cache-stampede-prevention-nodejs",
    category: "infra",
    codeBadge: "High-Throughput Infra • Redis Tiered Cache",
    title: "Multi-Tiered Redis In-Memory Cache with Singleflight Request Coalescing",
    subtitle:
      "P99 latency reduction from 240ms to 22ms under concurrent catalog read load on SubsDrop.",
    problem:
      "When traffic spiked for popular tools (Canva Pro, ChatGPT Plus), thousands of users hit the product catalog endpoints simultaneously. A cold cache or expired TTL caused a classic 'cache stampede' where hundreds of identical queries hammered the database, spiking connection pools and slowing down the whole service.",
    solution:
      "Architected a two-tier caching fabric: an in-process LRU cache (L1, 15-second TTL) inside each Node.js process combined with a centralized Redis cluster (L2, 10-minute TTL). Implemented singleflight request coalescing so that during a cache miss, only one single database query executes while all concurrent requests wait on the same Promise.",
    telemetry: [
      { label: "P99 Read Latency", value: "< 22ms", change: "-90% reduction" },
      { label: "Cache Hit Ratio", value: "96.2%", change: "Catalog endpoints" },
      { label: "Database CPU Load", value: "-75%", change: "During peak traffic" },
      { label: "Cache Stampedes", value: "0", change: "Singleflight lock" },
    ],
    stack: ["Node.js", "ioredis 5.8", "MongoDB Replica Set", "LRU Cache", "Docker", "PM2"],
    codeSnippet: `// Request coalescing & tiered Redis cache pattern
const singleFlightLocks = new Map<string, Promise<any>>();

export async function getTieredCached<T>(
  key: string, 
  fetcher: () => Promise<T>, 
  ttlSec = 600
): Promise<T> {
  // L1: In-process memory check (<0.1ms)
  const l1Hit = localLruCache.get(key);
  if (l1Hit) return l1Hit as T;

  // L2: Distributed Redis check (~2ms)
  const l2Hit = await redisClient.get(key);
  if (l2Hit) {
    const parsed = JSON.parse(l2Hit);
    localLruCache.set(key, parsed, 15); // Populate L1 for 15s
    return parsed;
  }

  // Prevent cache stampede: coalesce concurrent misses into one promise
  if (singleFlightLocks.has(key)) {
    return singleFlightLocks.get(key);
  }

  const fetchPromise = (async () => {
    try {
      const freshData = await fetcher();
      await redisClient.setex(key, ttlSec, JSON.stringify(freshData));
      localLruCache.set(key, freshData, 15);
      return freshData;
    } finally {
      singleFlightLocks.delete(key);
    }
  })();

  singleFlightLocks.set(key, fetchPromise);
  return fetchPromise;
}`,
  },
  {
    id: "quickmation-automation-engine",
    blogSlug: "building-proprietary-ai-automation-engines-vs-saas-tax",
    category: "automation",
    codeBadge: "Workflow Automation • Python Bots & Engines",
    title: "Proprietary Python Bots & Omnichannel Automation Engines (Bypassing SaaS Tax)",
    subtitle:
      "High-throughput asynchronous Python engines (aiogram, Telethon, Playwright) and Node.js microservices.",
    problem:
      "Relying on external automation platforms like Zapier or third-party n8n cloud instances creates severe bottlenecks for high-volume enterprise clients: execution latency spikes, rate limits, data privacy risks, and ballooning monthly task costs.",
    solution:
      "At QuickMation, we developed proprietary Python (aiogram, Telethon, Playwright browser automation) and Node.js workflow execution engines alongside self-hosted n8n instances. The system automates Telegram bots, browser workflows, API webhooks from Meta Graph API, and evaluates context with LLM tools, executing deterministic actions in < 300ms without paying per-task SaaS fees.",
    telemetry: [
      { label: "Cost Savings", value: "92%", change: "vs Zapier tier pricing" },
      { label: "Execution Latency", value: "< 280ms", change: "Webhook to bot reply" },
      { label: "System Uptime", value: "99.95%", change: "Self-hosted Docker runner" },
      { label: "Supported Channels", value: "TG, FB, IG, Web", change: "Unified messaging" },
    ],
    stack: [
      "Python 3.12 (aiogram / Telethon)",
      "Playwright Automation",
      "Node.js",
      "TypeScript",
      "Prisma 7.8",
      "PostgreSQL",
      "Meta Graph API",
      "Self-Hosted n8n",
    ],
    links: [
      {
        label: "QuickMation.online",
        url: "https://quickmation.online",
        isPrimary: true,
      },
    ],
    codeSnippet: `// Custom Webhook Dispatcher for Omnichannel Meta & Webhook Automations
import { prisma } from "../lib/prisma";
import { evaluateConversationIntent } from "../services/ai-agent";

export async function processIncomingMessage(event: OmnichannelEvent) {
  // 1. Verify webhook signature and extract channel metadata
  const channel = event.source; // 'facebook' | 'instagram' | 'web'
  const customerId = event.senderId;

  // 2. Fetch or initialize conversation thread with transaction lock
  const thread = await prisma.conversationThread.upsert({
    where: { externalSenderId: customerId },
    create: { externalSenderId: customerId, platform: channel },
    update: { updatedAt: new Date() },
  });

  // 3. Evaluate context via localized LLM agent
  const response = await evaluateConversationIntent({
    userQuery: event.text,
    history: thread.recentMessages,
  });

  // 4. Dispatch automated reply through official platform API
  await dispatchPlatformReply(channel, customerId, response.messageText);
  return { status: "processed", latencyMs: Date.now() - event.timestamp };
}`,
  },
  {
    id: "tempmail-open-source",
    blogSlug: "architecting-ultra-lightweight-disposable-email-platform-28kb",
    category: "tools",
    codeBadge: "Developer Tooling • DNS Ingress Utility",
    title: "TempMail — Ultra-Lightweight Disposable Inbox & DNS MX Ingress (<28KB)",
    subtitle:
      "Privacy-centric high-performance disposable email utility deployed at temp.subsdrop.com with custom DNS MX routing.",
    problem:
      "Developers, QA engineers, and privacy-conscious users constantly need disposable inboxes for end-to-end verification, signup flows, and anti-spam protection. Most commercial temp-mail tools are loaded with heavy trackers, ad bloat, slow refresh cycles, and don't provide custom domain MX record routing or developer documentation.",
    solution:
      "Engineered TempMail as an ultra-lightweight web utility and developer tool. Built with high-performance Vanilla ES6+ modules and Vite (<28KB bundle), eliminating framework overhead. Integrated CatchMail REST API with an automated countdown polling lifecycle, multi-domain routing allowing users to configure custom domain MX records (smtp.catchmail.io, priority 10), client-side localStorage persistence, and interactive API documentation (docs.html) for automated test suites.",
    telemetry: [
      { label: "Cold Load Time", value: "< 95ms", change: "Zero framework bloat" },
      { label: "Total Bundle Size", value: "24.8 KB", change: "Vanilla JS + CSS" },
      { label: "Polling Cadence", value: "5s Auto", change: "Non-blocking ticks" },
      { label: "Production Status", value: "Live Ingress", change: "temp.subsdrop.com" },
    ],
    stack: [
      "Vanilla JavaScript (ES6+)",
      "Vite 8",
      "CatchMail REST API",
      "DNS MX Routing",
      "HTML5 LocalStorage",
    ],
    links: [
      {
        label: "Visit temp.subsdrop.com",
        url: "https://temp.subsdrop.com",
        isPrimary: true,
      },
      {
        label: "GitHub Utility Source",
        url: "https://github.com/abdullahalmamun-devv/tempmail-site",
        isPrimary: false,
      },
    ],
    codeSnippet: `// TempMail: Domain Configuration & Real-Time Polling Lifecycle
// 1. Supported domains + custom user-configured DNS MX records
const S = {
  email: '',
  domain: 'catchmail.io',
  msgs: [],
  customDomains: [],
  readIds: new Set(),
};

// DNS Custom Domain Setup:
// MX Record -> smtp.catchmail.io (Priority: 10)
export function renderDomains() {
  const allDomains = [
    'catchmail.io',
    'dropifygraphics.xyz',
    'immirev.com',
    'ssportslive.xyz',
    'urbanchic.online',
    ...S.customDomains,
  ];
  return allDomains;
}

// 2. Automated non-blocking 5-second polling loop
export function startPoll() {
  stopPoll();
  let sec = 5;
  S.timer = setInterval(async () => {
    sec--;
    if (sec <= 0) {
      sec = 5;
      await fetchMailboxMessages();
    }
  }, 1000);
}

// 3. Secure sanitized message fetching with rate-limit backoff (429)
export async function fetchMailboxMessages() {
  if (!S.email) return;
  try {
    const res = await fetch(\`/api/v1/mailbox?address=\${encodeURIComponent(S.email)}\`);
    if (res.status === 429) return; // Graceful backoff
    const data = await res.json();
    const fresh = (data.messages || []).filter(m => !S.readIds.has(m.id));
    if (fresh.length > 0) notifyNewEmail(fresh.length);
    S.msgs = data.messages || [];
  } catch (err) {
    console.error('Failed to sync mailbox:', err);
  }
}`,
  },
];

function CaseStudiesPage() {
  const [filter, setFilter] = useState<Category>("all");

  const filtered =
    filter === "all" ? caseStudies : caseStudies.filter((c) => c.category === filter);

  const filterTabs: { key: Category; label: string }[] = [
    { key: "all", label: "All Systems" },
    { key: "security", label: "Security & Incidents" },
    { key: "infra", label: "High-Concurrency & Caching" },
    { key: "automation", label: "Python & Bot Automation" },
    { key: "tracking", label: "Marketing Infrastructure" },
    { key: "tools", label: "Developer Tooling" },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-16">
      <SectionHeader
        title="Production Engineering Case Studies"
        description="Real incident post-mortems, high-concurrency caching architectures, VPC isolation, and server-side tracking pipelines tested under live production traffic."
      />

      {/* Sleek Segmented Category Filter Tabs */}
      <div className="mt-8 sm:mt-10 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {filterTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs transition-all whitespace-nowrap shrink-0 ${
              filter === t.key
                ? "bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold shadow-sm"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Case Studies List */}
      <div className="mt-8 sm:mt-12 space-y-8 sm:space-y-12">
        {filtered.map((item, idx) => {
          return (
            <Reveal key={item.id} delay={Math.min(idx * 0.05, 0.2)}>
              <article
                id={item.id}
                className="paper-card relative rounded-2xl p-5 sm:p-8 lg:p-9 transition-colors hover:border-[var(--border-strong)] scroll-mt-24"
              >
                <PixelCorners inset="10px" />
                {/* Header */}
                <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-6 border-b border-[var(--border)]">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className="text-[var(--accent-blue)] font-semibold uppercase tracking-wider">
                        {item.codeBadge}
                      </span>
                      <span className="text-[var(--muted-foreground)]">•</span>
                      <span className="text-[var(--muted-foreground)] tabular-nums">
                        Architecture Specification {String(idx + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--foreground)]">
                      {item.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-3xl leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>

                  {item.links && item.links.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                      {item.links.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                            link.isPrimary
                              ? "bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90"
                              : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--foreground)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight
                            className={`h-3.5 w-3.5 ${
                              link.isPrimary ? "opacity-85" : "text-[var(--muted-foreground)]"
                            }`}
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </header>

                {/* 2-Column Architectural Body */}
                <div className="mt-6 sm:mt-8 grid gap-8 lg:grid-cols-12">
                  {/* Left Column: Narrative (7 cols) */}
                  <div className="lg:col-span-7 space-y-6">
                    <div>
                      <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
                        The Operational Challenge
                      </h3>
                      <p className="mt-2 text-sm text-[var(--foreground-secondary)] leading-relaxed">
                        {item.problem}
                      </p>
                    </div>

                    <div>
                      <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
                        Architectural Resolution &amp; Implementation
                      </h3>
                      <p className="mt-2 text-sm text-[var(--foreground-secondary)] leading-relaxed">
                        {item.solution}
                      </p>
                    </div>

                    <div>
                      <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
                        Core Technologies
                      </h3>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {item.stack.map((t) => (
                          <TechChip key={t}>{t}</TechChip>
                        ))}
                      </div>
                    </div>

                    {item.blogSlug && (
                      <div className="pt-2">
                        <Link
                          to="/blogs/$slug"
                          params={{ slug: item.blogSlug }}
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-blue)] hover:opacity-80 transition-opacity"
                        >
                          <span>Read Full Production Post-Mortem &amp; Field Note</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Telemetry & Production Code (5 cols) */}
                  <aside className="lg:col-span-5 space-y-5">
                    {/* Telemetry Card */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-5">
                      <h4 className="font-mono text-xs uppercase tracking-wider text-[var(--muted-foreground)] font-semibold pb-3 border-b border-[var(--border)]">
                        Verified Telemetry &amp; Metrics
                      </h4>
                      <dl className="mt-3.5 grid grid-cols-2 gap-3">
                        {item.telemetry.map((t) => (
                          <div
                            key={t.label}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
                          >
                            <dt className="text-[11px] font-mono text-[var(--muted-foreground)]">
                              {t.label}
                            </dt>
                            <dd className="mt-1 font-mono text-base font-bold text-[var(--foreground)] tracking-tight tabular-nums">
                              {t.value}
                            </dd>
                            <dd className="mt-0.5 text-[10px] font-mono text-[var(--status-emerald)]">
                              {t.change}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>

                    {/* Production Code Excerpt */}
                    <CodeBlock
                      code={item.codeSnippet}
                      filename="Production Implementation"
                      maxHeightClass="max-h-[280px]"
                    />
                  </aside>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>

      {/* Interactive System Topology */}
      <Reveal>
        <section aria-label="Interactive System Topology" className="mt-12 sm:mt-16">
          <ArchitectureDiagram />
        </section>
      </Reveal>

      {/* High-Impact Consultation CTA */}
      <Reveal>
        <div className="mt-12 sm:mt-16 paper-card relative rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <PixelCorners />
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
              Systems Engineering Collaboration
            </span>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight">
              Need High-Concurrency Systems or Incident Response?
            </h2>
            <p className="mt-1 max-w-xl text-xs sm:text-sm text-[var(--foreground-secondary)] leading-relaxed">
              I help high-growth ventures build fault-tolerant backend infrastructure, Python
              automation engines, server-side tracking, and payment gateways with zero downtime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/contact"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
            >
              Initiate Consultation <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/skills"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)]"
            >
              Review Technical Stack
            </Link>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
