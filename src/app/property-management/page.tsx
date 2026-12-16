import { MaintenanceEstimateForm } from "@/components/forms/leads/MaintenanceEstimateForm";
import { PropertyCareLeadForm } from "@/components/forms/leads/PropertyCareLeadForm";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import {
  OwnerGuidesFallback,
  OwnerGuidesPreview,
} from "@/components/sections/OwnerGuidesPreview";
import { PropertyManagementScopeTabs } from "@/components/sections/PropertyManagementScopeTabs";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import {
  ArrowRight,
  Check,
  CloudRain,
  Droplets,
  KeyRound,
  Zap,
} from "lucide-react";
import { pageMetadata } from "@/lib/seo/metadata";
import { serviceSchema } from "@/lib/seo/structuredData";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

const propertyService = SERVICES_DATA["property-management"];
const maintenanceService = SERVICES_DATA.maintenance;

export const metadata = pageMetadata({
  title: "Vacant Flat Care and Home Repairs in Joka | Ibhan",
  description:
    "Regular visits for vacant flats, help for family homes and supervised repairs in Godrej Se7en, DTC Southern Heights, PS The 102 and across Joka.",
  path: "/property-management",
});

const MAINTENANCE_TRADES = [
  {
    title: "Plumbing and water",
    detail: "Taps, valves, flush tanks, sink drains and geyser pipes.",
    icon: Droplets,
  },
  {
    title: "Monsoon and damp",
    detail: "Balcony drains, window rubber, AC pipe holes and damp walls.",
    icon: CloudRain,
  },
  {
    title: "Electrical and AC",
    detail: "Trip switches, sockets, ceiling fans and AC servicing.",
    icon: Zap,
  },
  {
    title: "Carpentry and locks",
    detail: "Door locks, sliding balcony doors, hinges and wardrobes.",
    icon: KeyRound,
  },
] as const;

export default function PropertyManagementPage() {
  const combinedFaqs = [
    ...propertyService.faqs,
    ...maintenanceService.faqs.slice(0, 2),
  ];

  return (
    <>
      <JsonLd
        data={serviceSchema({
          name: "Vacant flat care and home maintenance",
          description: propertyService.seoDescription,
          path: propertyService.href,
        })}
      />
      {/* Visual Split Hero on Warm Linen */}
      <section className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            crumbs={[{ label: "Home", href: "/" }, { label: "Property Management" }]}
          />

          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="reveal lg:col-span-6">
              <p className="type-eyebrow text-[#3D5266]">
                Property management
              </p>
              <h1 className="mt-3 text-[2.25rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#262924] sm:text-5xl sm:leading-[1.12]">
                Vacant flat care and home maintenance in Joka
              </h1>
              <p className="type-lead measure-prose mt-4 text-[#1E211D]">
                We visit your flat on a fixed schedule, send dated photos and
                supervise repairs you have approved. For owners who live away,
                and for families who need a hand nearby.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/contact?service=property-management"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
                >
                  <span>Ask about your home</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="#scope"
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
                >
                  See what is included
                </Link>
              </div>
            </div>

            <div className="reveal lg:col-span-6">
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
            </div>
          </div>
        </div>
      </section>

      {/* Categorized Jump Bar */}
      <nav
        aria-label="Property management categories"
        className="border-b border-[#DDD9D0] bg-[#FFFFFF]"
      >
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3 px-5 py-4 sm:px-8 lg:px-10">
          {[
            { label: "01 · Vacant and family homes", href: "#care" },
            { label: "02 · Maintenance and repairs", href: "#maintenance" },
            { label: "03 · Scope and costs", href: "#scope" },
            { label: "04 · Owner guides", href: "#owner-guides" },
          ].map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-4 text-sm font-semibold text-[#262924] transition-colors duration-150 hover:border-[#3D5266] hover:bg-[#EEF1F4]"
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
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal">
            <p className="type-eyebrow text-[#3D5266]">
              01 · Vacant and family homes
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Care for vacant flats and family homes
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              Someone goes to the flat in person on agreed days, whether it is
              closed after purchase or your parents live there.
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div className="reveal">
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
                    Closed and investment flats
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-[#262924]">
                    Vacant flat care
                  </h3>
                  <p className="mt-2 text-base text-[#5C635A]">
                    For owners who bought in Joka and live in another city or
                    country.
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#DDD9D0] pt-5 text-base text-[#1E211D]">
                    {[
                      "Rooms aired and window seals checked",
                      "Every tap, flush and floor drain run",
                      "Walls checked for damp, locks tested",
                      "Dated photos of each room and the electricity meter",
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
            </div>

            <div className="reveal">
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
                    Family homes
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-[#262924]">
                    Occupied home support
                  </h3>
                  <p className="mt-2 text-base text-[#5C635A]">
                    A local person to call when parents or family live in the
                    flat or house.
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-[#DDD9D0] pt-5 text-base text-[#1E211D]">
                    {[
                      "One named person for repairs and society matters",
                      "Electricity and society bill dates tracked",
                      "Technicians supervised while they work",
                      "Spare keys held when the family travels",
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
            </div>
          </div>
        </div>
      </section>

      {/* Property Care Assessment Lead Capture */}
      <section
        id="property-assessment"
        className="border-b border-[#DDD9D0] bg-[#EAE6DD]/45 py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal mb-8">
            <p className="type-eyebrow text-[#3D5266]">
              Get a plan
            </p>
            <h2 className="type-section mt-2 text-[#262924]">
              Request a property care assessment
            </h2>
          </div>
          <PropertyCareLeadForm />
        </div>
      </section>

      {/* Category 02: Maintenance & Repairs (Warm Linen) */}
      <section
        id="maintenance"
        className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal">
            <p className="type-eyebrow text-[#3D5266]">
              02 · Maintenance and repairs
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Repairs you approve before they start
            </h2>
            <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">
              We look at the fault in person, send you a written quote and stay
              with the technician until the work is done and photographed.
            </p>
          </div>

          <div className="mt-10 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="reveal lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.plumbingDetail.src}
                  alt={MEDIA_ASSETS.plumbingDetail.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="reveal space-y-6 lg:col-span-6">
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { step: "01", label: "We inspect and photograph the fault" },
                  { step: "02", label: "You approve a written quote" },
                  { step: "03", label: "We supervise and send photos" },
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
            </div>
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
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <PropertyManagementScopeTabs
            propertyMatrix={propertyService.matrix}
            maintenanceMatrix={maintenanceService.matrix}
          />
        </div>
      </section>

      <Suspense fallback={<OwnerGuidesFallback />}>
        <OwnerGuidesPreview eyebrow="04 · Owner guides" />
      </Suspense>

      <NewsletterSignupSection
        sourcePage="property-management"
        surface="white"
      />

      <FaqAccordion faqs={combinedFaqs} surface="linen" />

      <ConsultationBand defaultService="property-management" />
    </>
  );
}
