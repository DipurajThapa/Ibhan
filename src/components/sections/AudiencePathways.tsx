"use client";

import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const PATHWAYS = {
  vacant: {
    id: "vacant" as const,
    tabLabel: "My flat is vacant",
    eyebrow: "Vacant flat care",
    headline: "Your closed flat stays aired, dry and checked on schedule.",
    photo: MEDIA_ASSETS.vacantCare,
    caption:
      "Each visit: windows opened, taps run, dated photos sent to you.",
    ctaLabel: "See property management",
    ctaHref: "/property-management",
    points: [
      {
        num: "01",
        title: "Scheduled airing & plumbing flush",
        detail:
          "We open the windows, run every tap and flush, and refill the water in the drain bends that keeps smells out.",
      },
      {
        num: "02",
        title: "Monsoon balcony & window checks",
        detail:
          "We clear balcony drains before the June rain and check window rubber and AC pipe holes for leaks.",
      },
      {
        num: "03",
        title: "Electricity and society bills",
        detail:
          "We photograph the electricity meter each month and remind you when society maintenance is due.",
      },
      {
        num: "04",
        title: "Pre-approved repair supervision",
        detail:
          "You see photos of the fault and a written quote before any technician goes in.",
      },
    ],
  },
  rental: {
    id: "rental" as const,
    tabLabel: "I want a tenant",
    eyebrow: "Rental management",
    headline: "You choose the tenant. The rent goes straight to your bank.",
    photo: MEDIA_ASSETS.occupiedCare,
    caption:
      "Society papers, tenant ID checks and a photo record at move-in.",
    ctaLabel: "See rental management",
    ctaHref: "/rental-management",
    points: [
      {
        num: "01",
        title: "Getting the flat ready, and a realistic rent",
        detail:
          "We list the small repairs worth doing first and suggest a rent range from what similar Joka flats are asking.",
      },
      {
        num: "02",
        title: "Tenant papers and police details",
        detail:
          "We collect photo ID and proof of work or study, and help you give tenant details to the local police station.",
      },
      {
        num: "03",
        title: "Rent paid straight to you",
        detail:
          "The tenant pays rent and deposit into your own Indian bank or NRO account.",
      },
      {
        num: "04",
        title: "Photos at move-in and move-out",
        detail:
          "A signed room-by-room record settles questions about the deposit when the tenant leaves.",
      },
    ],
  },
};

export function AudiencePathways() {
  const [selected, setSelected] = useState<"vacant" | "rental">("vacant");
  const current = PATHWAYS[selected];

  return (
    <section className="border-t border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-6 border-b border-[#DDD9D0] pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="type-eyebrow text-[#3D5266]">Vacant or rented</p>
            <h2 className="type-section mt-2 text-[#262924]">
              Care for vacant flats and rented homes
            </h2>
          </div>

          <div
            role="group"
            aria-label="Choose homeowner service pathway"
            className="flex flex-wrap gap-2"
          >
            {(["vacant", "rental"] as const).map((key) => {
              const active = selected === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(key)}
                  className={`min-h-[42px] rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
                    active
                      ? "bg-[#262924] text-[#FFFFFF]"
                      : "border border-[#DDD9D0] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
                  }`}
                >
                  {PATHWAYS[key].tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Editorial Architectural Image Split */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/11] overflow-hidden rounded-[12px] bg-[#EAE6DD]">
              <Image
                src={current.photo.src}
                alt={current.photo.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <p className="mt-3 text-sm text-[#5C635A]">{current.caption}</p>
          </div>

          {/* Hairline-Numbered Editorial Scope Stack */}
          <div className="lg:col-span-6">
            <p className="type-eyebrow text-[#3D5266]">{current.eyebrow}</p>
            <h3 className="mt-2 text-2xl font-semibold leading-snug text-[#262924] sm:text-[1.75rem]">
              {current.headline}
            </h3>

            <ul className="mt-6 divide-y divide-[#DDD9D0] border-t border-[#DDD9D0]">
              {current.points.map((point) => (
                <li
                  key={point.num}
                  className="grid grid-cols-[40px_1fr] gap-3 py-4"
                >
                  <span className="type-figure pt-0.5 text-sm font-semibold text-[#5B7186]">
                    {point.num}
                  </span>
                  <div>
                    <p className="text-base font-semibold text-[#262924]">
                      {point.title}
                    </p>
                    <p className="mt-1 text-sm leading-[1.6] text-[#5C635A]">
                      {point.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <Link
                href={current.ctaHref}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3D5266]"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
