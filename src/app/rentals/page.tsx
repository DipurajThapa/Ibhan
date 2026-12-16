import { RentalDiscoveryClient } from "@/components/rentals/RentalDiscoveryClient";
import { EnquirySection } from "@/components/sections/EnquirySection";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { connection } from "next/server";

export const metadata = pageMetadata({
  title: "Verified Rental Flats in Joka, Kolkata | Ibhan",
  description:
    "Browse owner-verified rental flats in Godrej Se7en, DTC Southern Heights, PS The 102 and Joka, or register your requirement to book a guided viewing.",
  path: "/rentals",
});

export const instant = false;

export default async function RentalsPage() {
  await connection();
  const listings = rentalListingsRepository.listPublished();

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Rental Properties" }]}
        title="Verified rental flats in Joka"
        intro="Every flat listed here is verified directly with the owner. You see the exact rent, deposit, and society charges upfront, and our local coordinator meets you at the flat for the viewing."
        cta={{ label: "Register your rental requirement", href: "#enquire" }}
        secondary={{ label: "Own a flat to rent out?", href: "/rental-management" }}
      />

      <Section
        id="available-rentals"
        tone="white"
        title={
          listings.length > 0
            ? `Available verified homes (${listings.length})`
            : "Current verified availability"
        }
        text={
          listings.length > 0
            ? "Select a flat to view full details, society charges, eligibility and book a guided viewing."
            : "We only publish flats after verifying ownership, keys and society terms. When a flat is taken or between turnovers, we match registered tenants first."
        }
      >
        <RentalDiscoveryClient listings={listings} />
      </Section>

      <EnquirySection
        title="Register your rental requirement"
        text="Share your preferred society, flat size, monthly budget, and move-in window. We reach out within 2 working hours (Monday to Saturday) and alert you first when a verified flat matches."
        id="rental-seeker"
        details={{
          leadType: "rental_enquiry",
          persona: "prospective_tenant",
          sourcePage: "/rentals",
        }}
        choice={{
          name: "configuration",
          label: "What size flat are you looking for?",
          options: [
            { label: "2 BHK flat" },
            { label: "3 BHK flat" },
            { label: "Independent floor or house" },
          ],
        }}
        askEmail
        rentalQualifier
        askNotes
        submitLabel="Register rental requirement"
      />
    </>
  );
}
