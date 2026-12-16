import { EnquirySection } from "@/components/sections/EnquirySection";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { ServiceTransparencyMatrix } from "@/components/sections/ServiceTransparencyMatrix";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqSchema, serviceSchema } from "@/lib/seo/structuredData";
import Link from "next/link";

const service = SERVICES_DATA["rental-management"];
const PATH = "/rental-management";
const DESCRIPTION =
  "Rent out your Joka flat without being there. We arrange viewings, tenant papers, handover photos and rent follow-up. You choose the tenant.";
const LINK = "font-medium text-[#3D5266] underline underline-offset-4";

export const metadata = pageMetadata({
  title: "Rental Management in Joka, Kolkata | Ibhan",
  description: DESCRIPTION,
  path: PATH,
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
          description: DESCRIPTION,
          path: PATH,
        })}
      />
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Rental Management" }]}
        title="Rental management for flats in Joka"
        intro="We show the flat, collect tenant papers, record the handover and deal with day-to-day questions until the agreement ends. You pick the tenant and set the terms."
        photo={MEDIA_ASSETS.rentalManagement}
        cta={{ label: "Ask about renting out", href: "#enquire" }}
        secondary={{ label: "See what is included", href: "#scope" }}
      />

      <Section tone="white" title="We do the work, you make the decisions">
        <ol className="grid gap-6 lg:grid-cols-3">
          {OWNER_DECISIONS.map((item, index) => (
            <li
              key={item.title}
              className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]/55 p-6"
            >
              <span className="type-figure inline-flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#EAE6DD] text-sm font-semibold text-[#262924]">
                {index + 1}
              </span>
              <h3 className="mt-4 text-xl font-semibold text-[#262924]">{item.title}</h3>
              <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">{item.detail}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col justify-between gap-4 rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] px-6 py-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-base font-semibold text-[#262924]">
              Looking for a verified flat to rent in Joka?
            </p>
            <p className="text-sm text-[#5C635A]">
              Browse owner-verified rentals or register your requirement for guided viewings.
            </p>
          </div>
          <Link href="/rentals" className="btn btn-outline shrink-0">
            Browse verified rentals
          </Link>
        </div>
      </Section>

      <Section
        id="scope"
        title="What rental management covers"
        text={
          <>
            Getting ready on your own? Read our{" "}
            <Link href="/blog/5-checks-before-you-rent-out-your-flat-joka" className={LINK}>
              five checks before you rent out a flat
            </Link>{" "}
            and{" "}
            <Link
              href="/blog/what-joka-housing-societies-ask-before-tenant-move-in"
              className={LINK}
            >
              what Joka societies ask for
            </Link>
            . Between tenants, we can{" "}
            <Link href="/property-management#care" className={LINK}>
              look after the vacant flat
            </Link>
            .
          </>
        }
      >
        <ServiceTransparencyMatrix
          matrix={service.matrix}
          cta={{ label: "Ask about renting out", href: "#enquire" }}
        />
      </Section>

      <FaqAccordion faqs={service.faqs} tone="white" />
      <JsonLd data={faqSchema(service.faqs, PATH)} />

      <EnquirySection
        title="Ask about renting out your flat"
        text="We will talk through a likely rent range, the repairs worth doing first and what your society office asks for. We reply within 2 working hours, Monday to Saturday."
        id="rental"
        details={{ leadType: "rental_assessment", sourcePage: "/rental-management" }}
        choice={{
          name: "readyToRent",
          label: "When will it be ready to rent?",
          options: [
            { label: "It is ready now" },
            { label: "Within 30 days" },
            { label: "In 1 to 3 months" },
            { label: "A tenant already lives there" },
          ],
        }}
        askNotes
        submitLabel="Send my request"
      />
    </>
  );
}
