import { RentalPropertySidebar } from "@/components/forms/RentalPropertySidebar";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_CONFIG } from "@/config/site";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { Check, MapPin, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

export const instant = false;

interface RentalListingPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: RentalListingPageProps): Promise<Metadata> {
  const { slug } = await params;
  const listing = rentalListingsRepository.getPublishedBySlug(slug);
  if (listing) {
    return pageMetadata({
      title: `${listing.configuration} for Rent in ${listing.society}, Joka | Ibhan`,
      description: `${listing.configuration} ${listing.furnishing.replace("-", " ")} flat in ${listing.locality} at ₹${listing.monthlyRent.toLocaleString("en-IN")}/month. Verified by Ibhan Property Management.`,
      path: `/rentals/${listing.slug}`,
    });
  }
  const unavailable = rentalListingsRepository.getUnavailableVerifiedBySlug(slug);
  if (unavailable) {
    return pageMetadata({
      title: `${unavailable.configuration} in ${unavailable.society} (Currently Unavailable) | Ibhan`,
      description: `This verified ${unavailable.configuration} rental in ${unavailable.locality} is currently ${unavailable.status === "rented" ? "rented" : "reserved"}. Browse available Joka flats or register your requirement.`,
      path: `/rentals/${unavailable.slug}`,
      index: false,
      follow: true,
    });
  }
  return {
    title: "Rental listing not found | Ibhan Property Management",
    robots: { index: false, follow: false },
  };
}

