import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { BlogIndexClient } from "@/components/blog/BlogIndexClient";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata = pageMetadata({
  title: "Guides for Joka Flat Owners: Rent, Repairs, NRI | Ibhan",
  description:
    "Practical guides for people who own a flat in Joka, Kolkata: renting out, society papers, monsoon checks and managing a home from abroad.",
  path: "/blog",
});

async function LiveBlogPosts() {
  await connection();
  const posts = blogRepository.listPublishedPosts();
  return (
    <BlogIndexClient
      posts={posts}
      searchWords={blogRepository.searchWordsByPost()}
    />
  );
}

export default function BlogPage() {
  return (
    <>
      <section className="border-b border-[#DDD9D0] bg-[#F5F3EE] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <Breadcrumbs crumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]} />

          <div className="mt-6 max-w-3xl">
            <div className="flex items-center gap-3">
              <span className="h-[1px] w-8 bg-[#5B7186]" aria-hidden="true" />
              <p className="type-eyebrow text-[#3D5266]">
                Ibhan blog
              </p>
            </div>
            <h1 className="type-hero mt-4 text-[#262924]">
              Guides for Joka flat owners
            </h1>
            <p className="type-lead mt-4 text-[#5C635A]">
              Checklists and plain answers on renting out, society papers, monsoon
              checks and looking after a home you do not live in.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[#F5F3EE] py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <Suspense
            fallback={
              <div className="min-h-[1400px] text-base text-[#5C635A]">
                Loading articles...
              </div>
            }
          >
            <LiveBlogPosts />
          </Suspense>
        </div>
      </section>
    </>
  );
}
