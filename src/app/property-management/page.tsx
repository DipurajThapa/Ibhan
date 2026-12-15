import { MaintenanceEstimateForm } from "@/components/forms/leads/MaintenanceEstimateForm";
import { PropertyCareLeadForm } from "@/components/forms/leads/PropertyCareLeadForm";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { PropertyGuidesHub } from "@/components/sections/PropertyGuidesHub";
import { PropertyManagementScopeTabs } from "@/components/sections/PropertyManagementScopeTabs";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import { guidesRepository } from "@/lib/repositories/guidesRepository";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CloudRain,
  Droplets,
  KeyRound,
  Zap,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

const propertyService = SERVICES_DATA["property-management"];
const maintenanceService = SERVICES_DATA.maintenance;

export const metadata: Metadata = {
  title: "Residential Property Management Services in Joka",
  description:
    "Vacant flat care, occupied home support, pre-approved maintenance and repairs, and Owner's Guides for Godrej Se7en, DTC Southern Heights, PS The 102, and Joka.",
  alternates: { canonical: "/property-management" },
};

const MAINTENANCE_TRADES = [
  {
    title: "Plumbing & Water",
    detail: "Tap washers, angle valves, flush tanks, sink traps & geyser lines.",
    icon: Droplets,
  },
  {
    title: "Monsoon & Seepage",
    detail: "Balcony drain clearing, window beading, AC sleeves & damp checks.",
    icon: CloudRain,
  },
  {
    title: "Electrical & AC",
    detail: "MCB/RCCB checks, switches, ceiling fans & vendor AC servicing.",
    icon: Zap,
  },
  {
    title: "Carpentry & Locks",
    detail: "Main door locks, balcony sliding tracks, hinges & wardrobe fittings.",
    icon: KeyRound,
  },
] as const;

async function LivePropertyGuides() {
  await connection();
  const initialGuides = guidesRepository.listGuides();
  return <PropertyGuidesHub initialGuides={initialGuides} />;
}

