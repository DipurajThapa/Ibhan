import { CoordinatorCallLeadForm } from "@/components/forms/leads/CoordinatorCallLeadForm";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { PageHero } from "@/components/sections/PageHero";
import { RelatedServices } from "@/components/sections/RelatedServices";
import { MEDIA_ASSETS } from "@/config/media";
import { COVERAGE_ZONES, RESPONSIBILITIES_COMPARISON } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import Image from "next/image";

export const metadata = pageMetadata({
  title: "About Ibhan | Property Managers in Joka, Kolkata",
  description:
    "Who does what when Ibhan looks after your home in Joka: what we handle, what you decide, and the societies and neighbourhoods we cover.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "About Ibhan" },
        ]}
        eyebrow="About Ibhan"
        titlePlain="Local property managers"
        titleItalic="for Joka homes"
        intro="Ibhan looks after flats and houses in and around Joka, Kolkata. You get one local contact, dated photos and a written record of every cost."
        ctaLabel="Talk to us"
        ctaHref="/contact"
      />

      {/* Approach on Pure White */}
      <section className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              Why we stay local
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              A small area, so we can get there
            </h2>
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="measure-prose space-y-4 text-base leading-[1.65] text-[#1E211D] lg:col-span-6">
              <p>
                Many people who own homes in Joka live in another city or
                abroad. Leaving a key with a neighbour works until a pipe
                leaks, a tenant moves out or the society sends a notice.
              </p>
              <p>
                We keep to Godrej Se7en, DTC Southern Heights, PS The 102,
                Diamond Park and nearby homes. That keeps travel short, so we
                can visit on the agreed day and stay while a repair is done.
              </p>
            </div>

            <div className="reveal lg:col-span-6">
              <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.featureManagement.src}
                  alt={MEDIA_ASSETS.featureManagement.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clear Responsibilities Table on Warm Linen (Brand Guidelines p.27: 48px rows, no zebra) */}
      <section id="responsibilities" className="bg-[#F5F3EE] py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal">
            <p className="type-eyebrow text-[#3D5266]">Who does what</p>
            <h2 className="type-section mt-3 text-[#262924]">
              What we handle and what you decide
            </h2>
          </div>

          <div className="mt-8 overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF]">
            <div className="hidden grid-cols-12 gap-6 border-b border-[#DDD9D0] bg-[#EAE6DD] px-6 py-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#262924] md:grid">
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
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal">
            <p className="type-eyebrow text-[#3D5266]">Areas we cover</p>
            <h2 className="type-section mt-3 text-[#262924]">
              Where we look after homes
            </h2>
          </div>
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
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal mb-8">
            <p className="type-eyebrow text-[#3D5266]">Talk to a person</p>
            <h2 className="type-section mt-2 text-[#262924]">
              Request a 15-minute call
            </h2>
          </div>
          <CoordinatorCallLeadForm />
        </div>
      </section>

      <RelatedServices
        items={[
          {
            title: "Property Management",
            description: "Visits and upkeep for vacant and family homes.",
            href: "/property-management",
          },
          {
            title: "Rental Management",
            description: "Finding a tenant, papers, handover and rent follow-up.",
            href: "/rental-management",
          },
          {
            title: "Maintenance & Repairs",
            description: "Supervised repairs after you approve the quote.",
            href: "/property-management#maintenance",
          },
        ]}
      />

      <ConsultationBand />
    </>
  );
}
