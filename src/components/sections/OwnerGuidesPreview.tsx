import { blogRepository } from "@/lib/repositories/blogRepository";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

const SHOWN = 4;

/** Holds the space while articles load, so the page below does not jump. */
export function OwnerGuidesFallback() {
  return (
    <section
      id="owner-guides"
      aria-busy="true"
      className="min-h-[1100px] border-t border-[#DDD9D0] bg-[#F5F3EE] lg:min-h-[900px]"
    />
  );
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export async function OwnerGuidesPreview({
  eyebrow = "Ibhan blog",
}: {
  eyebrow?: string;
}) {
  await connection();
  const posts = blogRepository.listPublishedPosts({ limit: SHOWN });
  const leadPost = posts[0];
  const secondaryPosts = posts.slice(1);

  return (
    <section
      id="owner-guides"
      className="border-t border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="reveal">
          <div className="flex flex-col justify-between gap-4 border-b border-[#DDD9D0] pb-6 md:flex-row md:items-end">
            <div>
              <p className="type-eyebrow text-[#3D5266]">
                {eyebrow}
              </p>
              <h2 className="type-section mt-2 text-[#262924]">
                Guides for Joka flat owners
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 transition-colors duration-150 hover:text-[#3D5266]"
            >
              <span>Browse all articles</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {posts.length === 0 ? (
          <p className="mt-8 text-base text-[#5C635A]">
            New guides are on the way.
          </p>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Lead Editorial Feature */}
            {leadPost && (
              <article className="group lg:col-span-7">
                <Link
                  href={`/blog/${leadPost.slug}`}
                  className="relative block aspect-[16/10] overflow-hidden rounded-[12px] bg-[#EAE6DD]"
                >
                  <Image
                    src={leadPost.coverImage}
                    alt={leadPost.coverAlt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </Link>
                <div className="mt-5">
                  <p className="type-eyebrow text-[#3D5266]">
                    {leadPost.category} · {leadPost.readTime}
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold leading-snug text-[#262924]">
                    <Link
                      href={`/blog/${leadPost.slug}`}
                      className="transition-colors duration-150 hover:text-[#3D5266]"
                    >
                      {leadPost.title}
                    </Link>
                  </h3>
                  <p className="mt-2.5 max-w-xl text-base leading-[1.65] text-[#5C635A]">
                    {leadPost.summary}
                  </p>
                  <Link
                    href={`/blog/${leadPost.slug}`}
                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 hover:text-[#3D5266]"
                  >
                    <span>Read full article</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            )}

            {/* Right Hairline-Separated Article Stack */}
            <div className="divide-y divide-[#DDD9D0] border-t border-[#DDD9D0] lg:col-span-5 lg:border-t-0">
              {secondaryPosts.map((post) => (
                <article
                  key={post.slug}
                  className="group flex gap-4 py-5 first:pt-0 last:pb-0"
                >
                  <Link
                    href={`/blog/${post.slug}`}
                    className="relative h-24 w-28 shrink-0 overflow-hidden rounded-[10px] bg-[#EAE6DD] sm:h-28 sm:w-36"
                  >
                    <Image
                      src={post.coverImage}
                      alt={post.coverAlt}
                      fill
                      sizes="144px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-center">
                    <p className="type-eyebrow text-[#3D5266]">
                      {post.category}
                    </p>
                    <h3 className="mt-1 text-base font-semibold leading-snug text-[#262924]">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="transition-colors duration-150 hover:text-[#3D5266]"
                      >
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-xs text-[#5C635A]">
                      {post.readTime} · {formatDate(post.publishedAt)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
