import { createFileRoute } from "@tanstack/react-router";
import { RectifySkeleton } from "../components/PageSkeletons";
import { RectifyStudio } from "../components/rectify/RectifyStudio";
import {
  RECTIFY_DESCRIPTION,
  RECTIFY_FAQS,
  RECTIFY_HOW_TO_STEPS,
  RECTIFY_TITLE,
} from "../data/rectifySeo";
import { absUrl, SITE_URL } from "../lib/seo";

const RECTIFY_URL = absUrl("/tools/rectify");
const RECTIFY_OG_IMAGE = absUrl("/og-rectify.png");
const RASTER_URL = absUrl("/tools/pdf-to-image");
const WEBSITE_ID = `${SITE_URL}/#website`;
const PERSON_ID = `${SITE_URL}/#person`;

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
              "@type": "WebPage",
              "@id": `${RECTIFY_URL}#webpage`,
              url: RECTIFY_URL,
              name: RECTIFY_TITLE,
              description: RECTIFY_DESCRIPTION,
              inLanguage: "en-US",
              isPartOf: { "@id": WEBSITE_ID },
              mainEntity: { "@id": `${RECTIFY_URL}#app` },
              breadcrumb: { "@id": `${RECTIFY_URL}#breadcrumb` },
              primaryImageOfPage: {
                "@type": "ImageObject",
                url: RECTIFY_OG_IMAGE,
                width: 1200,
                height: 630,
              },
              speakable: {
                "@type": "SpeakableSpecification",
                cssSelector: ["[data-aeo-summary]", "[data-aeo-answer]"],
              },
            },
            {
              "@type": "WebApplication",
              "@id": `${RECTIFY_URL}#app`,
              name: "Rectify — Private Document Scanner, Multi-Page PDF, ZIP & ID Card Studio",
              alternateName: "Rectify Document Scanner",
              description: RECTIFY_DESCRIPTION,
              url: RECTIFY_URL,
              image: RECTIFY_OG_IMAGE,
              screenshot: RECTIFY_OG_IMAGE,
              softwareVersion: "2.0",
              applicationCategory: "UtilitiesApplication",
              applicationSubCategory: "Document Scanner & PDF Utility",
              operatingSystem: "Any",
              browserRequirements:
                "Requires a modern browser with JavaScript and WebAssembly (Chrome, Microsoft Edge, Safari, Firefox, Brave)",
              inLanguage: "en",
              isAccessibleForFree: true,
              permissions: "Optional camera access for live document capture",
              keywords:
                "free document scanner online, browser document scanner no upload, straighten skewed photo to pdf, compress document under 100kb, two sided id card on a4 page, sign and redact pdf privately, camscanner alternative web",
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
                availability: "https://schema.org/InStock",
              },
              author: { "@id": PERSON_ID },
              publisher: { "@id": PERSON_ID },
              isRelatedTo: {
                "@type": "WebApplication",
                "@id": `${RASTER_URL}#app`,
                name: "Raster — Bulk PDF to JPG, PNG & WebP Converter",
                url: RASTER_URL,
              },
            },
            {
              "@type": "HowTo",
              "@id": `${RECTIFY_URL}#howto`,
              mainEntityOfPage: { "@id": `${RECTIFY_URL}#webpage` },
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
              isPartOf: { "@id": `${RECTIFY_URL}#webpage` },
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
