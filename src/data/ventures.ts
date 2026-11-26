export interface VentureSpec {
  label: string;
  value: string;
}

export interface VentureEcosystemLink {
  label: string;
  url: string;
}

export interface VentureRelatedBlog {
  slug: string;
  label: string;
}

export interface Venture {
  id: string;
  name: string;
  domain: string;
  url: string;
  ctaLabel: string;
  role: string;
  shortRole: string;
  tagline: string;
  homeSummary: string;
  schemaDescription: string;
  overviewParagraphs: string[];
  stackTags: string[];
  specs: VentureSpec[];
  status: string;
  ecosystemLinks?: VentureEcosystemLink[];
  relatedBlogs: VentureRelatedBlog[];
  schemaOrgRole: "founder" | "employee" | "creator";
  primary?: boolean;
}

export const ventures: Venture[] = [
  {
    id: "subsdrop",
    name: "SubsDrop",
    domain: "subsdrop.com",
    url: "https://subsdrop.com",
    ctaLabel: "Visit Platform",
    role: "Founder & Chief Executive Officer",
    shortRole: "Founder & CEO",
    tagline: "Digital Subscription Hub & Media CDN",
    homeSummary:
      "Bangladesh’s #1 digital subscription marketplace offering 25+ premium tools (Canva Pro, ChatGPT Plus, Grammarly). Ecosystem includes media.subsdrop.com CDN, Live TV streaming (tv.subsdrop.com), and disposable email utility (temp.subsdrop.com) with automated credential delivery and multi-rail payments.",
    schemaDescription:
      "Digital subscription marketplace offering 25+ premium tools with automated credential delivery and multi-rail payments in Bangladesh.",
    overviewParagraphs: [
      "Navigating digital subscriptions in Bangladesh has historically been broken due to dual-currency card limits, high foreign exchange fees, and manual delays. SubsDrop is engineered as Bangladesh’s #1 digital subscription hub, allowing thousands of professionals and teams to access 25+ essential tools (Canva Pro, ChatGPT Plus, Grammarly, Envato Elements) with instant automated delivery.",
      "As CEO and Lead Architect, I engineered the platform on Next.js 15, Node.js, and ioredis, deploying our automated credential vault, WebSocket live updates, Cloudflare R2 media CDN, high-speed temporary email service, and multi-rail payment reconciliation over bKash, Nagad, and global cards.",
    ],
    stackTags: ["Next.js 15", "ioredis", "MongoDB", "Cloudflare R2"],
    specs: [
      { label: "Frontend & App", value: "Next.js 15, TypeScript, Tailwind" },
      { label: "Cache & Real-time", value: "ioredis, WebSockets (ws 8.20)" },
      { label: "Database & Media CDN", value: "MongoDB, Cloudflare R2" },
      {
        label: "Payment Gateways",
        value: "Stripe, SSLCommerz, EPS, UddoktaPay, bKash & Nagad",
      },
    ],
    status: "Status: Active Production • Zero Downtime",
    ecosystemLinks: [
      { label: "tv.subsdrop.com", url: "https://tv.subsdrop.com" },
      { label: "temp.subsdrop.com", url: "https://temp.subsdrop.com" },
    ],
    relatedBlogs: [
      {
        slug: "singleflight-redis-cache-stampede-prevention-nodejs",
        label: "Read Post-Mortem: Slashing SubsDrop P99 Latency to 22ms",
      },
    ],
    schemaOrgRole: "founder",
    primary: true,
  },
  {
    id: "quickmation",
    name: "QuickMation",
    domain: "quickmation.online",
    url: "https://quickmation.online",
    ctaLabel: "Visit Agency",
    role: "Co-Founder & Automation Architect",
    shortRole: "Co-Founder & Architect",
    tagline: "Enterprise AI & Workflow Microservices",
    homeSummary:
      "Enterprise AI & Automation Agency. Delivering custom AI chatbots (FB Messenger, Instagram DM, TikTok, Web), custom messaging systems, and standalone enterprise software. Built on custom proprietary automation engines to eliminate high SaaS vendor fees like n8n and Zapier.",
    schemaDescription:
      "Enterprise AI & automation agency building custom chatbots, messaging systems, and proprietary automation infrastructure.",
    overviewParagraphs: [
      "Most automation agencies cobble together generic Zapier or n8n cloud connectors and bill clients exorbitant recurring subscription fees. At QuickMation, we architect custom enterprise automation engines alongside dedicated, self-hosted n8n instances so clients own their data, eliminate SaaS task markups, and achieve sub-100ms response latencies.",
      "We engineer context-aware omnichannel AI assistants across Telegram, Facebook Messenger, Instagram DM, TikTok, and web chat, alongside bespoke Python scraping and headless browser automation pipelines (Playwright/Selenium) for business workflows, education, and e-commerce.",
    ],
    stackTags: ["Next.js 16", "PostgreSQL + Prisma", "Python & Node.js", "Self-Hosted n8n"],
    specs: [
      { label: "App Framework", value: "Next.js 16.2, TypeScript" },
      { label: "Database & ORM", value: "PostgreSQL, Prisma 7.8" },
      {
        label: "Automation Engine",
        value: "Python (Telegram/Playwright), Node.js, n8n",
      },
      { label: "3D Visuals", value: "Three.js, React Three Fiber" },
    ],
    status: "Delivery: Custom Self-Hosted Engines",
    relatedBlogs: [
      {
        slug: "building-proprietary-ai-automation-engines-vs-saas-tax",
        label: "Read Field Note: Eliminating the SaaS Tax in Automation",
      },
    ],
    schemaOrgRole: "founder",
  },
  {
    id: "pro-trainer-it",
    name: "Pro Trainer IT",
    domain: "protrainerit.com",
    url: "https://www.protrainerit.com",
    ctaLabel: "Visit Academy",
    role: "Operator & Systems Lead",
    shortRole: "Operator & Systems Lead",
    tagline: "National IT Academy & Video LMS Platform",
    homeSummary:
      "National IT Academy headquartered in Maharajpur, Chapainawabganj, scaling across 64 districts. Offers live cohorts in Full-Stack MERN, Python & Machine Learning, and DevOps. Features Next.js 16, S3 presigned video streaming, and student LMS.",
    schemaDescription:
      "National IT academy headquartered in Chapainawabganj, Bangladesh offering live cohorts in MERN, Python & Machine Learning, and DevOps.",
    overviewParagraphs: [
      "Pro Trainer IT is a premier technical academy scaling practical software engineering education across all 64 districts of Bangladesh. The organization conducts intensive live cohorts in Full-Stack MERN, Python & Machine Learning, and Cloud DevOps.",
      "As Systems Lead, I architected the proprietary LMS infrastructure on Next.js 16 and AWS S3, implementing presigned URL video streaming with token verification to prevent unauthorized leeching, alongside student dashboards, automated enrollment verification, and Vitest-backed code assessment pipelines.",
    ],
    stackTags: ["Next.js 16", "AWS S3", "MongoDB + Mongoose 9", "Vitest"],
    specs: [
      { label: "Core Framework", value: "Next.js 16.1, React 19" },
      {
        label: "Video Ingress & CDN",
        value: "AWS S3 Presigned URLs (Secure Tokens)",
      },
      { label: "Data & State", value: "MongoDB, Mongoose 9, Zustand" },
      { label: "Test Harness", value: "Vitest Automated Suites" },
    ],
    status: "Reach: 64 Districts Nationwide",
    relatedBlogs: [
      {
        slug: "surviving-react2shell-cve-2025-55182-vps-recovery",
        label: "Read RCA: Surviving a Zero-Day React2Shell Attack on Pro Trainer IT",
      },
    ],
    schemaOrgRole: "employee",
  },
  {
    id: "monetrix",
    name: "MoneTrix",
    domain: "monetrix.shop",
    url: "https://www.monetrix.shop",
    ctaLabel: "Visit MoneTrix",
    role: "Architect & Creator",
    shortRole: "Architect & Creator",
    tagline: "Digital Goods E-Commerce & Automated Delivery",
    homeSummary:
      "E-commerce & digital product delivery SaaS. Engineered with an isolated private MongoDB VPC (strict UFW IP whitelisting, 0.0.0.0 closed), hardened Payment Proxy gateway for local MFS, and Server-Side Tracking (sGTM via Stape + Meta CAPI + deterministic event_id deduplication) bypassing iOS ad-blockers with GA4 DataLayer sync.",
    schemaDescription:
      "E-commerce and digital product delivery SaaS with hardened payment proxy architecture and server-side tracking.",
    overviewParagraphs: [
      "Selling digital templates, software licenses, graphics bundles, and media files requires a resilient, zero-compromise security posture. I designed a hardened architecture with an isolated private MongoDB VPC (0.0.0.0 closed, strict server-level UFW firewall allowing port 27017 only from our app server) and a hardened Payment Proxy gateway for local MFS checkout.",
      "To ensure 100% accurate marketing attribution without losing conversion telemetry to iOS 14.5+ ATT restrictions or ad-blockers, I deployed a server-side Google Tag Manager (sGTM) container on Stape with Meta Conversions API (CAPI) and deterministic event_id deduplication.",
    ],
    stackTags: ["Next.js 16.2", "Isolated VPC MongoDB", "HMAC Payment Proxy", "Meta CAPI (sGTM)"],
    specs: [
      { label: "Core Framework", value: "Next.js 16.2, React 19" },
      {
        label: "Database & Isolation",
        value: "Isolated VPC MongoDB, UFW Firewall",
      },
      {
        label: "Payment Ingress",
        value: "Stripe, SSLCommerz, EPS, MFS (HMAC Proxy)",
      },
      {
        label: "Attribution & Tracking",
        value: "sGTM (Stape), Meta CAPI, GA4 DataLayer",
      },
    ],
    status: "Security: 0.0.0.0 Ingress Dropped",
    relatedBlogs: [
      {
        slug: "engineering-server-side-meta-capi-sgtm-tracking",
        label: "Read: Server-Side Meta CAPI & sGTM Pipeline",
      },
      {
        slug: "air-gapping-mongodb-production-ufw-payment-proxy",
        label: "Read: Air-Gapping MongoDB in Production",
      },
    ],
    schemaOrgRole: "creator",
  },
];
