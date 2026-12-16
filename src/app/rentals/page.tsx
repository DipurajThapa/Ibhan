import { EnquirySection } from "@/components/sections/EnquirySection";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { ArrowRight, CheckCircle2, Home, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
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
        {listings.length === 0 ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6 sm:p-8 lg:col-span-7">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF0F2] text-[#3D5266]">
                  <Home className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-[#262924]">
                    No verified flats are open for immediate viewing today
                  </h3>
                  <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">
                    Rather than showing outdated or unverified listings, we notify
                    registered prospective tenants as soon as a verified 2 or 3 BHK
                    flat in Godrej Se7en, DTC Southern Heights, PS The 102 or
                    Diamond Park becomes available.
                  </p>
                  <Link href="#enquire" className="btn btn-dark mt-5">
                    <span>Get priority viewing alerts</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5">
              <h3 className="text-lg font-semibold text-[#262924]">
                What you can expect when renting through Ibhan
              </h3>
              <ul className="mt-4 space-y-3 text-sm leading-[1.6] text-[#1E211D]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
                  <span>You sign directly with the verified flat owner and pay rent straight to their bank account.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
                  <span>Move-in photo inventory and society NOC handled cleanly</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
                  <span>Resident Portal login for tracked repair requests during your stay</span>
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => {
              const cover = item.photos[0];
              return (
                <article
                  key={item.slug}
                  data-testid={`rental-card-${item.slug}`}
                  className="flex flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF]"
                >
                  <Link
                    href={`/rentals/${item.slug}`}
                    className="relative aspect-[16/10] w-full bg-[#EAE6DD]"
                  >
                    {cover ? (
                      <Image
                        src={cover.src}
                        alt={cover.alt}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-[#5C635A]">
                        Verified Joka Rental
                      </div>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="type-eyebrow text-[#3D5266]">
                      {item.configuration} · {item.furnishing.replace("-", " ")}
                    </p>
                    <h3 className="mt-1.5 text-xl font-semibold text-[#262924]">
                      <Link href={`/rentals/${item.slug}`} className="hover:text-[#3D5266]">
                        {item.title}
                      </Link>
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5C635A]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                      <span>{item.locality}</span>
                    </p>
                    <div className="mt-4 flex items-baseline justify-between border-t border-[#EAE6DD] pt-4">
                      <div>
                        <span className="type-figure text-2xl font-bold text-[#262924]">
                          ₹{item.monthlyRent.toLocaleString("en-IN")}
                        </span>
                        <span className="text-sm text-[#5C635A]"> / month</span>
                      </div>
                      {item.areaSqft > 0 && (
                        <span className="type-figure text-sm text-[#5C635A]">
                          {item.areaSqft} sq ft
                        </span>
                      )}
                    </div>
                    <div className="mt-auto pt-5">
                      <Link href={`/rentals/${item.slug}`} className="btn btn-dark w-full">
                        <span>View flat &amp; book visit</span>
                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Section>

      <EnquirySection
        title="Register your rental requirement"
        text="Share your preferred society, flat size, and move-in month. We reach out within 2 working hours (Monday to Saturday) and alert you first when a verified flat matches."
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
        askNotes
        submitLabel="Register rental requirement"
      />
    </>
  );
}
