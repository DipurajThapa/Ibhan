import { RentalReadinessLeadForm } from "@/components/forms/leads/RentalReadinessLeadForm";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { PageHero } from "@/components/sections/PageHero";
import { RelatedServices } from "@/components/sections/RelatedServices";
import { ServiceTransparencyMatrix } from "@/components/sections/ServiceTransparencyMatrix";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import { serviceSchema } from "@/lib/seo/structuredData";
import Image from "next/image";
import Link from "next/link";

const service = SERVICES_DATA["rental-management"];

export const metadata = pageMetadata({
  title: service.seoTitle,
  description: service.seoDescription,
  path: service.href,
});

const OWNER_DECISIONS = [
  {
    title: "You choose the tenant",
    detail:
      "We arrange viewings and collect ID and work details. You see who is interested and decide.",
  },
  {
    title: "You approve the terms",
    detail:
      "Rent, deposit, house rules and the agreement are settled with you before anyone gets a key.",
  },
  {
    title: "You receive the rent",
    detail:
      "The tenant pays into your bank or NRO account. We track the date and follow up if it is late.",
  },
] as const;

export default function RentalManagementPage() {
  return (
    <>
      <JsonLd
        data={serviceSchema({
          name: "Rental and tenant management",
          description: service.seoDescription,
          path: service.href,
        })}
      />
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Rental Management" },
        ]}
        eyebrow={service.eyebrow}
        titlePlain={service.titlePlain}
        titleItalic={service.titleItalic}
        intro={service.intro}
        ctaLabel="Ask about renting out"
        ctaHref="/contact?service=rental-management&status=needs-tenant"
        secondaryLabel="Check your flat"
        secondaryHref="#rental-assessment"
      />

      <section className="border-b border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              You stay in charge
            </p>
            <h2 className="type-section mt-3 text-[#262924]">
              We do the work, you make the decisions
            </h2>
          </div>
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="reveal lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
                <Image
                  src={MEDIA_ASSETS.rentalManagement.src}
                  alt={MEDIA_ASSETS.rentalManagement.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="reveal lg:col-span-6">
              <ol className="divide-y divide-[#DDD9D0] border-y border-[#DDD9D0]">
                {OWNER_DECISIONS.map((item, index) => (
                  <li key={item.title} className="flex gap-4 py-5">
                    <span className="type-figure text-sm font-semibold leading-7 text-[#3D5266]">
                      0{index + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold text-[#262924]">{item.title}</h3>
                      <p className="mt-1 text-base leading-[1.65] text-[#5C635A]">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-base leading-[1.65] text-[#5C635A]">
                Getting ready on your own? Read our{" "}
                <Link
                  href="/blog/5-checks-before-you-rent-out-your-flat-joka"
                  className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                >
                  five checks before you rent out a flat
                </Link>{" "}
                and{" "}
                <Link
                  href="/blog/what-joka-housing-societies-ask-before-tenant-move-in"
                  className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                >
                  what Joka societies ask for
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="rental-assessment"
        className="border-b border-[#DDD9D0] bg-[#EAE6DD] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="reveal mb-10">
            <p className="type-eyebrow text-[#3D5266]">
              Before you list
            </p>
            <h2 className="type-section mt-2 text-[#262924]">
              Is your Joka flat ready to rent out?
            </h2>
          </div>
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
              "Regular visits while the flat is vacant between tenants.",
            href: "/property-management",
          },
          {
            title: "Maintenance & Repairs",
            description:
              "Repairs before and during a tenancy, after you approve the quote.",
            href: "/property-management#maintenance",
          },
          {
            title: "Owner guides",
            description:
              "Checklists on renting out, monsoon checks and society papers.",
            href: "/blog",
          },
        ]}
      />

      <ConsultationBand defaultService="rental-management" />
    </>
  );
}
