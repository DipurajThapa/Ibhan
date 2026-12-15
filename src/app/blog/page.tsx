import { BlogIndexClient } from "@/components/blog/BlogIndexClient";
import { blogRepository } from "@/lib/repositories/blogRepository";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Joka Homeowner Blog & Guides | Ibhan Property Management",
  description:
    "Practical field notes and homeowner checklists from Joka, Kolkata: flat care, monsoon preparation, society permissions, and remote ownership.",
  alternates: { canonical: "/blog" },
};

async function LiveBlogPosts() {
  await connection();
  const posts = blogRepository.listPublishedPosts();
  return <BlogIndexClient posts={posts} />;
}

export default function BlogPage() {
  return (
    <>
      <section className="border-b border-[#D8D3C7] bg-[#F5F3EE] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-medium text-[#52564F]"
          >
            <Link href="/" className="hover:text-[#262924]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#262924]">Blog</span>
          </nav>

          <div className="mt-6 max-w-3xl">
            <div className="flex items-center gap-3">
              <span className="h-[1px] w-8 bg-[#5B7186]" aria-hidden="true" />
              <p className="type-eyebrow text-[#5B7186]">
                Ibhan Editorial Notes · Joka, Kolkata
              </p>
            </div>
            <h1 className="type-hero mt-4 text-[#262924]">
              Practical guides for Joka homeowners.
            </h1>
            <p className="type-lead mt-4 text-[#52564F]">
              Written directly from residential inspections across Godrej Se7en,
              DTC Southern Heights, PS The 102, and neighbourhood homes in Joka.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[#F5F3EE] py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <Suspense
            fallback={
              <div className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-8 text-base text-[#52564F]">
                Loading Joka homeowner articles...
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
