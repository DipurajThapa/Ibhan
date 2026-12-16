import { ArticleChecklistLeadForm } from "@/components/forms/leads/ArticleChecklistLeadForm";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { ArticleBody } from "@/components/blog/ArticleBody";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/seo/metadata";
import { articleSchema } from "@/lib/seo/structuredData";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { ArrowRight } from "lucide-react";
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
  return pageMetadata({
    title: `${post.title} | Ibhan`,
    description: post.summary,
    path: `/blog/${post.slug}`,
    article: {
      image: post.coverImage,
      imageAlt: post.coverAlt,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
    },
  });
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

  return (
    <>
      <article className="bg-[#F5F3EE] pb-16 pt-10 sm:pt-14">
        <div className="mx-auto max-w-[1100px] px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            crumbs={[
              { label: "Home", href: "/" },
              { label: "Blog", href: "/blog" },
              { label: post.title },
            ]}
          />

          <header className="max-w-3xl">
            <p className="type-eyebrow mb-3 text-[#3D5266]">
              {post.category} · {post.readTime}
            </p>
            <h1 className="type-hero text-[#262924]">{post.title}</h1>
            <p className="type-lead mt-4 text-[#5C635A]">{post.summary}</p>
            <p className="mt-4 text-sm text-[#5C635A]">
              By <span className="font-medium text-[#262924]">{post.authorName}</span> ·{" "}
              {formatPublishedDate(post.publishedAt)}
              {post.updatedAt.slice(0, 10) > post.publishedAt.slice(0, 10) &&
                `, updated ${formatPublishedDate(post.updatedAt)}`}
            </p>
          </header>

          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-[12px] bg-[#EAE6DD]">
            <Image
              src={post.coverImage}
              alt={post.coverAlt}
              fill
              priority
              sizes="(max-width: 1100px) 100vw, 1100px"
              className="object-cover"
            />
          </div>

          <ArticleBody sections={post.bodySections} />

          {/* Editorial Consultation & Newsletter Strip */}
          <div className="mx-auto mt-14 max-w-[780px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-7 sm:p-10">
            <p className="type-eyebrow text-[#3D5266]">Ibhan in Joka</p>
            <h2 className="mt-2 text-2xl font-semibold text-[#262924]">
              Need help looking after a flat or home in Joka?
            </h2>
            <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">
              We visit, send photos and supervise repairs you approve. Tell us
              about your home and a named person will reply.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3D5266]"
              >
                <span>Tell us about your home</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/property-management"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#DDD9D0] px-6 text-sm font-semibold text-[#262924] hover:bg-[#EAE6DD]"
              >
                See property management
              </Link>
            </div>

            <ArticleChecklistLeadForm
              articleSlug={post.slug}
              articleTitle={post.title}
            />
          </div>

          <div className="mx-auto mt-10 max-w-[780px] overflow-hidden rounded-[12px] border border-[#DDD9D0]">
            <NewsletterSignupSection
              sourcePage={`blog:${post.slug}`}
              surface="white"
            />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="border-t border-[#DDD9D0] bg-[#EAE6DD]/45 py-14">
          <div className="mx-auto max-w-[1100px] px-5 sm:px-8 lg:px-10">
            <p className="type-eyebrow text-[#3D5266]">Read next</p>
            <h2 className="mt-2 text-2xl font-semibold text-[#262924]">
              More guides for owners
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
                  <p className="type-eyebrow mt-4 text-[#3D5266]">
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

      <JsonLd data={articleSchema(post)} />
    </>
  );
}

export default function BlogArticlePage({ params }: BlogArticlePageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1100px] px-5 py-16 text-base text-[#5C635A]">
          Loading article...
        </div>
      }
    >
      <LiveBlogArticle params={params} />
    </Suspense>
  );
}
