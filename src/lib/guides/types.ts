export type GuideCategory =
  | "rental-readiness"
  | "maintenance"
  | "nri-owners"
  | "society-rules";

export interface GuideSummary {
  slug: string;
  title: string;
  excerpt: string;
  category: GuideCategory;
  categoryLabel: string;
  readTimeMinutes: number;
  publishedDate: string;
  publishedAt: string;
  authorName: string;
  authorRole: string;
  coverImage: string;
  coverAlt: string;
  featured: boolean;
}

export const GUIDE_CATEGORIES: Array<{
  value: GuideCategory | "all";
  label: string;
}> = [
  { value: "all", label: "All guides" },
  { value: "rental-readiness", label: "Rental readiness" },
  { value: "maintenance", label: "Maintenance" },
  { value: "nri-owners", label: "NRI & distant owners" },
  { value: "society-rules", label: "Society rules" },
];