export default function PropertyManagementPage() {
  const combinedFaqs = [
    ...propertyService.faqs,
    ...maintenanceService.faqs.slice(0, 2),
  ];

  return (
    <>
      {/* Visual Split Hero on Warm Linen */}
      <section className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-[#5C635A]"
          >
            <Link
              href="/"
              className="underline decoration-[#DDD9D0] underline-offset-4 hover:text-[#262924]"
            >
              Home
            </Link>
            <ChevronRight className="h-4 w-4 text-[#5C635A]" aria-hidden="true" />
            <span className="font-medium text-[#262924]">
              Property Management
            </span>
          </nav>

          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <Reveal className="lg:col-span-6">
              <p className="type-eyebrow text-[#3D5266]">
                Property Care · Maintenance · Owner’s Guides
              </p>
              <h1 className="mt-3 text-[2.25rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#262924] sm:text-5xl sm:leading-[1.12]">
                Everything needed to keep a Joka flat or house ready
              </h1>
              <p className="type-lead measure-prose mt-4 text-[#1E211D]">
                One hub for vacant investment flat care, occupied home support,
                supervised repairs, and practical checklists across Godrej
                Se7en, DTC Southern Heights, and PS The 102.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/contact?service=property-management"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
                >
                  <span>Enquire for Property Care</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="#owner-guides"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-5 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
                >
                  Browse Owner’s Guides
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.06} className="lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.inspectionCare.src}
                  alt={MEDIA_ASSETS.inspectionCare.alt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Categorized Jump Bar */}
      <nav
        aria-label="Property management categories"
        className="border-b border-[#DDD9D0] bg-[#FFFFFF]"
      >
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          {[
            { label: "01 · Vacant & Occupied Care", href: "#care" },
            { label: "02 · Maintenance & Repairs", href: "#maintenance" },
            { label: "03 · Scope & Extra Costs", href: "#scope" },
            { label: "04 · Owner's Guides", href: "#owner-guides" },
          ].map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="inline-flex min-h-[44px] items-center rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] px-4 text-sm font-semibold text-[#262924] transition-colors duration-150 hover:border-[#3D5266] hover:bg-[#EEF1F4]"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </nav>

      {/* Category 01: Vacant Investment Flats & Occupied Homes (Pure White) */}
      <section
        id="care"
        className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal>
            <p className="type-eyebrow text-[#3D5266]">
              01 · Vacant &amp; Occupied Care
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Vacant and occupied home care
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              Scheduled physical checks whether your Joka flat sits closed after
              purchase or houses family members.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <Reveal>
              <article
                id="vacant"
                className="flex h-full flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]"
              >
                <div className="relative aspect-[16/10] w-full bg-[#EAE6DD]">
                  <Image
                    src={MEDIA_ASSETS.pmVacantAiring.src}
                    alt={MEDIA_ASSETS.pmVacantAiring.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 p-7 sm:p-8">
                  <p className="type-eyebrow text-[#3D5266]">
                    Investment &amp; Closed Flats
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-[#262924]">
                    Vacant flat care
                  </h3>
                  <p className="mt-2 text-base text-[#5C635A]">
                    Built for owners who bought in Godrej Se7en, DTC Southern
                    Heights, or PS The 102 and live away.
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#DDD9D0] pt-5 text-base text-[#1E211D]">
                    {[
                      "Scheduled room airing & window seal checks",
                      "Running taps, flushes & floor traps",
                      "Monsoon seepage & lock inspection",
                      "Timestamped interior & CESC meter photos",
                    ].map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <Check
                          className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </Reveal>

            <Reveal delay={0.06}>
              <article
                id="occupied"
                className="flex h-full flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]"
              >
                <div className="relative aspect-[16/10] w-full bg-[#EAE6DD]">
                  <Image
                    src={MEDIA_ASSETS.pmOccupiedVeranda.src}
                    alt={MEDIA_ASSETS.pmOccupiedVeranda.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 p-7 sm:p-8">
                  <p className="type-eyebrow text-[#3D5266]">
                    Parents &amp; Occupied Homes
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-[#262924]">
                    Occupied home support
                  </h3>
                  <p className="mt-2 text-base text-[#5C635A]">
                    Dependable Joka ground support for family flats, elderly
                    parents, or standalone houses.
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#DDD9D0] pt-5 text-base text-[#1E211D]">
                    {[
                      "Single named coordinator for repairs & society work",
                      "CESC electricity & RWA maintenance bill tracking",
                      "Vetted local technicians supervised on site",
                      "Key custody backup when family travels",
                    ].map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <Check
                          className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]"
                          aria-hidden="true"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Property Care Assessment Lead Capture */}
      <section
        id="property-assessment"
        className="border-b border-[#DDD9D0] bg-[#EAE6DD]/45 py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-8">
            <p className="type-eyebrow text-[#3D5266]">
              Tailored Care Plan
            </p>
            <h2 className="type-section mt-2 text-[#262924]">
              Request a property care assessment
            </h2>
          </Reveal>
          <PropertyCareLeadForm />
        </div>
      </section>

      {/* Category 02: Maintenance & Repairs (Warm Linen) */}
      <section
        id="maintenance"
        className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal>
            <p className="type-eyebrow text-[#3D5266]">
              02 · Maintenance &amp; Repairs
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Pre-approved maintenance and repairs
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              We inspect faults in person, share itemised written quotes, and
              supervise every technician until completion photos are delivered.
            </p>
          </Reveal>

          <div className="mt-10 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <Reveal className="lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.plumbingDetail.src}
                  alt={MEDIA_ASSETS.plumbingDetail.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </Reveal>

            <Reveal delay={0.06} className="space-y-6 lg:col-span-6">
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { step: "01", label: "Site inspection & fault photos" },
                  { step: "02", label: "Written quote approved by you" },
                  { step: "03", label: "Supervised repair & proof" },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-5"
                  >
                    <p className="type-figure text-xl font-semibold text-[#3D5266]">
                      {item.step}
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-[#262924]">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>

              <MaintenanceEstimateForm />
            </Reveal>
          </div>

          <div className="mt-14 grid gap-8 border-t border-[#DDD9D0] pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {MAINTENANCE_TRADES.map((trade) => {
              const Icon = trade.icon;
              return (
                <div key={trade.title}>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] text-[#3D5266]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-[#262924]">
                    {trade.title}
                  </h3>
                  <p className="mt-1.5 text-base leading-[1.6] text-[#5C635A]">
                    {trade.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Category 03: Categorized Scope & Extra Costs Matrix (Pure White) */}
      <section
        id="scope"
        className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <PropertyManagementScopeTabs
            propertyMatrix={propertyService.matrix}
            maintenanceMatrix={maintenanceService.matrix}
          />
        </div>
      </section>

      {/* Category 04: Merged Owner's Guides & Checklists (Warm Linen) */}
      <section
        id="owner-guides"
        className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-10">
            <p className="type-eyebrow text-[#3D5266]">04 · Owner’s Guides</p>
            <h2 className="type-section mt-3 text-[#262924]">
              Owner’s guides and checklists
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              Practical inspection, monsoon, NRI handover, and housing society
              checklists — select any card to read right here.
            </p>
          </Reveal>

          <Suspense
            fallback={
              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
                Loading owner guides...
              </div>
            }
          >
            <LivePropertyGuides />
          </Suspense>
        </div>
      </section>

      <NewsletterSignupSection
        sourcePage="property-management"
        surface="white"
      />

      <FaqAccordion faqs={combinedFaqs} surface="linen" />

      <ConsultationBand defaultService="property-management" />
    </>
  );
}
