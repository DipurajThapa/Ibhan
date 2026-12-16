import type { BlogPostSection } from "@/lib/blog/types";

/** Trims article sections and drops empty ones, whatever shape they arrive in. */
export function cleanSections(raw: unknown): BlogPostSection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      heading: String(item?.heading || "").trim(),
      paragraphs: Array.isArray(item?.paragraphs)
        ? item.paragraphs
            .map((p: unknown) => String(p || "").trim())
            .filter(Boolean)
        : [],
    }))
    .filter((section) => section.heading || section.paragraphs.length > 0);
}
