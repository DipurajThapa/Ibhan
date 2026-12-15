import { CoordinatorCallLeadForm } from "@/components/forms/leads/CoordinatorCallLeadForm";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { PageHero } from "@/components/sections/PageHero";
import { RelatedServices } from "@/components/sections/RelatedServices";
import { MEDIA_ASSETS } from "@/config/media";
import { COVERAGE_ZONES, RESPONSIBILITIES_COMPARISON } from "@/data/services";
import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "About Ibhan Property Management",
  description:
    "Learn how Ibhan Property Management operates in Joka, Kolkata: local supervision, transparent responsibilities between owner and manager, and concentrated coverage.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "About Ibhan" },
        ]}
        eyebrow="About Ibhan"
        titlePlain="Local residential stewardship,"
        titleItalic="clearly bounded"
        intro="Ibhan Property Management focuses exclusively on managing residential apartments and houses in and around Joka, Kolkata — providing dependable local presence without brokerage noise."
        ctaLabel="Talk to us"
        ctaHref="/contact"
      />

      {/* Approach on Pure White */}
      <section className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              Why Local Focus Matters
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Local stewardship across Joka
            </h2>
          </Reveal>

          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="measure-prose space-y-4 text-base leading-[1.65] text-[#1E211D] lg:col-span-6">
              <p>
                Many homeowners in Joka live elsewhere in India or abroad, or
                hold busy schedules across Kolkata. Leaving keys with a
                neighbour works occasionally, but breaks down as soon as a
                pipe leaks, a tenant moves out, or a society notice arrives.
              </p>
              <p>
                We deliberately keep our service area concentrated around
                Godrej Se7en, DTC Southern Heights, PS The 102, and Diamond
                Park in Joka so inspections stay punctual, local technicians
                are supervised directly, and every visit leaves a clear photo
                and cost record.
              </p>
            </div>

            <Reveal delay={0.06} className="lg:col-span-6">
              <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.featureManagement.src}
                  alt={MEDIA_ASSETS.featureManagement.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Clear Responsibilities Table on Warm Linen (Brand Guidelines p.27: 48px rows, no zebra) */}
      <section id="responsibilities" className="bg-[#F5F3EE] py-16 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal>
            <p className="type-eyebrow text-[#3D5266]">Division of Roles</p>
            <h2 className="type-section mt-3 text-[#262924]">
              What Ibhan handles vs. what stays with the owner
            </h2>
          </Reveal>

          <div className="mt-8 overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF]">
            <div className="hidden grid-cols-12 border-b border-[#DDD9D0] bg-[#EAE6DD] px-6 py-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#262924] md:grid">
              <div className="col-span-3">Area</div>
              <div className="col-span-5">Ibhan handles</div>
              <div className="col-span-4">Owner decides and provides</div>
            </div>
            <div className="divide-y divide-[#DDD9D0]">
              {RESPONSIBILITIES_COMPARISON.map((row) => (
                <div
                  key={row.area}
                  className="grid gap-3 px-6 py-5 transition-colors duration-150 hover:bg-[#EAE6DD]/40 md:grid-cols-12 md:gap-6"
                >
                  <div className="text-base font-semibold text-[#262924] md:col-span-3">
                    {row.area}
                  </div>
                  <div className="text-base leading-[1.6] text-[#1E211D] md:col-span-5">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#3D5266] md:hidden">
                      Ibhan handles
                    </span>
                    {row.ibhan}
                  </div>
                  <div className="text-base leading-[1.6] text-[#5C635A] md:col-span-4">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#5C635A] md:hidden">
                      Owner decides and provides
                    </span>
                    {row.owner}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Coverage Zones on Pure White */}
      <section className="border-t border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal>
            <p className="type-eyebrow text-[#3D5266]">Service Coverage</p>
            <h2 className="type-section mt-3 text-[#262924]">
              Localities we serve actively
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {COVERAGE_ZONES.map((zone) => (
              <div
                key={zone.name}
                className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6"
              >
                <h3 className="text-xl font-semibold text-[#262924]">
                  {zone.name}
                </h3>
                <p className="mt-2 text-base leading-[1.6] text-[#5C635A]">
                  {zone.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Book Coordinator Call */}
      <section
        id="book-coordinator"
        className="border-t border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-8">
            <p className="type-eyebrow text-[#3D5266]">Direct Consultation</p>
            <h2 className="type-section mt-2 text-[#262924]">
              Book a Joka coordinator call
            </h2>
          </Reveal>
          <CoordinatorCallLeadForm />
        </div>
      </section>

      <RelatedServices
        items={[
          {
            title: "Property Management",
            description: "Vacant and occupied home care plans in Joka.",
            href: "/property-management",
          },
          {
            title: "Rental Management",
            description: "Tenant onboarding, KYC coordination, and tenancy care.",
            href: "/rental-management",
          },
          {
            title: "Maintenance & Repairs",
            description: "Preventive checks and pre-approved vendor repairs.",
            href: "/property-management#maintenance",
          },
        ]}
      />

      <ConsultationBand />
    </>
  );
}
