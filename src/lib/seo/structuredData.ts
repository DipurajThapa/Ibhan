import { SITE_CONFIG } from "@/config/site";
import type { BlogPostDetail } from "@/lib/blog/types";

const BUSINESS_ID = `${SITE_CONFIG.siteUrl}/#business`;
const WORKING_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface Crumb {
  label: string;
  href?: string;
}

function absoluteUrl(path: string): string {
  return new URL(path, SITE_CONFIG.siteUrl).toString();
}

export function businessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": BUSINESS_ID,
    name: SITE_CONFIG.brandName,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/brand/ibhan-logo.png"),
    image: absoluteUrl("/og/og_default_1200x630.png"),
    telephone: SITE_CONFIG.contactPhone,
    email: SITE_CONFIG.contactEmail,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Godrej Se7en, Joka",
      addressLocality: "Kolkata",
      addressRegion: "WB",
      postalCode: "700104",
      addressCountry: "IN",
    },
    // Keep in step with SITE_CONFIG.officeHours, which is what visitors read.
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: WORKING_DAYS,
      opens: "09:30",
      closes: "18:30",
    },
    areaServed: SITE_CONFIG.serviceCorridors,
  };
}

export function breadcrumbSchema(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.href ? { item: absoluteUrl(crumb.href) } : {}),
    })),
  };
}

export function serviceSchema(service: {
  name: string;
  description: string;
  path: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: absoluteUrl(service.path),
    areaServed: "Joka, Kolkata",
    provider: { "@id": BUSINESS_ID },
  };
}

export function articleSchema(post: BlogPostDetail) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    url,
    mainEntityOfPage: url,
    image: absoluteUrl(post.coverImage),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Organization", name: post.authorName, url: absoluteUrl("/about") },
    publisher: { "@id": BUSINESS_ID },
  };
}
