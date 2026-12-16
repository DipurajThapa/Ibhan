import type { BlogPostSection } from "@/lib/blog/types";
import type { SqliteDatabase } from "./client";
import { STARTER_ARTICLES } from "./starterArticles";

/** The date this starter wording was last revised; shown as "updated" on the site. */
const REVISED_AT = "2026-12-16T00:00:00.000Z";
const AUTHOR = "Ibhan Property Management";

export interface StarterArticle {
  slug: string;
  title: string;
  summary: string;
  category: string;
  publishedAt: string;
  featured: boolean;
  coverImage: string;
  coverAlt: string;
  sections: BlogPostSection[];
}

function insertArticle(db: SqliteDatabase, article: StarterArticle): void {
  db.prepare(
    `INSERT INTO blog_posts (
       slug, title, summary, category, read_time, published_at,
       featured, status, cover_image, cover_alt, author_name,
       body_json, created_at, updated_at
     ) VALUES (?, ?, ?, ?, '', ?, ?, 'published', ?, ?, ?, ?, ?, ?)`
  ).run(
    article.slug,
    article.title,
    article.summary,
    article.category,
    article.publishedAt,
    article.featured ? 1 : 0,
    article.coverImage,
    article.coverAlt,
    AUTHOR,
    JSON.stringify(article.sections),
    REVISED_AT,
    REVISED_AT
  );
}

/**
 * Both dates are set together here and staff edits move only updated_at, so equal
 * dates mean nobody has touched the article. The publish date rules out a staff
 * article that happens to use the same address.
 */
function refreshUntouchedArticle(db: SqliteDatabase, article: StarterArticle): void {
  db.prepare(
    `UPDATE blog_posts
     SET title = ?, summary = ?, category = ?, cover_image = ?, cover_alt = ?, author_name = ?,
         body_json = ?, created_at = ?, updated_at = ?
     WHERE slug = ? AND published_at = ? AND updated_at = created_at`
  ).run(
    article.title,
    article.summary,
    article.category,
    article.coverImage,
    article.coverAlt,
    AUTHOR,
    JSON.stringify(article.sections),
    REVISED_AT,
    REVISED_AT,
    article.slug,
    article.publishedAt
  );
}

/** Migrate any stored local JPEG cover paths to their optimised WebP equivalents. */
function migrateCoverImagesToWebp(db: SqliteDatabase): void {
  db.prepare(
    `UPDATE blog_posts
     SET cover_image = substr(cover_image, 1, length(cover_image) - 4) || '.webp'
     WHERE cover_image LIKE '/images/%.jpg'`
  ).run();
}

export function seedArticles(db: SqliteDatabase): void {
  const row = db.prepare("SELECT COUNT(*) AS total FROM blog_posts").get();
  // Only a brand-new database is filled, so an article staff delete stays deleted.
  const apply = Number(row?.total) === 0 ? insertArticle : refreshUntouchedArticle;
  for (const article of STARTER_ARTICLES) apply(db, article);
  migrateCoverImagesToWebp(db);
}
