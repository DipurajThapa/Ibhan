import { getDb } from "@/lib/db/client";
import type { GuideContent } from "@/lib/db/seedGuides";
import type { GuideCategory, GuideSummary } from "@/lib/guides/types";

export type { GuideCategory, GuideSummary } from "@/lib/guides/types";
export { GUIDE_CATEGORIES } from "@/lib/guides/types";

export interface GuideDetail extends GuideSummary {
  content: GuideContent;
}

function mapGuideSummary(row: Record<string, unknown>): GuideSummary {
  return {
    slug: String(row.slug),
    title: String(row.title),
    excerpt: String(row.excerpt),
    category: String(row.category) as GuideCategory,
    categoryLabel: String(row.category_label),
    readTimeMinutes: Number(row.read_time_minutes),
    publishedDate: String(row.published_date),
    publishedAt: String(row.published_at),
    authorName: String(row.author_name),
    authorRole: String(row.author_role),
    coverImage: String(row.cover_image),
    coverAlt: String(row.cover_alt),
    featured: Boolean(row.featured),
  };
}

export const guidesRepository = {
  listGuides(options?: {
    category?: string;
    query?: string;
    featuredOnly?: boolean;
    limit?: number;
  }): GuideSummary[] {
    const db = getDb();
    const conditions: string[] = ["published = 1"];
    const params: unknown[] = [];

    const category = options?.category?.trim();
    if (category && category !== "all") {
      conditions.push("category = ?");
      params.push(category);
    }

    if (options?.featuredOnly) {
      conditions.push("featured = 1");
    }

    const q = options?.query?.trim();
    if (q) {
      conditions.push("(LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(category_label) LIKE ?)");
      const pattern = `%${q.toLowerCase()}%`;
      params.push(pattern, pattern, pattern);
    }

    const limitClause =
      typeof options?.limit === "number" && options.limit > 0
        ? `LIMIT ${Math.floor(options.limit)}`
        : "";

    const rows = db
      .prepare(
        `
        SELECT slug, title, excerpt, category, category_label, read_time_minutes,
               published_date, published_at, author_name, author_role,
               cover_image, cover_alt, featured
        FROM guides
        WHERE ${conditions.join(" AND ")}
        ORDER BY featured DESC, published_at DESC
        ${limitClause}
      `
      )
      .all(...params);

    return rows.map(mapGuideSummary);
  },

  getGuideBySlug(slug: string): GuideDetail | null {
    const db = getDb();
    const row = db
      .prepare(
        `
        SELECT slug, title, excerpt, category, category_label, read_time_minutes,
               published_date, published_at, author_name, author_role,
               cover_image, cover_alt, content_json, featured
        FROM guides
        WHERE slug = ? AND published = 1
        LIMIT 1
      `
      )
      .get(slug);

    if (!row) {
      return null;
    }

    return {
      ...mapGuideSummary(row),
      content: JSON.parse(String(row.content_json)) as GuideContent,
    };
  },

  getRelatedGuides(excludeSlug: string, limit = 3): GuideSummary[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT slug, title, excerpt, category, category_label, read_time_minutes,
               published_date, published_at, author_name, author_role,
               cover_image, cover_alt, featured
        FROM guides
        WHERE published = 1 AND slug != ?
        ORDER BY featured DESC, published_at DESC
        LIMIT ?
      `
      )
      .all(excludeSlug, limit);

    return rows.map(mapGuideSummary);
  },

  countGuides(): number {
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM guides WHERE published = 1")
      .get();
    return Number(row?.count || 0);
  },
};