export default async function RentalListingPage({ params }: RentalListingPageProps) {
  await connection();
  const { slug } = await params;
  const listing = rentalListingsRepository.getPublishedBySlug(slug);
  if (!listing) {
    // If this was a previously verified flat that is now rented or reserved,
    // show a helpful recovery page with comparable available homes instead of a dead-end 404.
    const unavailable = rentalListingsRepository.getUnavailableVerifiedBySlug(slug);
    if (!unavailable) {
      notFound();
    }
    const alternatives = rentalListingsRepository.listPublished().slice(0, 3);
    return (
      <section className="bg-[#F5F3EE] py-12 sm:py-16">
        <div className="mx-auto max-w-[1120px] px-5 sm:px-8 lg:px-10">
          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-7 sm:p-10">
            <p className="type-eyebrow text-[#7A4B0E]">No longer available</p>
            <h1 className="mt-2 text-2xl font-bold text-[#262924] sm:text-3xl">
              This {unavailable.configuration} in {unavailable.society} has been{" "}
              {unavailable.status === "rented" ? "rented" : "reserved"}
            </h1>
            <p className="mt-3 max-w-2xl text-base text-[#5C635A]">
              We remove flats from booking as soon as a tenant reserves or moves in so you never waste time visiting an unavailable home. Browse verified alternatives below or register your requirement for priority alerts.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/rentals" className="btn btn-dark">
                Browse available Joka flats
              </Link>
              <Link href="/rentals#enquire" className="btn btn-outline">
                Register my requirement
              </Link>
            </div>
          </div>

          {alternatives.length > 0 && (
            <div className="mt-10">
              <h2 className="text-xl font-semibold text-[#262924]">
                Similar verified flats open for viewing
              </h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {alternatives.map((alt) => (
                  <Link
                    key={alt.slug}
                    href={`/rentals/${alt.slug}`}
                    className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-5 transition-shadow hover:shadow-sm"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#3D5266]">
                      {alt.configuration} · {alt.society}
                    </p>
                    <p className="mt-1 text-base font-semibold text-[#262924]">{alt.title}</p>
                    <p className="type-figure mt-2 text-lg font-bold text-[#262924]">
                      ₹{alt.monthlyRent.toLocaleString("en-IN")} / mo
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  const maintMatch = (listing.maintenanceCharges || "").replace(/,/g, "").match(/\d+/);
  const maintNumeric = maintMatch ? Number(maintMatch[0]) : 0;
  const monthlyRecurring = listing.monthlyRent + maintNumeric;
  const estimatedMoveIn =
    listing.securityDeposit > 0 ? monthlyRecurring + listing.securityDeposit : 0;
  const confirmedDate = listing.updatedAt
    ? new Date(listing.updatedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

  const schema = {
    "@context": "https://schema.org",
    "@type": "Apartment",
    "@id": `${SITE_CONFIG.siteUrl}/rentals/${listing.slug}#apartment`,
    name: listing.title,
    description: listing.description,
    url: `${SITE_CONFIG.siteUrl}/rentals/${listing.slug}`,
    image: listing.photos.map((photo) => new URL(photo.src, SITE_CONFIG.siteUrl).toString()),
    ...(listing.areaSqft > 0
      ? {
          floorSize: {
            "@type": "QuantitativeValue",
            value: listing.areaSqft,
            unitCode: "FTK",
            unitText: "sq ft",
          },
        }
      : {}),
    containedInPlace: {
      "@type": "Residence",
      name: listing.society,
      address: {
        "@type": "PostalAddress",
        addressLocality: listing.locality,
        addressRegion: "West Bengal",
        postalCode: "700104",
        addressCountry: "IN",
      },
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: listing.locality,
      addressRegion: "West Bengal",
      postalCode: "700104",
      addressCountry: "IN",
    },
    ...(listing.amenities.length > 0
      ? {
          amenityFeature: listing.amenities.map((amenity) => ({
            "@type": "LocationFeatureSpecification",
            name: amenity,
            value: true,
          })),
        }
      : {}),
    offers: {
      "@type": "Offer",
      price: listing.monthlyRent,
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      seller: { "@id": `${SITE_CONFIG.siteUrl}/#business` },
    },
  };

  return (
    <>
      <JsonLd data={schema} />

      <section className="bg-[#F5F3EE] py-8 sm:py-12">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <Breadcrumbs
            crumbs={[
              { label: "Home", href: "/" },
              { label: "Rental Properties", href: "/rentals" },
              { label: listing.title },
            ]}
          />

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="type-eyebrow inline-flex items-center gap-1.5 text-[#2F6248]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Owner-verified rental · {listing.configuration} ·{" "}
                {listing.furnishing.replace("-", " ")}
              </p>
              <h1 className="mt-2 text-[2rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#262924] sm:text-[2.5rem]">
                {listing.title}
              </h1>
              <p className="mt-2 flex items-center gap-1.5 text-base text-[#5C635A]">
                <MapPin className="h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                <span>{listing.locality}</span>
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] px-6 py-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                Monthly rent
              </p>
              <p className="type-figure text-3xl font-bold text-[#262924]">
                ₹{listing.monthlyRent.toLocaleString("en-IN")}
                <span className="text-base font-normal text-[#5C635A]"> / mo</span>
              </p>
            </div>
          </div>

          {listing.photos.length > 0 && (
            <div className="mt-7 grid gap-4 md:grid-cols-12">
              <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD] md:col-span-8">
                <Image
                  src={listing.photos[0].src}
                  alt={listing.photos[0].alt}
                  fill
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 768px) 100vw, 66vw"
                  className="object-cover"
                />
              </div>
              {listing.photos.length > 1 && (
                <div className="grid gap-4 md:col-span-4">
                  {listing.photos.slice(1, 3).map((photo) => (
                    <div
                      key={photo.src}
                      className="relative aspect-[16/10] overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD]"
                    >
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="border-t border-[#DDD9D0] bg-[#FFFFFF] py-10 sm:py-14">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-7">
              {/* Key Property Facts & Cost Breakdown */}
              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-6">
                <dl className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                      Security deposit
                    </dt>
                    <dd className="type-figure mt-1 text-base font-semibold text-[#262924]">
                      {listing.securityDeposit > 0
                        ? `₹${listing.securityDeposit.toLocaleString("en-IN")}`
                        : "Confirmed on enquiry"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                      Society charges
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#262924]">
                      {listing.maintenanceCharges || "As per society bill"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                      Floor area
                    </dt>
                    <dd className="type-figure mt-1 text-base font-semibold text-[#262924]">
                      {listing.areaSqft > 0 ? `${listing.areaSqft} sq ft` : "Not specified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                      Availability
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-[#262924]">
                      {listing.availableFrom || "Immediate"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 grid gap-3 border-t border-[#DDD9D0] pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                      Estimated monthly outlay
                    </p>
                    <p className="type-figure mt-0.5 text-lg font-bold text-[#262924]">
                      ₹{monthlyRecurring.toLocaleString("en-IN")} / mo
                      {maintNumeric > 0 ? (
                        <span className="ml-1.5 text-xs font-normal text-[#5C635A]">
                          (rent + society maintenance)
                        </span>
                      ) : (
                        <span className="ml-1.5 text-xs font-normal text-[#5C635A]">
                          + society charges (to be confirmed)
                        </span>
                      )}
                    </p>
                  </div>
                  {estimatedMoveIn > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
                        Estimated move-in total
                      </p>
                      <p className="type-figure mt-0.5 text-lg font-bold text-[#262924]">
                        ₹{estimatedMoveIn.toLocaleString("en-IN")}
                        <span className="ml-1.5 text-xs font-normal text-[#5C635A]">
                          (first month + deposit)
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-xs text-[#5C635A]">
                  Excludes applicable brokerage, electricity or gas bills, and society moving charges (confirmed in writing before reservation).
                  {confirmedDate ? ` Last confirmed on ${confirmedDate}.` : ""}
                </p>
              </div>

              {listing.description && (
                <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
                  <h2 className="text-2xl font-semibold text-[#262924]">About this home</h2>
                  <p className="mt-3 whitespace-pre-line text-base leading-[1.7] text-[#1E211D]">
                    {listing.description}
                  </p>
                </div>
              )}

              {listing.eligibility && (
                <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE]/50 p-6">
                  <h2 className="text-lg font-semibold text-[#262924]">
                    Rental eligibility and lease terms
                  </h2>
                  <p className="mt-1.5 text-base leading-[1.65] text-[#5C635A]">
                    {listing.eligibility}
                  </p>
                </div>
              )}

              {listing.amenities.length > 0 && (
                <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
                  <h2 className="text-xl font-semibold text-[#262924]">
                    Flat and society amenities
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {listing.amenities.map((amenity) => (
                      <li key={amenity} className="flex items-start gap-2.5 text-base text-[#1E211D]">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
                        <span>{amenity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {listing.nearby.length > 0 && (
                <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
                  <h2 className="text-xl font-semibold text-[#262924]">Nearby landmarks</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {listing.nearby.map((place) => (
                      <li
                        key={place}
                        className="rounded-full border border-[#DDD9D0] bg-[#F5F3EE] px-3.5 py-1.5 text-sm font-medium text-[#262924]"
                      >
                        {place}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <aside className="lg:sticky lg:top-24 lg:col-span-5">
              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6 sm:p-7">
                <RentalPropertySidebar
                  listingSlug={listing.slug}
                  society={listing.society}
                  locality={listing.locality}
                />
                <p className="mt-5 border-t border-[#DDD9D0] pt-4 text-xs text-[#5C635A]">
                  Own a flat in {listing.society}?{" "}
                  <Link
                    href="/rental-management"
                    className="font-medium text-[#3D5266] underline underline-offset-4"
                  >
                    See how Ibhan manages rentals for owners
                  </Link>
                  .
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
