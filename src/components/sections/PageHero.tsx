import { Reveal } from "@/components/motion/MotionPrimitives";
import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeroProps {
  breadcrumbs: BreadcrumbItem[];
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
    <section className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-14 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-[#5C635A]"
        >
          {breadcrumbs.map((item, idx) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <ChevronRight
                  className="h-4 w-4 text-[#5C635A]"
                  aria-hidden="true"
                />
              )}
              {item.href ? (
                <Link
                  href={item.href}
                  className="underline decoration-[#DDD9D0] underline-offset-4 transition-colors duration-150 hover:text-[#262924]"
                >
                  {item.label}
                </Link>
              ) : (
                <span className="font-medium text-[#262924]">{item.label}</span>
              )}
            </span>
          ))}
        </nav>

        <Reveal>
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              {secondaryLabel && secondaryHref && (
                <Link
                  href={secondaryHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-6 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
                >
                  <span>{secondaryLabel}</span>
                </Link>
              )}
            </div>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
}
