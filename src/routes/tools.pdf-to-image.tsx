import { createFileRoute } from "@tanstack/react-router";
import { RasterSkeleton } from "../components/PageSkeletons";
import { RasterStudio } from "../components/raster/RasterStudio";
import {
  RASTER_DESCRIPTION,
  RASTER_FAQS,
  RASTER_HOW_TO_STEPS,
  RASTER_TITLE,
} from "../data/rasterSeo";
import { absUrl, SITE_URL } from "../lib/seo";

const RASTER_URL = absUrl("/tools/pdf-to-image");
const RASTER_OG_IMAGE = absUrl("/og-raster.png");
const RECTIFY_URL = absUrl("/tools/rectify");
const WEBSITE_ID = `${SITE_URL}/#website`;
const PERSON_ID = `${SITE_URL}/#person`;

export const Route = createFileRoute("/tools/pdf-to-image")({
  head: () => ({
    meta: [
      { title: RASTER_TITLE },
      { name: "description", content: RASTER_DESCRIPTION },
      { property: "og:title", content: RASTER_TITLE },
      { property: "og:description", content: RASTER_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: RASTER_URL },
      { property: "og:locale", content: "en_US" },
      { property: "og:image", content: RASTER_OG_IMAGE },
      { property: "og:image:secure_url", content: RASTER_OG_IMAGE },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: RASTER_TITLE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: RASTER_TITLE },
      { name: "twitter:description", content: RASTER_DESCRIPTION },
      { name: "twitter:image", content: RASTER_OG_IMAGE },
      { name: "twitter:image:alt", content: RASTER_TITLE },
    ],
    links: [
      { rel: "canonical", href: RASTER_URL },
      { rel: "alternate", hrefLang: "en", href: RASTER_URL },
      { rel: "alternate", hrefLang: "x-default", href: RASTER_URL },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${RASTER_URL}#webpage`,
              url: RASTER_URL,
              name: RASTER_TITLE,
              description: RASTER_DESCRIPTION,
              inLanguage: "en-US",
              isPartOf: { "@id": WEBSITE_ID },
              mainEntity: { "@id": `${RASTER_URL}#app` },
              breadcrumb: { "@id": `${RASTER_URL}#breadcrumb` },
              primaryImageOfPage: {
                "@type": "ImageObject",
                url: RASTER_OG_IMAGE,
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
              "@id": `${RASTER_URL}#app`,
              name: "Raster — Bulk PDF to JPG, PNG & WebP Converter",
              alternateName: "Raster PDF to Image Converter",
              description: RASTER_DESCRIPTION,
              url: RASTER_URL,
              image: RASTER_OG_IMAGE,
              screenshot: RASTER_OG_IMAGE,
              softwareVersion: "1.0",
              applicationCategory: "UtilitiesApplication",
              applicationSubCategory: "PDF to Image Converter",
              operatingSystem: "Any",
              browserRequirements:
                "Requires a modern browser with JavaScript and WebAssembly (Chrome, Microsoft Edge, Safari, Firefox, Brave)",
              inLanguage: "en",
              isAccessibleForFree: true,
              keywords:
                "bulk pdf to jpg converter, pdf to png online free no upload, convert multiple pdfs to images zip, pdf to webp 300 dpi, compress pdf pages under 100kb, private client side pdf to image converter",
              featureList: [
                "Single and bulk multi-PDF batch conversion queue with memory-safe sequential rendering",
                "High-resolution JPG, PNG, and WebP output at 150, 200, or 300 DPI",
                "Visual page thumbnail picker, full-size preview lightbox, and page range syntax (e.g. 1, 3-5)",
                "Per-image file-size optimization under 100 KB, 200 KB, 300 KB, or 500 KB for strict portals",
                "Transparent background preservation for PNG and WebP exports",
                "Local password unlocking for encrypted PDFs with zero transmission",
                "One-click single page image download and organized bulk ZIP archives (per-PDF folders or flat list)",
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
                "@id": `${RECTIFY_URL}#app`,
                name: "Rectify — Private Document Scanner & PDF Studio",
                url: RECTIFY_URL,
              },
            },
            {
              "@type": "HowTo",
              "@id": `${RASTER_URL}#howto`,
              mainEntityOfPage: { "@id": `${RASTER_URL}#webpage` },
              name: "How to convert single or bulk PDFs to JPG, PNG, or WebP images with Raster",
              description: RASTER_DESCRIPTION,
              image: RASTER_OG_IMAGE,
              totalTime: "PT1M",
              tool: [
                {
                  "@type": "HowToTool",
                  name: "Modern web browser (Chrome, Microsoft Edge, Safari, Firefox, or Brave)",
                },
              ],
              step: RASTER_HOW_TO_STEPS.map((step, index) => ({
                "@type": "HowToStep",
                position: index + 1,
                name: step.name,
                text: step.text,
              })),
            },
            {
              "@type": "FAQPage",
              "@id": `${RASTER_URL}#faq`,
              isPartOf: { "@id": `${RASTER_URL}#webpage` },
              mainEntity: RASTER_FAQS.map((item) => ({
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
              "@id": `${RASTER_URL}#breadcrumb`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
                { "@type": "ListItem", position: 2, name: "Tools", item: absUrl("/tools") },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: "Raster",
                  item: RASTER_URL,
                },
              ],
            },
          ],
        }),
      },
    ],
  }),
  pendingComponent: RasterSkeleton,
  component: RasterRoutePage,
});

function RasterRoutePage() {
  return <RasterStudio />;
}
