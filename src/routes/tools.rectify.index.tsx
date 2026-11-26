import { createFileRoute } from "@tanstack/react-router";
import { RectifySkeleton } from "../components/PageSkeletons";
import { RectifyStudio } from "../components/rectify/RectifyStudio";
import {
  RECTIFY_DESCRIPTION,
  RECTIFY_FAQS,
  RECTIFY_HOW_TO_STEPS,
  RECTIFY_TITLE,
} from "../data/rectifySeo";
import { absUrl, SITE_NAME, SITE_URL } from "../lib/seo";

const RECTIFY_URL = absUrl("/tools/rectify");
const RECTIFY_OG_IMAGE = absUrl("/og-rectify.png");

export const Route = createFileRoute("/tools/rectify/")({
  head: () => ({
    meta: [
      { title: RECTIFY_TITLE },
      { name: "description", content: RECTIFY_DESCRIPTION },
      { property: "og:title", content: RECTIFY_TITLE },
      { property: "og:description", content: RECTIFY_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: RECTIFY_URL },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: RECTIFY_OG_IMAGE },
      { property: "og:image:secure_url", content: RECTIFY_OG_IMAGE },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: RECTIFY_TITLE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: RECTIFY_TITLE },
      { name: "twitter:description", content: RECTIFY_DESCRIPTION },
      { name: "twitter:image", content: RECTIFY_OG_IMAGE },
      { name: "twitter:image:alt", content: RECTIFY_TITLE },
    ],
    links: [
      { rel: "canonical", href: RECTIFY_URL },
      { rel: "alternate", hrefLang: "en", href: RECTIFY_URL },
      { rel: "alternate", hrefLang: "x-default", href: RECTIFY_URL },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebApplication",
              "@id": `${RECTIFY_URL}#app`,
              name: "Rectify — Private Document Scanner, Multi-Page PDF, ZIP & ID Card Studio",
              alternateName: "Rectify Document Scanner",
              description: RECTIFY_DESCRIPTION,
              url: RECTIFY_URL,
              image: RECTIFY_OG_IMAGE,
              applicationCategory: "UtilitiesApplication",
              applicationSubCategory: "Document Scanner & PDF Utility",
              operatingSystem: "Any",
              browserRequirements:
                "Requires a modern browser with JavaScript and WebAssembly (Chrome, Microsoft Edge, Safari, Firefox, Brave)",
              inLanguage: "en",
              isAccessibleForFree: true,
              permissions: "Optional camera access for live document capture",
              featureList: [
                "Live rear and front camera document capture via WebRTC",
                "Automatic perspective straightening and manual corner refinement",
                "Shadow cleanup and crisp document filters with before/after split compare",
                "Multi-page merged PDF builder and separate PDFs or images ZIP archive export",
                "Target file-size compression under 100 KB, 300 KB, 500 KB, or 1 MB for online portals",
                "Exact document size, print-ready A4, and custom W × H pixel dimension exports",
                "Handwritten ink signatures plus permanent blackout and blur privacy redaction",
                "Two-sided ID card front-and-back A4 printable sheet builder",
                "Direct printing, clipboard copy, and PDF, ZIP, WebP, JPEG, and PNG exports",
                "100% browser-local processing with zero server uploads, no accounts, and no watermarks",
              ],
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
              },
              author: {
                "@type": "Person",
                name: SITE_NAME,
                url: SITE_URL,
              },
            },
            {
              "@type": "HowTo",
              "@id": `${RECTIFY_URL}#howto`,
              name: "How to scan, straighten, and export a document with Rectify",
              description: RECTIFY_DESCRIPTION,
              image: RECTIFY_OG_IMAGE,
              totalTime: "PT1M",
              tool: [
                {
                  "@type": "HowToTool",
                  name: "Modern web browser (Chrome, Microsoft Edge, Safari, Firefox, or Brave)",
                },
              ],
              step: RECTIFY_HOW_TO_STEPS.map((step, index) => ({
                "@type": "HowToStep",
                position: index + 1,
                name: step.name,
                text: step.text,
              })),
            },
            {
              "@type": "FAQPage",
              "@id": `${RECTIFY_URL}#faq`,
              mainEntity: RECTIFY_FAQS.map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.answer,
                },
              })),
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${RECTIFY_URL}#breadcrumb`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
                { "@type": "ListItem", position: 2, name: "Tools", item: absUrl("/tools") },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: "Rectify",
                  item: RECTIFY_URL,
                },
              ],
            },
          ],
        }),
      },
    ],
  }),
  pendingComponent: RectifySkeleton,
  component: RectifyRoutePage,
});

function RectifyRoutePage() {
  return <RectifyStudio />;
}
