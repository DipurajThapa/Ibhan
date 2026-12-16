import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import type { MediaAsset } from "@/config/media";
import type { Crumb } from "@/lib/seo/structuredData";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface PageHeroProps {
  breadcrumbs: Crumb[];
  title: string;
  intro: string;
  photo?: MediaAsset;
  cta?: { label: string; href: string };
  secondary?: { label: string; href: string };
}

export function PageHero({ breadcrumbs, title, intro, photo, cta, secondary }: PageHeroProps) {
  return (
    <section className="bg-[#F5F3EE] py-10 sm:py-14">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <Breadcrumbs crumbs={breadcrumbs} />

        <div className={photo ? "grid items-center gap-10 lg:grid-cols-2 lg:gap-12" : undefined}>
          <div>
            <h1 className="text-[2.25rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#262924] sm:text-5xl sm:leading-[1.12]">
              {title}
            </h1>
            <p className="type-lead measure-prose mt-4 text-[#1E211D]">{intro}</p>

            {cta && (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href={cta.href} className="btn btn-brass">
                  <span>{cta.label}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
                {secondary && (
                  <Link href={secondary.href} className="btn btn-outline">
                    {secondary.label}
                  </Link>
                )}
              </div>
            )}
          </div>

          {photo && (
            <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
