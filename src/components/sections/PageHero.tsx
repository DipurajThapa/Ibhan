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
    <section className="bg-[#F5F3EE] py-8 sm:py-12">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <Breadcrumbs crumbs={breadcrumbs} />

        <div
          className={
            photo
              ? "grid items-center gap-8 lg:grid-cols-12 lg:gap-12"
              : undefined
          }
        >
          <div className={photo ? "lg:col-span-7" : undefined}>
            <h1 className="text-[2rem] font-bold leading-[1.14] tracking-[-0.02em] text-[#262924] sm:text-[2.625rem] lg:text-[2.875rem]">
              {title}
            </h1>
            <p
              className={`type-lead mt-4 text-[#1E211D] ${
                photo ? "max-w-2xl" : "max-w-4xl"
              }`}
            >
              {intro}
            </p>

            {cta && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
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
            <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD] lg:col-span-5">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
