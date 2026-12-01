import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  ScrollRestoration,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";

import spaceGrotesk700Woff2 from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url";
import spaceGrotesk600Woff2 from "@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff2?url";
import inter400Woff2 from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import inter500Woff2 from "@fontsource/inter/files/inter-latin-500-normal.woff2?url";
import inter600Woff2 from "@fontsource/inter/files/inter-latin-600-normal.woff2?url";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { BING_VERIFICATION, GA4_ID, GSC_VERIFICATION } from "../lib/seo";
import { THEME_INIT_SCRIPT, ThemeProvider, useTheme } from "../lib/theme";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import { PixelCorners } from "../components/PixelMonogram";
import { Toaster } from "../components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[65vh] items-center justify-center px-4 py-12">
      <div className="paper-card relative w-full max-w-md rounded-2xl p-8 text-center">
        <PixelCorners inset="10px" />
        <p className="font-mono text-xs text-[var(--muted-foreground)]">ERROR // 404</p>
        <h1 className="mt-2 font-display text-6xl font-bold tracking-tight text-[var(--foreground)]">
          404
        </h1>
        <h2 className="mt-3 font-display text-lg font-semibold text-[var(--foreground)]">
          Route not found
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
          The requested endpoint does not exist. Return to the primary overview.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
          >
            Return to Overview
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center paper-pixel-bg px-4 py-12">
      <div className="paper-card relative w-full max-w-md rounded-2xl p-8 text-center">
        <PixelCorners inset="10px" />
        <p className="font-mono text-xs text-[var(--muted-foreground)]">BOUNDARY // EXCEPTION</p>
        <h1 className="mt-2 font-display text-xl font-semibold tracking-tight text-[var(--foreground)]">
          Application Exception
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
          An unhandled error occurred in the client boundary.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
          >
            Retry Execution
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface)]"
          >
            Return Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        name: "robots",
        content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      },
      { name: "color-scheme", content: "light dark" },
      { name: "theme-color", content: "#f6f4ef" },
      { title: "Abdullah Al Mamun — Full-Stack Developer & Tech Founder" },
      {
        name: "description",
        content:
          "Full-stack developer & founder of SubsDrop, QuickMation, MoneTrix. Hire me for Node.js, Next.js, server architecture & enterprise automation projects.",
      },
      { name: "author", content: "Abdullah Al Mamun" },
      ...(GSC_VERIFICATION
        ? [{ name: "google-site-verification", content: GSC_VERIFICATION }]
        : []),
      ...(BING_VERIFICATION ? [{ name: "msvalidate.01", content: BING_VERIFICATION }] : []),
      { property: "og:site_name", content: "Abdullah Al Mamun" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: "https://iamabdullah.dev/og-image.png" },
      { property: "og:image:secure_url", content: "https://iamabdullah.dev/og-image.png" },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Abdullah Al Mamun — Full-Stack Developer & Tech Founder",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Abdullah Al Mamun — Full-Stack Developer & Tech Founder" },
      {
        name: "twitter:description",
        content:
          "Full-stack developer & founder of SubsDrop, QuickMation, MoneTrix. Hire me for Node.js, Next.js, server architecture & enterprise automation projects.",
      },
      { name: "twitter:image", content: "https://iamabdullah.dev/og-image.png" },
      {
        name: "twitter:image:alt",
        content: "Abdullah Al Mamun — Full-Stack Developer & Tech Founder",
      },
    ],
    links: [
      {
        rel: "preload",
        href: spaceGrotesk700Woff2,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: spaceGrotesk600Woff2,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: inter400Woff2,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: inter500Woff2,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: inter600Woff2,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "alternate", type: "text/plain", href: "/llms.txt", title: "LLMs.txt" },
      { rel: "stylesheet", href: appCss },
    ],
    scripts: [
      {
        type: "text/javascript",
        children: THEME_INIT_SCRIPT,
      },
      // GA4 — enabled only when VITE_GA4_ID is set (see docs/seo/01-technical-audit.md)
      ...(GA4_ID
        ? [
            {
              type: "text/javascript",
              children: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA4_ID}', { anonymize_ip: true });
(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA4_ID}';document.head.appendChild(s);})();`,
            },
          ]
        : []),
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": "https://iamabdullah.dev/#website",
            name: "Abdullah Al Mamun",
            url: "https://iamabdullah.dev",
            inLanguage: "en-US",
            description: "Senior full-stack engineer and tech founder operating 4 live platforms.",
            publisher: { "@id": "https://iamabdullah.dev/#person" },
          },
          {
            "@context": "https://schema.org",
            "@type": "Person",
            "@id": "https://iamabdullah.dev/#person",
            name: "Abdullah Al Mamun",
            alternateName: "Abdullah",
            jobTitle: "Full-Stack Developer & Tech Founder",
            url: "https://iamabdullah.dev",
            image: "https://iamabdullah.dev/icon_site_match_1024.png",
            email: "hello@iamabdullah.dev",
            sameAs: [
              "https://github.com/abdullahalmamun-devv",
              "https://www.linkedin.com/in/abdullah-al-mamun-b07295329/",
              "https://www.npmjs.com/~iamabdullah",
              "https://subsdrop.com",
              "https://www.protrainerit.com",
              "https://quickmation.online",
              "https://www.monetrix.shop",
            ],
            worksFor: [
              { "@type": "Organization", name: "SubsDrop", url: "https://subsdrop.com" },
              { "@type": "Organization", name: "QuickMation", url: "https://quickmation.online" },
              {
                "@type": "Organization",
                name: "Pro Trainer IT",
                url: "https://www.protrainerit.com",
              },
              { "@type": "Organization", name: "MoneTrix", url: "https://www.monetrix.shop" },
            ],
            knowsAbout: [
              "Full-Stack Web Development",
              "Node.js",
              "Next.js",
              "React",
              "Server Architecture",
              "Redis Caching",
              "MongoDB",
              "Linux Server Administration",
              "Server-Side Tracking",
              "Meta CAPI",
              "Enterprise AI Automation",
              "Client-Side Document Processing",
              "WebAssembly",
              "PDF Engineering",
            ],
          },
        ]),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  const { theme } = useTheme();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isRectify = pathname === "/tools/rectify" || pathname.startsWith("/tools/rectify/");
  const isRaster =
    pathname === "/tools/pdf-to-image" || pathname.startsWith("/tools/pdf-to-image/");
  const isStandaloneTool = isRectify || isRaster;
  const isStandaloneWorkspace = pathname === "/" || isStandaloneTool;

  return (
    <div
      className={`relative min-h-[100dvh] ${
        isStandaloneTool ? "bg-[var(--background)]" : "paper-pixel-bg"
      } text-[var(--foreground)] flex flex-col justify-between overflow-x-clip w-full max-w-full transition-colors duration-200`}
    >
      {isStandaloneWorkspace ? (
        <main className="flex-1 flex flex-col w-full max-w-full">
          <Outlet />
        </main>
      ) : (
        <>
          <Nav />
          <main className="pt-20 sm:pt-24 flex-1 w-full max-w-full">
            <Outlet />
          </main>
          <Footer />
        </>
      )}
      <Toaster theme={theme} position="bottom-right" />
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RootLayout />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
