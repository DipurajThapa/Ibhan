import { RentalReadinessLeadForm } from "@/components/forms/leads/RentalReadinessLeadForm";
import { Reveal } from "@/components/motion/MotionPrimitives";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { PageHero } from "@/components/sections/PageHero";
import { RelatedServices } from "@/components/sections/RelatedServices";
import { ServiceTransparencyMatrix } from "@/components/sections/ServiceTransparencyMatrix";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

const service = SERVICES_DATA["rental-management"];

export const metadata: Metadata = {
  title: service.seoTitle,
  description: service.seoDescription,
  alternates: { canonical: service.href },
};

export default function RentalManagementPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Rental Management" },
        ]}
        eyebrow={service.eyebrow}
        titlePlain={service.titlePlain}
        titleItalic={service.titleItalic}
        intro={service.intro}
        ctaLabel="Discuss Rental Management"
        ctaHref="/contact?service=rental-management&status=needs-tenant"
        secondaryLabel="Resident Portal (Sign in)"
        secondaryHref="/tenant-support"
      />

      <section className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              Owner-Approved Decisions
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              Full tenancy care while keeping control
            </h2>
          </Reveal>
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.rentalManagement.src}
                  alt={MEDIA_ASSETS.rentalManagement.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </Reveal>

            <Reveal delay={0.06} className="lg:col-span-6">
              <p className="measure-prose text-base leading-[1.65] text-[#5C635A]">
                Whether your apartment is in Godrej Se7en, DTC Southern Heights,
                or PS The 102, Ibhan handles the full tenancy cycle — preparation,
                accompanied viewings, police KYC paperwork, move-in inventory,
                and signed-in repair tracking through our{" "}
                <Link
                  href="/tenant-support"
                  className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                >
                  Resident Portal
                </Link>
                .
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section
        id="rental-assessment"
        className="border-b border-[#DDD9D0] bg-[#F5F3EE] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal className="mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              Tenant Readiness Brief
            </p>
            <h2 className="type-section mt-2 text-[#262924]">
              Check rent readiness for your Joka flat
            </h2>
          </Reveal>
          <RentalReadinessLeadForm />
        </div>
      </section>

      <ServiceTransparencyMatrix matrix={service.matrix} />

      <FaqAccordion faqs={service.faqs} />

      <RelatedServices
        items={[
          {
            title: "Property Management",
            description:
              "Scheduled care for vacant homes between tenancies or occupied family apartments.",
            href: "/property-management",
          },
          {
            title: "Maintenance & Repairs",
            description:
              "Pre-tenancy readiness work and ongoing repair supervision with owner-approved quotes.",
            href: "/property-management#maintenance",
          },
          {
            title: "Owner's Guides",
            description:
              "Checklists on rental readiness, monsoon prep, and Joka society move-in paperwork.",
            href: "/property-management#owner-guides",
          },
        ]}
      />

      <ConsultationBand defaultService="rental-management" />
    </>
  );
}
