import { SITE_CONFIG } from "@/config/site";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";
import type { MetadataRoute } from "next";
import { io } from "next/cache";

const FIXED_PAGES = [
  "/",
  "/property-management",
  "/rental-management",
  "/rentals",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Read at request time so newly published articles and verified rentals appear without a rebuild.
  await io();
  const posts = blogRepository.listPublishedPosts();
  const listings = rentalListingsRepository.listPublished();
  const newestUpdate = posts.map((post) => post.updatedAt).sort().at(-1);

  // Fixed pages carry no date: search engines ignore dates they cannot trust.
  return [
    ...FIXED_PAGES.map((path) => ({ url: new URL(path, SITE_CONFIG.siteUrl).toString() })),
    { url: `${SITE_CONFIG.siteUrl}/blog`, lastModified: newestUpdate },
    ...posts.map((post) => ({
      url: `${SITE_CONFIG.siteUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
    })),
    ...listings.map((listing) => ({
      url: `${SITE_CONFIG.siteUrl}/rentals/${listing.slug}`,
      lastModified: listing.updatedAt,
    })),
  ];
}
