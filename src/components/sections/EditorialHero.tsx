"use client";

import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const HERO_SLIDES = [
  {
    id: "01",
    label: "Sunlit Joka Residence",
    asset: MEDIA_ASSETS.heroEditorialInterior,
  },
  {
    id: "02",
    label: "Joka Gated Towers",
    asset: MEDIA_ASSETS.heroArchitectural,
  },
  {
    id: "03",
    label: "Mid-Rise Neighbourhood Homes",
    asset: MEDIA_ASSETS.heroResidence,
  },
] as const;

export function EditorialHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  // A photo is downloaded the first time it is chosen, not on every visit.
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set([0]));

  return (
    <section className="relative overflow-hidden bg-[#F5F3EE]">
      {/* Right-weighted full-bleed architectural photography layer */}
      <div className="relative mx-auto max-w-[1440px] lg:min-h-[680px]">
        <div className="relative h-[320px] w-full sm:h-[400px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[74%]">
          {HERO_SLIDES.map((slide, idx) => {
            if (!opened.has(idx)) return null;
            const visible = idx === activeIndex;
            return (
              <div
                key={slide.id}
                aria-hidden={!visible}
                className={`absolute inset-0 transition-opacity duration-500 ease-out motion-reduce:transition-none ${
                  visible ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <Image
                  src={slide.asset.src}
                  alt={slide.asset.alt}
                  fill
                  priority={idx === 0}
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  sizes="(max-width: 1024px) 100vw, 74vw"
                  className="object-cover object-center lg:object-[68%_50%]"
                />
              </div>
            );
          })}

          {/* Mobile soft bottom fade into Warm Linen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#F5F3EE] via-[#F5F3EE]/15 to-transparent lg:hidden"
          />

          {/* Desktop left atmospheric fade matching architectural reference */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block lg:absolute lg:inset-0"
            style={{
              background:
                "linear-gradient(90deg, #F5F3EE 0%, rgba(245,243,238,0.97) 26%, rgba(245,243,238,0.78) 46%, rgba(245,243,238,0.16) 70%, rgba(245,243,238,0) 100%)",
            }}
          />
        </div>

        {/* Left Editorial Typography & Trust Strip */}
        <div className="relative z-10 mx-auto flex max-w-[1320px] flex-col justify-between px-5 pb-10 pt-6 sm:px-8 lg:min-h-[680px] lg:px-10 lg:pb-10 lg:pt-14">
          <div className="max-w-[560px]">
            <div className="flex items-center gap-3">
              <span className="h-[1px] w-8 bg-[#5B7186]" aria-hidden="true" />
              <p className="type-eyebrow text-[#3D5266]">
                Property management in Joka, Kolkata
              </p>
            </div>

            <h1 className="mt-5 text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.025em] text-[#262924] sm:text-[3.25rem] lg:text-[3.75rem]">
              Your Joka home,
              <br />
              quietly cared for.
            </h1>

            <p className="type-lead mt-5 max-w-[490px] text-[#5C635A]">
              We check vacant flats, manage tenants and supervise repairs in
              Godrej Se7en, DTC Southern Heights, PS The 102 and homes across
              Joka. You see photos and approve every cost.
            </p>

            {/* Primary single Brushed Brass action per viewport + calm secondary anchor */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/property-management"
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#D4943A] px-7 text-[15px] font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
              >
                <span>See how we look after homes</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#quick-brief"
                className="inline-flex min-h-[48px] items-center rounded-full border border-[#767D73]/70 bg-[#FFFFFF]/80 px-6 text-[15px] font-medium text-[#262924] backdrop-blur-sm transition-colors duration-150 hover:bg-[#FFFFFF]"
              >
                Tell us about your home
              </Link>
            </div>

            {/* 3-Column Hairline-Divided Factual Proof Strip (no invented vanity numbers) */}
            <div className="mt-10 grid grid-cols-1 gap-5 border-t border-[#DDD9D0] pt-6 sm:grid-cols-3 sm:gap-0">
              <div className="sm:pr-5">
                <p className="text-[17px] font-semibold text-[#262924]">
                  Godrej Se7en, DTC, PS The 102
                </p>
                <p className="mt-1 text-xs leading-snug text-[#5C635A]">
                  Societies we cover in Joka
                </p>
              </div>
              <div className="sm:border-l sm:border-[#DDD9D0] sm:px-5">
                <p className="text-[17px] font-semibold text-[#262924]">
                  Photo reports
                </p>
                <p className="mt-1 text-xs leading-snug text-[#5C635A]">
                  Dated photos after each visit
                </p>
              </div>
              <div className="sm:border-l sm:border-[#DDD9D0] sm:pl-5">
                <p className="text-[17px] font-semibold text-[#262924]">
                  You approve
                </p>
                <p className="mt-1 text-xs leading-snug text-[#5C635A]">
                  A written quote before any repair
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Editorial Rail with interactive 01 02 03 slide selector */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#DDD9D0]/80 pt-5">
            <div className="flex items-center gap-3">
              <span className="h-[1px] w-7 bg-[#767D73]" aria-hidden="true" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C635A]">
                Relieved. Every detail is already handled.
              </p>
            </div>

            <div
              role="group"
              aria-label="Hero photograph switcher"
              className="flex items-center gap-3"
            >
              <span className="hidden h-[1px] w-8 bg-[#767D73] sm:inline-block" aria-hidden="true" />
              {HERO_SLIDES.map((slide, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    data-testid={`hero-slide-${slide.id}`}
                    aria-label={`View ${slide.label} (${slide.id})`}
                    aria-pressed={active}
                    onClick={() => {
                      setActiveIndex(idx);
                      setOpened((prev) => new Set(prev).add(idx));
                    }}
                    className={`type-figure min-h-[36px] min-w-[36px] rounded-full px-2 text-xs transition-colors duration-150 ${
                      active
                        ? "bg-[#262924] font-semibold text-[#FFFFFF]"
                        : "text-[#5C635A] hover:bg-[#EAE6DD] hover:text-[#262924]"
                    }`}
                  >
                    {slide.id}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
