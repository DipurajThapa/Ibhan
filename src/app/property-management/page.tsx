import { EnquirySection } from "@/components/sections/EnquirySection";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { PageHero } from "@/components/sections/PageHero";
import { PhotoCard } from "@/components/sections/PhotoCard";
import { Section } from "@/components/sections/Section";
import { ServiceTransparencyMatrix } from "@/components/sections/ServiceTransparencyMatrix";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDIA_ASSETS } from "@/config/media";
import { SERVICES_DATA } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqSchema, serviceSchema } from "@/lib/seo/structuredData";
import Image from "next/image";
import Link from "next/link";

const propertyService = SERVICES_DATA["property-management"];
const maintenanceService = SERVICES_DATA.maintenance;
const FAQS = [...propertyService.faqs, ...maintenanceService.faqs];

const PATH = "/property-management";

export const metadata = pageMetadata({
  title: "Vacant Flat Care and Home Repairs in Joka | Ibhan",
  description:
    "Regular visits for vacant flats, help for family homes and supervised repairs in Godrej Se7en, DTC Southern Heights, PS The 102 and across Joka.",
  path: PATH,
});

const OWNER_SEGMENTS = [
  {
    title: "Individual and family owners",
    detail: "You get one local person in Joka who handles routine visits, bills, and repairs without you chasing technicians.",
  },
  {
    title: "Joint and co-owners",
    detail: "Every co-owner receives the same dated visit photos, written repair quotes, and monthly statements so decisions stay clear.",
  },
  {
    title: "NRIs and outstation owners",
    detail: "We visit on fixed days, keep your keys safely in Joka, deal with the society office, and update you on WhatsApp or email.",
  },
  {
    title: "Multi-flat investors",
    detail: "Keep every flat maintained, ready for monsoon, and prepared for the next tenant from one local operations desk.",
  },
] as const;

const REPAIR_TYPES = [
  {
    title: "Plumbing and water",
    detail: "Taps, valves, flush tanks, sink drains and geyser pipes.",
  },
  {
    title: "Monsoon and damp",
    detail: "Balcony drains, window rubber, AC pipe holes and damp walls.",
  },
  {
    title: "Electrical and AC",
    detail: "Trip switches, sockets, ceiling fans and AC servicing.",
  },
  {
    title: "Carpentry and locks",
    detail: "Door locks, sliding balcony doors, hinges and wardrobes.",
  },
] as const;

export default function PropertyManagementPage() {
  return (
    <>
      <JsonLd
        data={serviceSchema({
          name: "Vacant flat care and home maintenance",
          description:
            "Scheduled visits, bill tracking, society coordination and supervised repairs for vacant flats and family homes in Joka, Kolkata.",
          path: PATH,
        })}
      />
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Property Management" }]}
        title="Vacant flat care and home maintenance in Joka"
        intro="We visit your flat on a fixed schedule, send dated photos and supervise repairs you have approved. For owners who live away, and for families who need a hand nearby."
        photo={MEDIA_ASSETS.inspectionCare}
        cta={{ label: "Ask about your home", href: "#enquire" }}
        secondary={{ label: "See what is included", href: "#scope" }}
      />

      <Section id="care" tone="white" title="Care for vacant flats and family homes">
        <div className="grid gap-6 lg:grid-cols-2">
          <PhotoCard
            id="vacant"
            photo={MEDIA_ASSETS.pmVacantAiring}
            title="Vacant flat care"
            text="For owners who live in another city or country. We air the rooms, run the water, check for damp and send dated photos of each room and the electricity meter."
          />
          <PhotoCard
            id="occupied"
            photo={MEDIA_ASSETS.pmOccupiedVeranda}
            title="Occupied home support"
            text="For parents or family living in the home. They get one local contact for repairs, society matters and bill dates, and we hold spare keys when they travel."
          />
        </div>

        <div className="mt-8 grid gap-4 border-t border-[#DDD9D0] pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {OWNER_SEGMENTS.map((segment) => (
            <div
              key={segment.title}
              className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-5"
            >
              <h3 className="text-base font-semibold text-[#262924]">{segment.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.6] text-[#5C635A]">{segment.detail}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        id="scope"
        title="What property care covers"
        text={
          <>
            If you live outside Kolkata, start with our guide to{" "}
            <Link
              href="/blog/managing-joka-flat-from-another-city-or-abroad"
              className="font-medium text-[#3D5266] underline underline-offset-4"
            >
              managing a Joka flat from another city or abroad
            </Link>
            , review our{" "}
            <Link
              href="/blog/monsoon-prep-checklist-kolkata-flats"
              className="font-medium text-[#3D5266] underline underline-offset-4"
            >
              monsoon flat checklist
            </Link>
            , or see{" "}
            <Link
              href="/rental-management"
              className="font-medium text-[#3D5266] underline underline-offset-4"
            >
              rental management
            </Link>{" "}
            when you are ready to let the home out.
          </>
        }
      >
        <ServiceTransparencyMatrix
          matrix={propertyService.matrix}
          cta={{ label: "Ask about property care", href: "#enquire" }}
        />
      </Section>

      <Section
        id="maintenance"
        tone="white"
        title="Repairs you approve before they start"
        text="We look at the fault in person, send you a written quote and stay with the technician until the work is done and photographed."
      >
        <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD] lg:col-span-5 lg:aspect-auto lg:min-h-[280px]">
            <Image
              src={MEDIA_ASSETS.plumbingDetail.src}
              alt={MEDIA_ASSETS.plumbingDetail.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-cover"
            />
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {REPAIR_TYPES.map((type) => (
              <li
                key={type.title}
                className="flex flex-col justify-center rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-5"
              >
                <h3 className="text-lg font-semibold text-[#262924]">{type.title}</h3>
                <p className="mt-1.5 text-sm leading-[1.6] text-[#5C635A]">{type.detail}</p>
              </li>
            ))}
          </ul>
        </div>

        <h3 className="mb-5 mt-10 text-2xl font-semibold text-[#262924]">What repairs cover</h3>
        <ServiceTransparencyMatrix
          matrix={maintenanceService.matrix}
          cta={{ label: "Ask for a repair quote", href: "#enquire" }}
        />
      </Section>

      <FaqAccordion faqs={FAQS} />
      <JsonLd data={faqSchema(FAQS, PATH)} />

      <EnquirySection
        title="Ask about your home"
        text="Tell us what you need. We reply within 2 working hours, Monday to Saturday."
        id="property"
        details={{ sourcePage: "/property-management" }}
        choice={{
          name: "need",
          label: "What do you need?",
          options: [
            {
              label: "Visits to a vacant flat",
              send: { leadType: "vacant_care_assessment" },
            },
            {
              label: "Help with a family home",
              send: { leadType: "vacant_care_assessment", persona: "resident_family" },
            },
            {
              label: "Jointly owned or multiple flats",
              send: { leadType: "vacant_care_assessment", persona: "portfolio_investor" },
            },
            {
              label: "A repair quote",
              send: { leadType: "maintenance_estimate" },
            },
            {
              label: "An urgent repair",
              send: { leadType: "maintenance_estimate", urgency: "urgent" },
            },
          ],
        }}
        askNotes
        submitLabel="Send my request"
      />
    </>
  );
}
