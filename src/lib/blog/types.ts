export const BLOG_CATEGORIES = [
  "Monsoon & Structural Care",
  "Rental & Society Compliance",
  "Vacant Home Care",
  "Maintenance & Cost Guides",
  "Joka Community Guides",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export type BlogPostStatus = "draft" | "published";

export interface BlogPostSection {
  heading: string;
  paragraphs: string[];
}

export interface BlogPostSummary {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  readTime: string;
  publishedAt: string;
  featured: boolean;
  status: BlogPostStatus;
  coverImage: string;
  coverAlt: string;
  authorName: string;
  updatedAt: string;
}

export interface BlogPostDetail extends BlogPostSummary {
  bodySections: BlogPostSection[];
  createdAt: string;
}

export interface BlogPostInput {
  title: string;
  slug?: string;
  summary: string;
  category: string;
  readTime?: string;
  publishedAt?: string;
  featured?: boolean;
  status?: BlogPostStatus;
  coverImage: string;
  coverAlt?: string;
  authorName?: string;
  bodySections: BlogPostSection[];
}

export const OWNER_ENQUIRY_STATUSES = [
  "new",
  "contacted",
  "inspection_scheduled",
  "proposal_sent",
  "converted",
  "closed",
] as const;

export type OwnerEnquiryStatus = (typeof OWNER_ENQUIRY_STATUSES)[number];

export const CALLBACK_STATUSES = [
  "pending",
  "called",
  "scheduled",
  "closed",
] as const;

export type CallbackStatus = (typeof CALLBACK_STATUSES)[number];

export const TENANT_REQUEST_STATUSES = [
  "received",
  "scheduled",
  "in_progress",
  "completed",
  "closed",
] as const;

export type TenantRequestStatus = (typeof TENANT_REQUEST_STATUSES)[number];
