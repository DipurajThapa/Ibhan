import type {
  BlogPostDetail,
  BlogPostInput,
  BlogPostSection,
  BlogPostStatus,
  BlogPostSummary,
} from "@/lib/blog/types";
import { getDb } from "@/lib/db/client";

const WORDS_PER_MINUTE = 200;

function slugifyTitle(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 72);
  return base || "joka-property-guide";
}

function estimateReadTime(
  summary: string,
  sections: BlogPostSection[]
): string {
  const words = [
    summary,
    ...sections.flatMap((s) => [s.heading, ...s.paragraphs]),
  ]
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min read`;
}

function parseSections(raw: unknown): BlogPostSection[] {
  try {
    const parsed = JSON.parse(String(raw || "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        heading: String(item?.heading || "").trim(),
        paragraphs: Array.isArray(item?.paragraphs)
          ? item.paragraphs.map((p: unknown) => String(p || "").trim()).filter(Boolean)
          : [],
      }))
      .filter((s) => s.heading || s.paragraphs.length > 0);
  } catch {
    return [];
  }
}

function mapSummary(row: Record<string, unknown>): BlogPostSummary {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    summary: String(row.summary),
    category: String(row.category),
    readTime: estimateReadTime(String(row.summary), parseSections(row.body_json)),
    publishedAt: String(row.published_at),
    featured: Boolean(row.featured),
    status: (String(row.status) === "draft" ? "draft" : "published") as BlogPostStatus,
    coverImage: String(row.cover_image),
    coverAlt: String(row.cover_alt),
    authorName: String(row.author_name),
    updatedAt: String(row.updated_at || row.published_at),
  };
}

function mapDetail(row: Record<string, unknown>): BlogPostDetail {
  return {
    ...mapSummary(row),
    bodySections: parseSections(row.body_json),
    createdAt: String(row.created_at || row.published_at),
  };
}

function ensureUniqueSlug(desired: string, excludeId?: number): string {
  const db = getDb();
  const base = slugifyTitle(desired);
  let candidate = base;
  let suffix = 2;

  while (true) {
    const row = excludeId
      ? db
          .prepare("SELECT id FROM blog_posts WHERE slug = ? AND id != ? LIMIT 1")
          .get(candidate, excludeId)
      : db.prepare("SELECT id FROM blog_posts WHERE slug = ? LIMIT 1").get(candidate);
    if (!row) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

export const blogRepository = {
  countPublishedPosts(): number {
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) AS total FROM blog_posts WHERE status = 'published'")
      .get();
    return Number(row?.total || 0);
  },

  listPublishedPosts(options?: {
    category?: string;
    query?: string;
    limit?: number;
  }): BlogPostSummary[] {
    const db = getDb();
    const conditions: string[] = ["status = 'published'"];
    const params: unknown[] = [];

    const category = options?.category?.trim();
    if (category && category !== "all") {
      conditions.push("category = ?");
      params.push(category);
    }

    const q = options?.query?.trim();
    if (q) {
      conditions.push(
        "(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(category) LIKE ?)"
      );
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
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name, body_json, updated_at
        FROM blog_posts
        WHERE ${conditions.join(" AND ")}
        ORDER BY featured DESC, published_at DESC, id DESC
        ${limitClause}
      `
      )
      .all(...params);

    return rows.map(mapSummary);
  },

  /** Each article's distinct words, small enough to search in the browser. */
  searchWordsByPost(): Record<number, string> {
    const rows = getDb()
      .prepare(
        "SELECT id, title, summary, category, body_json FROM blog_posts WHERE status = 'published'"
      )
      .all();
    return Object.fromEntries(
      rows.map((row) => {
        const body = parseSections(row.body_json)
          .flatMap((section) => [section.heading, ...section.paragraphs])
          .join(" ");
        const text = `${row.title} ${row.summary} ${row.category} ${body}`;
        const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
        return [Number(row.id), [...new Set(words)].join(" ")];
      })
    );
  },

  getPublishedPostBySlug(slug: string): BlogPostDetail | null {
    const db = getDb();
    const row = db
      .prepare(
        `
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name,
               body_json, created_at, updated_at
        FROM blog_posts
        WHERE slug = ? AND status = 'published'
        LIMIT 1
      `
      )
      .get(slug);
    return row ? mapDetail(row) : null;
  },

  listRelatedPublishedPosts(excludeSlug: string, limit = 2): BlogPostSummary[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name, body_json, updated_at
        FROM blog_posts
        WHERE status = 'published' AND slug != ?
        ORDER BY featured DESC, published_at DESC, id DESC
        LIMIT ?
      `
      )
      .all(excludeSlug, limit);
    return rows.map(mapSummary);
  },

  listAllPostsAdmin(): BlogPostDetail[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name,
               body_json, created_at, updated_at
        FROM blog_posts
        ORDER BY updated_at DESC, id DESC
      `
      )
      .all();
    return rows.map(mapDetail);
  },

  getPostByIdAdmin(id: number): BlogPostDetail | null {
    const db = getDb();
    const row = db
      .prepare(
        `
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name,
               body_json, created_at, updated_at
        FROM blog_posts
        WHERE id = ?
        LIMIT 1
      `
      )
      .get(id);
    return row ? mapDetail(row) : null;
  },

  createPostAdmin(input: BlogPostInput): BlogPostDetail {
    const db = getDb();
    const now = new Date().toISOString();
    const cleanSections = input.bodySections
      .map((s) => ({
        heading: s.heading.trim(),
        paragraphs: s.paragraphs.map((p) => p.trim()).filter(Boolean),
      }))
      .filter((s) => s.heading || s.paragraphs.length > 0);

    const slug = ensureUniqueSlug(input.slug?.trim() || input.title);
    const status: BlogPostStatus = input.status === "draft" ? "draft" : "published";
    const publishedAt = input.publishedAt?.trim() || now;

    const info = db
      .prepare(
        `
        INSERT INTO blog_posts (
          slug, title, summary, category, read_time, published_at,
          featured, status, cover_image, cover_alt, author_name,
          body_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        slug,
        input.title.trim(),
        input.summary.trim(),
        input.category.trim(),
        "",
        publishedAt,
        input.featured ? 1 : 0,
        status,
        input.coverImage.trim(),
        input.coverAlt?.trim() || input.title.trim(),
        input.authorName?.trim() || "Ibhan Property Management",
        JSON.stringify(cleanSections),
        now,
        now
      );

    const created = this.getPostByIdAdmin(Number(info.lastInsertRowid));
    if (!created) {
      throw new Error("Unable to retrieve newly created blog post.");
    }
    return created;
  },

  updatePostAdmin(
    id: number,
    patch: Partial<BlogPostInput>
  ): BlogPostDetail | null {
    const existing = this.getPostByIdAdmin(id);
    if (!existing) return null;

    const db = getDb();
    const now = new Date().toISOString();
    const nextSections = patch.bodySections
      ? patch.bodySections
          .map((s) => ({
            heading: s.heading.trim(),
            paragraphs: s.paragraphs.map((p) => p.trim()).filter(Boolean),
          }))
          .filter((s) => s.heading || s.paragraphs.length > 0)
      : existing.bodySections;

    const nextTitle =
      patch.title !== undefined ? patch.title.trim() : existing.title;
    const nextSummary =
      patch.summary !== undefined ? patch.summary.trim() : existing.summary;
    const nextSlug =
      patch.slug !== undefined && patch.slug.trim()
        ? ensureUniqueSlug(patch.slug.trim(), id)
        : existing.slug;
    const nextStatus: BlogPostStatus =
      patch.status === "draft" || patch.status === "published"
        ? patch.status
        : existing.status;

    // A draft carries its creation date until the day it first goes public.
    const firstPublish =
      existing.status === "draft" &&
      nextStatus === "published" &&
      existing.publishedAt === existing.createdAt;

    db.prepare(
      `
      UPDATE blog_posts SET
        slug = ?,
        title = ?,
        summary = ?,
        category = ?,
        published_at = ?,
        featured = ?,
        status = ?,
        cover_image = ?,
        cover_alt = ?,
        author_name = ?,
        body_json = ?,
        updated_at = ?
      WHERE id = ?
    `
    ).run(
      nextSlug,
      nextTitle,
      nextSummary,
      patch.category?.trim() || existing.category,
      patch.publishedAt?.trim() || (firstPublish ? now : existing.publishedAt),
      patch.featured !== undefined ? (patch.featured ? 1 : 0) : existing.featured ? 1 : 0,
      nextStatus,
      patch.coverImage?.trim() || existing.coverImage,
      patch.coverAlt?.trim() || existing.coverAlt,
      patch.authorName?.trim() || existing.authorName,
      JSON.stringify(nextSections),
      now,
      id
    );

    return this.getPostByIdAdmin(id);
  },

  deletePostAdmin(id: number): boolean {
    const db = getDb();
    const result = db.prepare("DELETE FROM blog_posts WHERE id = ?").run(id);
    return Number(result.changes || 0) > 0;
  },
};
