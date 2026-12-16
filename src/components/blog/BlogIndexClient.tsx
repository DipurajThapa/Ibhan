"use client";

import { BLOG_CATEGORIES, type BlogPostSummary } from "@/lib/blog/types";
import { ArrowRight, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

interface BlogIndexClientProps {
  posts: BlogPostSummary[];
  searchWords: Record<number, string>;
}

function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function BlogIndexClient({ posts, searchWords }: BlogIndexClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Only topics that have something to read get a button.
  const categories = BLOG_CATEGORIES.filter((category) =>
    posts.some((post) => post.category === category)
  );

  const wanted = searchQuery.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const filteredPosts = posts.filter((post) => {
    if (selectedCategory !== "all" && post.category !== selectedCategory) {
      return false;
    }
    return wanted.every((word) => searchWords[post.id]?.includes(word));
  });

  const leadPost = filteredPosts[0];
  const restPosts = filteredPosts.slice(1);

  return (
    <div className="space-y-12">
      {/* Category & Search Toolbar */}
      <div className="flex flex-col justify-between gap-4 border-y border-[#DDD9D0] py-5 lg:flex-row lg:items-center">
        <div
          role="group"
          aria-label="Filter articles by topic"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`min-h-[44px] rounded-full px-4 text-sm font-medium transition-colors duration-150 ${
              selectedCategory === "all"
                ? "bg-[#262924] text-[#FFFFFF]"
                : "border border-[#DDD9D0] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
            }`}
          >
            All articles
          </button>
          {categories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[44px] rounded-full px-4 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#262924] text-[#FFFFFF]"
                    : "border border-[#DDD9D0] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[260px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B7186]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search blog articles"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Joka guides..."
            className="min-h-[44px] w-full rounded-full border border-[#767D73] bg-[#FFFFFF] pl-10 pr-4 text-base text-[#1E211D]"
          />
        </div>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-10 text-center text-base text-[#5C635A]">
          No articles matched your filter. Try clearing your search query or
          selecting All articles.
        </div>
      ) : (
        <>
          {/* Lead Editorial Feature */}
          {leadPost && (
            <article
              data-testid={`blog-card-${leadPost.slug}`}
              className="grid items-center gap-8 border-b border-[#DDD9D0] pb-12 lg:grid-cols-12 lg:gap-12"
            >
              <Link
                href={`/blog/${leadPost.slug}`}
                className="group relative aspect-[16/10] overflow-hidden rounded-[12px] bg-[#EAE6DD] lg:col-span-7"
              >
                <Image
                  src={leadPost.coverImage}
                  alt={leadPost.coverAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                />
              </Link>

              <div className="lg:col-span-5">
                <p className="type-eyebrow text-[#3D5266]">
                  {leadPost.category} · {leadPost.readTime}
                </p>
                <h2 className="mt-3 text-2xl font-semibold leading-snug text-[#262924] sm:text-3xl">
                  <Link
                    href={`/blog/${leadPost.slug}`}
                    className="transition-colors duration-150 hover:text-[#3D5266]"
                  >
                    {leadPost.title}
                  </Link>
                </h2>
                <p className="mt-4 text-base leading-[1.65] text-[#5C635A]">
                  {leadPost.summary}
                </p>
                <p className="mt-4 text-xs font-medium text-[#5C635A]">
                  {leadPost.authorName} ·{" "}
                  {formatPublishedDate(leadPost.publishedAt)}
                </p>
                <Link
                  href={`/blog/${leadPost.slug}`}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 hover:text-[#3D5266]"
                >
                  <span>Read full article</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          )}

          {/* Editorial Grid */}
          {restPosts.length > 0 && (
            <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
              {restPosts.map((post) => (
                <article
                  key={post.slug}
                  data-testid={`blog-card-${post.slug}`}
                  className="group flex flex-col"
                >
                  <Link
                    href={`/blog/${post.slug}`}
                    className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[#EAE6DD]"
                  >
                    <Image
                      src={post.coverImage}
                      alt={post.coverAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </Link>

                  <div className="mt-4 flex flex-1 flex-col">
                    <p className="type-eyebrow text-[#3D5266]">
                      {post.category} · {post.readTime}
                    </p>
                    <h3 className="mt-2 text-xl font-semibold leading-snug text-[#262924]">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="transition-colors duration-150 hover:text-[#3D5266]"
                      >
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-2.5 flex-1 text-sm leading-[1.6] text-[#5C635A]">
                      {post.summary}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#DDD9D0] pt-3 text-xs text-[#5C635A]">
                      <span>{formatPublishedDate(post.publishedAt)}</span>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#262924] hover:text-[#3D5266]"
                      >
                        <span>Read</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
