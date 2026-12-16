import { SITE_CONFIG } from "@/config/site";
import { blogRepository } from "@/lib/repositories/blogRepository";
import type { MetadataRoute } from "next";
import { io } from "next/cache";

const FIXED_PAGES = [
  "/",
  "/property-management",
  "/rental-management",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Read at request time so newly published articles appear without a rebuild.
  await io();
  const posts = blogRepository.listPublishedPosts();
  const newestUpdate = posts.map((post) => post.updatedAt).sort().at(-1);

  // Fixed pages carry no date: search engines ignore dates they cannot trust.
  return [
    ...FIXED_PAGES.map((path) => ({ url: new URL(path, SITE_CONFIG.siteUrl).toString() })),
    { url: `${SITE_CONFIG.siteUrl}/blog`, lastModified: newestUpdate },
    ...posts.map((post) => ({
      url: `${SITE_CONFIG.siteUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
    })),
  ];
}
