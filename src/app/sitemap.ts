import { SITE_CONFIG } from "@/config/site";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/property-management",
    "/rental-management",
    "/blog",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${SITE_CONFIG.siteUrl}${route}`,
    lastModified: "2026-12-15",
    changeFrequency:
      route === "" || route === "/property-management" ? "weekly" : "monthly",
    priority: route === "" ? 1 : 0.8,
  }));
}
