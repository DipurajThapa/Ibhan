import { SITE_CONFIG } from "@/config/site";
import type { MetadataRoute } from "next";

const DISALLOW_PRIVATE_APIS = ["/api/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "Googlebot",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "Bingbot",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "OAI-SearchBot",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "ChatGPT-User",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "PerplexityBot",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "Applebot",
        allow: "/",
        disallow: DISALLOW_PRIVATE_APIS,
      },
      {
        userAgent: "*",
        allow: "/",
        // Private portals and token links send noindex headers and meta tags so
        // search engines must be allowed to crawl them rather than indexing blind URLs.
        disallow: DISALLOW_PRIVATE_APIS,
      },
    ],
    sitemap: `${SITE_CONFIG.siteUrl}/sitemap.xml`,
  };
}
