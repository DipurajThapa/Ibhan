import { EditorialHero } from "@/components/sections/EditorialHero";
import { EditorialStatement } from "@/components/sections/EditorialStatement";
import { EnquirySection } from "@/components/sections/EnquirySection";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { JokaCommunitiesShowcase } from "@/components/sections/JokaCommunitiesShowcase";
import { OwnerGuidesFallback, OwnerGuidesPreview } from "@/components/sections/OwnerGuidesPreview";
import { PhotoCard } from "@/components/sections/PhotoCard";
import { ProcessTimeline } from "@/components/sections/ProcessTimeline";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDIA_ASSETS } from "@/config/media";
import { HOME_FAQS } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqSchema } from "@/lib/seo/structuredData";
import { Suspense } from "react";

export const metadata = pageMetadata({
  title: "Property Management in Joka, Kolkata | Ibhan",
  description:
    "Property management in Joka, Kolkata for vacant flats, rented homes and repairs. Dated visit photos, written quotes, and rent paid straight to you.",
  path: "/",
});

export default function HomePage() {
  return (
    <>
      <EditorialHero />

      <Section
        id="services"
        title="Care for vacant flats and rented homes"
        text="Choose the one that fits your home. You can move from one to the other when a tenant arrives or leaves."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <PhotoCard
            photo={MEDIA_ASSETS.vacantCare}
            title="Property management"
            text="For a flat that is closed, or a home your family lives in."
            points={[
              "Visits on fixed days to air the rooms and run the water",
              "Monsoon checks on balcony drains, windows and walls",
              "Electricity meter photos and society bill reminders",
              "Repairs supervised after you approve a written quote",
            ]}
            link={{ label: "See property management", href: "/property-management" }}
          />
          <PhotoCard
            photo={MEDIA_ASSETS.occupiedCare}
            title="Rental management"
            text="For a flat you want to rent out without being there."
            points={[
              "A realistic rent range and the small repairs worth doing first",
              "Viewings, tenant papers and police details",
              "Rent paid into your own bank or NRO account",
              "Photo record at move-in and move-out",
            ]}
            link={{ label: "See rental management", href: "/rental-management" }}
          />
        </div>
      </Section>

      <ProcessTimeline />
      <EditorialStatement />
      <JokaCommunitiesShowcase />
      <FaqAccordion faqs={HOME_FAQS} tone="white" />
      <JsonLd data={faqSchema(HOME_FAQS, "/")} />

      <Suspense fallback={<OwnerGuidesFallback />}>
        <OwnerGuidesPreview />
      </Suspense>

      <EnquirySection
        title="Request a call back"
        text="Leave your name and number. We reply within 2 working hours, Monday to Saturday."
        id="callback"
        endpoint="/api/callbacks"
        details={{ sourcePage: "home" }}
        submitLabel="Request a call back"
      />
    </>
  );
}
