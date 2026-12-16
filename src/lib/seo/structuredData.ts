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
    "@type": ["LocalBusiness", "RealEstateAgent"],
    "@id": BUSINESS_ID,
    name: SITE_CONFIG.brandName,
    description:
      "Residential property management, vacant flat care, supervised repairs, and owner-verified rental management in Joka, Kolkata.",
    url: absoluteUrl("/"),
    logo: absoluteUrl("/brand/ibhan-logo.png"),
    image: absoluteUrl("/og/og_default_1200x630.png"),
    telephone: SITE_CONFIG.contactPhone,
    email: SITE_CONFIG.contactEmail,
    currenciesAccepted: "INR",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Godrej Se7en, Joka",
      addressLocality: "Kolkata",
      addressRegion: "WB",
      postalCode: "700104",
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: SITE_CONFIG.contactPhone,
      email: SITE_CONFIG.contactEmail,
      areaServed: "IN",
      availableLanguage: ["en-IN", "bn", "hi"],
    },
    knowsAbout: [
      "Residential Property Management",
      "Vacant Flat Care in Joka",
      "NRI Property Management in Kolkata",
      "Rental Management and Tenant Placement",
      "Pre-Monsoon Flat Inspection",
    ],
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
  serviceType?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    serviceType: service.serviceType || service.name,
    description: service.description,
    url: absoluteUrl(service.path),
    areaServed: {
      "@type": "Place",
      name: "Joka, Kolkata, West Bengal 700104",
    },
    provider: { "@id": BUSINESS_ID },
  };
}

export function faqSchema(
  faqs: ReadonlyArray<{ question: string; answer: string }>,
  path: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: absoluteUrl(path),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function articleSchema(post: BlogPostDetail) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    articleSection: post.category,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    url,
    mainEntityOfPage: url,
    image: absoluteUrl(post.coverImage),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Organization", name: post.authorName, url: absoluteUrl("/about") },
    publisher: { "@id": BUSINESS_ID },
  };
}
