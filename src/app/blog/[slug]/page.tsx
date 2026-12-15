import { ArticleChecklistLeadForm } from "@/components/forms/leads/ArticleChecklistLeadForm";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { SITE_CONFIG } from "@/config/site";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

interface BlogArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = blogRepository.getPublishedPostBySlug(slug);
  if (!post) {
    return {
      title: "Article not found | Ibhan Property Management",
    };
  }
  return {
    title: `${post.title} | Ibhan Blog`,
    description: post.summary,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.summary,
      type: "article",
      images: [{ url: post.coverImage, alt: post.coverAlt }],
    },
  };
}

function formatPublishedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

async function LiveBlogArticle({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const post = blogRepository.getPublishedPostBySlug(slug);
  if (!post) {
    notFound();
  }

  const related = blogRepository.listRelatedPublishedPosts(slug, 2);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    image: `${SITE_CONFIG.siteUrl}${post.coverImage}`,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: {
      "@type": "Organization",
      name: post.authorName,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_CONFIG.brandName,
    },
  };

  return (
    <>
      <article className="bg-[#F5F3EE] pb-16 pt-10 sm:pt-14">
        <div className="mx-auto max-w-[1100px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#262924] hover:text-[#3D5266]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All blog articles</span>
            </Link>
            <span className="type-eyebrow text-[#5B7186]">
              {post.category} · {post.readTime}
            </span>
          </div>

          <header className="mt-8 max-w-3xl">
            <h1 className="type-hero text-[#262924]">{post.title}</h1>
            <p className="type-lead mt-4 text-[#52564F]">{post.summary}</p>
            <p className="mt-4 text-sm text-[#52564F]">
              By <span className="font-medium text-[#262924]">{post.authorName}</span> ·{" "}
              {formatPublishedDate(post.publishedAt)}
            </p>
          </header>

          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-[14px] bg-[#EAE6DD]">
            <Image
              src={post.coverImage}
              alt={post.coverAlt}
              fill
              priority
              sizes="(max-width: 1100px) 100vw, 1100px"
              className="object-cover"
            />
          </div>

          <div className="measure-prose mx-auto mt-12 space-y-10">
            {post.bodySections.map((sec, idx) => (
              <section key={idx} className="space-y-4">
                {sec.heading && (
                  <h2 className="text-2xl font-semibold text-[#262924]">
                    {sec.heading}
                  </h2>
                )}
                {sec.paragraphs.map((paragraph, pIdx) => (
                  <p
                    key={pIdx}
                    className="text-[17px] leading-[1.75] text-[#1E211D]"
                  >
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>

          {/* Editorial Consultation & Newsletter Strip */}
          <div className="mx-auto mt-14 max-w-[780px] rounded-[14px] border border-[#D8D3C7] bg-[#FFFFFF] p-7 sm:p-10">
            <p className="type-eyebrow text-[#5B7186]">Local Supervision in Joka</p>
            <h2 className="mt-2 text-2xl font-semibold text-[#262924]">
              Need help looking after a flat or home in Joka?
            </h2>
            <p className="mt-2 text-base leading-[1.65] text-[#52564F]">
              Share brief details about your apartment in Godrej Se7en, DTC
              Southern Heights, PS The 102, or an independent home in Joka.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
              >
                <span>Start property brief</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/property-management"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#D8D3C7] px-6 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
              >
                Explore care plans
              </Link>
            </div>

            <ArticleChecklistLeadForm
              articleSlug={post.slug}
              articleTitle={post.title}
            />
          </div>

          <div className="mx-auto mt-10 max-w-[780px] overflow-hidden rounded-[14px] border border-[#D8D3C7]">
            <NewsletterSignupSection
              sourcePage={`blog:${post.slug}`}
              surface="white"
            />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="border-t border-[#D8D3C7] bg-[#EAE6DD]/45 py-14">
          <div className="mx-auto max-w-[1100px] px-5 sm:px-8 lg:px-10">
            <p className="type-eyebrow text-[#5B7186]">Further reading</p>
            <h2 className="mt-2 text-2xl font-semibold text-[#262924]">
              More from the Ibhan Joka Blog
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-2">
              {related.map((item) => (
                <article key={item.slug} className="group flex flex-col">
                  <Link
                    href={`/blog/${item.slug}`}
                    className="relative aspect-[16/10] overflow-hidden rounded-[12px] bg-[#EAE6DD]"
                  >
                    <Image
                      src={item.coverImage}
                      alt={item.coverAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 520px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>
                  <p className="type-eyebrow mt-4 text-[#5B7186]">
                    {item.category} · {item.readTime}
                  </p>
                  <h3 className="mt-1.5 text-xl font-semibold text-[#262924]">
                    <Link
                      href={`/blog/${item.slug}`}
                      className="hover:text-[#3D5266]"
                    >
                      {item.title}
                    </Link>
                  </h3>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}

export default function BlogArticlePage({ params }: BlogArticlePageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1100px] px-5 py-16 text-base text-[#52564F]">
          Loading article...
        </div>
      }
    >
      <LiveBlogArticle params={params} />
    </Suspense>
  );
}
