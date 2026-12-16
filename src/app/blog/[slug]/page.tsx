import { formatIndiaDate } from "@/lib/formatDate";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { ArticleBody } from "@/components/blog/ArticleBody";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/seo/metadata";
import { articleSchema } from "@/lib/seo/structuredData";
import { blogRepository } from "@/lib/repositories/blogRepository";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

// The article text is sent in the first response, so it can be read without scripts.
export const instant = false;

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

const LONG_DATE = { day: "numeric", month: "long", year: "numeric" } as const;

export default async function BlogArticlePage({ params }: BlogArticlePageProps) {
  await connection();
  const { slug } = await params;
  const post = blogRepository.getPublishedPostBySlug(slug);
  if (!post) {
    notFound();
  }

  const service = post.category.startsWith("Rental")
    ? { label: "rental management", href: "/rental-management" }
    : { label: "property management", href: "/property-management" };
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
              {formatIndiaDate(post.publishedAt, LONG_DATE)}
              {post.updatedAt.slice(0, 10) > post.publishedAt.slice(0, 10) &&
                `, updated ${formatIndiaDate(post.updatedAt, LONG_DATE)}`}
            </p>
          </header>

          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-[12px] bg-[#EAE6DD]">
            <Image
              src={post.coverImage}
              alt={post.coverAlt}
              fill
              priority
              fetchPriority="high"
              sizes="(max-width: 1100px) 100vw, 1100px"
              className="object-cover"
            />
          </div>

          <ArticleBody sections={post.bodySections} />

          <div className="mx-auto mt-10 max-w-[780px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-5 text-sm leading-[1.6] text-[#5C635A]">
            <p className="font-semibold text-[#262924]">Editorial accountability</p>
            <p className="mt-1">
              Reviewed by the Ibhan Property Management Joka Operations Desk. Society checklists,
              local police verification steps, and tax notes in our guides are general educational
              information; please confirm individual tax or legal questions with a chartered
              accountant or advocate.
            </p>
          </div>

          <div className="mx-auto mt-14 max-w-[780px] space-y-6">
            <section className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
              <h2 className="text-2xl font-semibold text-[#262924]">
                Want a checklist for your own flat?
              </h2>
              <p className="mb-6 mt-2 text-base leading-[1.65] text-[#5C635A]">
                Tell us your society and we will send one on WhatsApp. If you
                would rather have us do the work, see{" "}
                <Link
                  href={service.href}
                  className="font-medium text-[#3D5266] underline underline-offset-4"
                >
                  {service.label}
                </Link>
                .
              </p>
              <EnquiryForm
                id="article"
                details={{
                  leadType: "blog_checklist_lead",
                  sourcePage: `blog:${post.slug}`,
                  metadata: { articleSlug: post.slug, articleTitle: post.title },
                }}
                requiredConsentLabel="Send it to me on WhatsApp"
                submitLabel="Send me the checklist"
              />
            </section>

            <NewsletterSignupSection sourcePage={`blog:${post.slug}`} />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="border-t border-[#DDD9D0] bg-[#EAE6DD]/45 py-14">
          <div className="mx-auto max-w-[1100px] px-5 sm:px-8 lg:px-10">
            <h2 className="text-2xl font-semibold text-[#262924]">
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
