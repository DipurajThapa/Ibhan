import { SITE_CONFIG } from "@/config/site";
import type { Metadata } from "next";

const DEFAULT_SHARE_IMAGE = {
  url: "/og/og_default_1200x630.png",
  width: 1200,
  height: 630,
  alt: "Ibhan Property Management, Joka, Kolkata",
};

interface PageSeo {
  title: string;
  description: string;
  /** Path from the site root, starting with "/". */
  path: string;
  /** Set to false for pages that should stay out of search results. */
  index?: boolean;
  article?: { image: string; imageAlt: string; publishedAt: string; updatedAt: string };
}

/** Every page builds its search and sharing details here so none can be forgotten. */
export function pageMetadata({
  title,
  description,
  path,
  index = true,
  article,
}: PageSeo): Metadata {
  const images = article
    ? [{ url: article.image, alt: article.imageAlt }]
    : [DEFAULT_SHARE_IMAGE];
  const shared = {
    title,
    description,
    url: path,
    siteName: SITE_CONFIG.brandName,
    locale: "en_IN",
    images,
  };

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: article
      ? {
          ...shared,
          type: "article",
          publishedTime: article.publishedAt,
          modifiedTime: article.updatedAt,
        }
      : { ...shared, type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
    ...(index ? {} : { robots: { index: false, follow: false } }),
  };
}
