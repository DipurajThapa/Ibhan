import { BlogIndexClient } from "@/components/blog/BlogIndexClient";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { PageHero } from "@/components/sections/PageHero";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { connection } from "next/server";

export const metadata = pageMetadata({
  title: "Guides for Joka Flat Owners: Rent, Repairs, NRI | Ibhan",
  description:
    "Practical guides for people who own a flat in Joka, Kolkata: renting out, society papers, monsoon checks and managing a home from abroad.",
  path: "/blog",
});

// The articles are sent in the first response, so they can be read without scripts.
export const instant = false;

export default async function BlogPage() {
  await connection();
  const posts = blogRepository.listPublishedPosts();
  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]}
        title="Guides for Joka flat owners"
        intro="Checklists and plain answers on renting out, society papers, monsoon checks and looking after a home you do not live in."
      />

      <section className="bg-[#F5F3EE] pb-14 sm:pb-20">
        <div className="mx-auto max-w-[1320px] space-y-14 px-5 sm:px-8 lg:px-10">
          <BlogIndexClient
            posts={posts}
            searchWords={blogRepository.searchWordsByPost()}
          />
          <NewsletterSignupSection sourcePage="blog" />
        </div>
      </section>
    </>
  );
}
