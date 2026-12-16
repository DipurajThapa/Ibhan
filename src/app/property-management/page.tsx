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
import { serviceSchema } from "@/lib/seo/structuredData";
import { ArrowRight } from "lucide-react";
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
            .
          </>
        }
      >
        <ServiceTransparencyMatrix matrix={propertyService.matrix} />
      </Section>

      <Section
        id="maintenance"
        tone="white"
        title="Repairs you approve before they start"
        text="We look at the fault in person, send you a written quote and stay with the technician until the work is done and photographed."
      >
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]">
            <Image
              src={MEDIA_ASSETS.plumbingDetail.src}
              alt={MEDIA_ASSETS.plumbingDetail.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <ul className="space-y-5">
            {REPAIR_TYPES.map((type) => (
              <li key={type.title}>
                <h3 className="text-lg font-semibold text-[#262924]">{type.title}</h3>
                <p className="mt-0.5 text-base leading-[1.65] text-[#5C635A]">{type.detail}</p>
              </li>
            ))}
          </ul>
        </div>

        <h3 className="mb-6 mt-12 text-2xl font-semibold text-[#262924]">What repairs cover</h3>
        <ServiceTransparencyMatrix matrix={maintenanceService.matrix} />

        <Link href="#enquire" className="btn btn-dark mt-8">
          <span>Ask for a repair quote</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </Section>

      <FaqAccordion faqs={FAQS} />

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
