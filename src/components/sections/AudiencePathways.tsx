"use client";

import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const PATHWAYS = {
  vacant: {
    id: "vacant" as const,
    tabLabel: "For Vacant & NRI Owners",
    eyebrow: "Vacant Flat & House Stewardship",
    headline: "Keep your closed Joka home fresh, dry, and checked on schedule.",
    photo: MEDIA_ASSETS.vacantCare,
    caption:
      "Monthly opening, airing, plumbing flush & timestamped interior inspection photos.",
    ctaLabel: "Explore Property Management",
    ctaHref: "/property-management",
    points: [
      {
        num: "01",
        title: "Scheduled airing & plumbing flush",
        detail:
          "Windows opened, every tap and flush tested, and P-traps refilled so damp odours and seized washers never build up.",
      },
      {
        num: "02",
        title: "Monsoon balcony & window checks",
        detail:
          "Scupper drains cleared ahead of June showers with frame rubber and AC sleeves checked for seepage.",
      },
      {
        num: "03",
        title: "CESC & housing society tracking",
        detail:
          "Monthly electricity meter readings photographed alongside society maintenance clearance reminders.",
      },
      {
        num: "04",
        title: "Pre-approved repair supervision",
        detail:
          "Detailed photo proof and written quote shared before any technician enters with your keys.",
      },
    ],
  },
  rental: {
    id: "rental" as const,
    tabLabel: "For Owners Seeking Tenants",
    eyebrow: "Rental & Tenancy Administration",
    headline: "Verified family or working tenants, direct bank rent, calm renewals.",
    photo: MEDIA_ASSETS.occupiedCare,
    caption:
      "Society NOC coordination, KYC verification & documented move-in inventory.",
    ctaLabel: "Explore Rental Management",
    ctaHref: "/rental-management",
    points: [
      {
        num: "01",
        title: "Preparation & fair local rent guide",
        detail:
          "Pre-listing snags resolved first with a practical rent range matched to current Joka gated complexes.",
      },
      {
        num: "02",
        title: "Strict KYC & police intimation",
        detail:
          "Government ID, employer or institute confirmation, and local police intimation submitted properly before keys move.",
      },
      {
        num: "03",
        title: "Direct rent straight to your bank",
        detail:
          "Monthly rent and security deposit go directly from tenant to your designated Indian bank or NRO account.",
      },
      {
        num: "04",
        title: "Move-in & move-out photo inventory",
        detail:
          "Room-by-room signed condition records protect deposit clarity when an agreement concludes.",
      },
    ],
  },
};

export function AudiencePathways() {
  const [selected, setSelected] = useState<"vacant" | "rental">("vacant");
  const current = PATHWAYS[selected];

  return (
    <section className="border-t border-[#D8D3C7] bg-[#F5F3EE] py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-6 border-b border-[#D8D3C7] pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="type-eyebrow text-[#5B7186]">How We Work With You</p>
            <h2 className="type-section mt-2 text-[#262924]">
              Built for vacant and rented homes
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Choose homeowner service pathway"
            className="flex flex-wrap gap-2"
          >
            {(["vacant", "rental"] as const).map((key) => {
              const active = selected === key;
              return (
                <button
                  key={key}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelected(key)}
                  className={`min-h-[42px] rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
                    active
                      ? "bg-[#262924] text-[#FFFFFF]"
                      : "border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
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
            <div className="relative aspect-[16/11] overflow-hidden rounded-[14px] bg-[#EAE6DD]">
              <Image
                src={current.photo.src}
                alt={current.photo.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <p className="mt-3 text-sm text-[#52564F]">{current.caption}</p>
          </div>

          {/* Hairline-Numbered Editorial Scope Stack */}
          <div className="lg:col-span-6">
            <p className="type-eyebrow text-[#5B7186]">{current.eyebrow}</p>
            <h3 className="mt-2 text-2xl font-semibold leading-snug text-[#262924] sm:text-[1.75rem]">
              {current.headline}
            </h3>

            <ul className="mt-6 divide-y divide-[#D8D3C7] border-t border-[#D8D3C7]">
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
                    <p className="mt-1 text-sm leading-[1.6] text-[#52564F]">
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
