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

const LEGACY_STARTER_SLUGS = new Set([
  "5-checks-before-you-rent-out-your-flat-joka",
  "monsoon-prep-checklist-kolkata-flats",
  "managing-joka-flat-from-another-city-or-abroad",
  "what-joka-housing-societies-ask-before-tenant-move-in",
]);

export function seedArticles(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS seeded_starter_articles (
      slug TEXT PRIMARY KEY,
      seeded_at TEXT NOT NULL
    )
  `);

  const postRow = db.prepare("SELECT COUNT(*) AS total FROM blog_posts").get();
  const seededRow = db.prepare("SELECT COUNT(*) AS total FROM seeded_starter_articles").get();
  const hasPosts = Number(postRow?.total || 0) > 0;
  const hasSeedLog = Number(seededRow?.total || 0) > 0;

  // Backfill seed log for databases created before seeded_starter_articles existed
  // so deleted legacy starter articles are never re-inserted.
  if (hasPosts && !hasSeedLog) {
    const mark = db.prepare(
      "INSERT OR IGNORE INTO seeded_starter_articles (slug, seeded_at) VALUES (?, ?)"
    );
    for (const slug of LEGACY_STARTER_SLUGS) {
      mark.run(slug, REVISED_AT);
    }
  }

  const isSeeded = db.prepare("SELECT 1 FROM seeded_starter_articles WHERE slug = ? LIMIT 1");
  const existsInBlog = db.prepare("SELECT 1 FROM blog_posts WHERE slug = ? LIMIT 1");
  const markSeeded = db.prepare(
    "INSERT OR IGNORE INTO seeded_starter_articles (slug, seeded_at) VALUES (?, ?)"
  );

  for (const article of STARTER_ARTICLES) {
    if (!hasPosts || (!isSeeded.get(article.slug) && !existsInBlog.get(article.slug))) {
      insertArticle(db, article);
    } else {
      refreshUntouchedArticle(db, article);
    }
    markSeeded.run(article.slug, REVISED_AT);
  }

  migrateCoverImagesToWebp(db);
}
