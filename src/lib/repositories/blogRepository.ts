import type {
  BlogPostDetail,
  BlogPostInput,
  BlogPostSection,
  BlogPostStatus,
  BlogPostSummary,
} from "@/lib/blog/types";
import { cleanSections } from "@/lib/blog/sections";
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
    return cleanSections(JSON.parse(String(raw || "[]")));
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

  /** Another public article with this headline would compete with it in search. */
  hasPublishedTitle(title: string, excludeId = 0): boolean {
    return Boolean(
      getDb()
        .prepare(
          "SELECT id FROM blog_posts WHERE LOWER(title) = LOWER(?) AND id != ? AND status = 'published' LIMIT 1"
        )
        .get(title.trim(), excludeId)
    );
  },

  listPublishedPosts(limit = -1): BlogPostSummary[] {
    const db = getDb();

    const rows = db
      .prepare(
        `
        SELECT id, slug, title, summary, category, published_at,
               featured, status, cover_image, cover_alt, author_name, body_json, updated_at
        FROM blog_posts
        WHERE status = 'published'
        ORDER BY featured DESC, published_at DESC, id DESC
        LIMIT ?
      `
      )
      .all(limit);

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

    const slug = ensureUniqueSlug(input.slug?.trim() || input.title);
    const status: BlogPostStatus = input.status === "draft" ? "draft" : "published";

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
        now,
        input.featured ? 1 : 0,
        status,
        input.coverImage.trim(),
        input.coverAlt?.trim() || input.title.trim(),
        input.authorName?.trim() || "Ibhan Property Management",
        JSON.stringify(input.bodySections),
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
    const next = {
      slug: patch.slug?.trim()
        ? ensureUniqueSlug(patch.slug.trim(), id)
        : existing.slug,
      title: patch.title?.trim() || existing.title,
      summary: patch.summary?.trim() || existing.summary,
      category: patch.category?.trim() || existing.category,
      coverImage: patch.coverImage?.trim() || existing.coverImage,
      coverAlt: patch.coverAlt?.trim() || existing.coverAlt,
      authorName: patch.authorName?.trim() || existing.authorName,
      bodySections: patch.bodySections ?? existing.bodySections,
    };
    const nextStatus: BlogPostStatus =
      patch.status === "draft" || patch.status === "published"
        ? patch.status
        : existing.status;

    // A draft carries its creation date until the day it first goes public.
    const firstPublish =
      existing.status === "draft" &&
      nextStatus === "published" &&
      existing.publishedAt === existing.createdAt;

    // Search engines trust this date only if it moves when the words do.
    const contentChanged = (Object.keys(next) as Array<keyof typeof next>).some(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(existing[key])
    );

    db.prepare(
      `
      UPDATE blog_posts SET
        slug = ?, title = ?, summary = ?, category = ?, published_at = ?,
        featured = ?, status = ?, cover_image = ?, cover_alt = ?,
        author_name = ?, body_json = ?, updated_at = ?
      WHERE id = ?
    `
    ).run(
      next.slug,
      next.title,
      next.summary,
      next.category,
      firstPublish ? now : existing.publishedAt,
      (patch.featured ?? existing.featured) ? 1 : 0,
      nextStatus,
      next.coverImage,
      next.coverAlt,
      next.authorName,
      JSON.stringify(next.bodySections),
      contentChanged || firstPublish ? now : existing.updatedAt,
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
