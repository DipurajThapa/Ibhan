import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import type { Crumb } from "@/lib/seo/structuredData";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface PageHeroProps {
  breadcrumbs: Crumb[];
  eyebrow: string;
  titlePlain: string;
  titleItalic?: string;
  intro: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export function PageHero({
  breadcrumbs,
  eyebrow,
  titlePlain,
  titleItalic,
  intro,
  ctaLabel,
  ctaHref,
  secondaryLabel,
  secondaryHref,
}: PageHeroProps) {
  const fullTitle = titleItalic ? `${titlePlain} ${titleItalic}` : titlePlain;

  return (
    <section className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <Breadcrumbs crumbs={breadcrumbs} />

        <div className="reveal">
          <p className="type-eyebrow text-[#3D5266]">{eyebrow}</p>
          <h1 className="mt-3 text-[2.25rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#262924] sm:text-5xl sm:leading-[1.12]">
            {fullTitle}
          </h1>
          <p className="type-lead measure-prose mt-4 text-[#1E211D]">
            {intro}
          </p>

          {(ctaLabel && ctaHref) || (secondaryLabel && secondaryHref) ? (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {ctaLabel && ctaHref && (
                <Link
                  href={ctaHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              {secondaryLabel && secondaryHref && (
                <Link
                  href={secondaryHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#767D73] bg-[#FFFFFF] px-6 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
                >
                  <span>{secondaryLabel}</span>
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
