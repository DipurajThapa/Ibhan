import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function JokaCommunitiesShowcase() {
  return (
    <section
      id="joka-communities"
      className="border-t border-[#DDD9D0] bg-[#FFFFFF] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="reveal">
          <div className="flex flex-col justify-between gap-4 border-b border-[#DDD9D0] pb-6 md:flex-row md:items-end">
            <div>
              <p className="type-eyebrow text-[#3D5266]">Where we work</p>
              <h2 className="type-section mt-2 text-[#262924]">
                Societies and homes we cover in Joka
              </h2>
            </div>
            <Link
              href="/property-management"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 transition-colors duration-150 hover:text-[#3D5266]"
            >
              <span>See property management</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* 12-Column Asymmetric Architectural Bento Photo Gallery */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Primary Lead Feature — Godrej Se7en */}
          <Link
            href="/property-management#care"
            className="group relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[12px] bg-[#EAE6DD] lg:col-span-6 lg:min-h-[540px]"
          >
            <Image
              src={MEDIA_ASSETS.communityTowers.src}
              alt={MEDIA_ASSETS.communityTowers.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#262924]/90 via-[#262924]/25 to-transparent"
            />
            <div className="relative z-10 p-7 sm:p-9">
              <p className="type-eyebrow text-[#EAE6DD]">
                2 and 3 BHK flats
              </p>
              <h3 className="mt-1.5 text-2xl font-semibold text-[#F5F3EE]">
                Godrej Se7en, Joka
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#DDD9D0]">
                Vacant flat visits, meter readings, tenant search and
                supervised repairs.
              </p>
            </div>
          </Link>

          {/* Right Column Asymmetric Trio */}
          <div className="grid gap-6 lg:col-span-6">
            {/* Wide Horizontal Card — DTC Southern Heights */}
            <Link
              href="/property-management#care"
              className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[12px] bg-[#EAE6DD]"
            >
              <Image
                src={MEDIA_ASSETS.dtcTowers.src}
                alt={MEDIA_ASSETS.dtcTowers.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#262924]/90 via-[#262924]/25 to-transparent"
              />
              <div className="relative z-10 p-6 sm:p-7">
                <p className="type-eyebrow text-[#EAE6DD]">Gated society</p>
                <h3 className="mt-1 text-xl font-semibold text-[#F5F3EE]">
                  DTC Southern Heights, Joka
                </h3>
                <p className="mt-1.5 max-w-lg text-sm text-[#DDD9D0]">
                  Scheduled visits, monsoon checks and help with tenants from
                  viewing to handover.
                </p>
              </div>
            </Link>

            {/* Bottom Twin Pair — PS The 102 & Independent Houses */}
            <div className="grid gap-6 sm:grid-cols-2">
              <Link
                href="/rental-management"
                className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[12px] bg-[#EAE6DD]"
              >
                <Image
                  src={MEDIA_ASSETS.psThe102.src}
                  alt={MEDIA_ASSETS.psThe102.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#262924]/90 via-[#262924]/30 to-transparent"
                />
                <div className="relative z-10 p-6">
                  <p className="type-eyebrow text-[#EAE6DD]">Renting out</p>
                  <h3 className="mt-1 text-lg font-semibold text-[#F5F3EE]">
                    PS The 102, Joka
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#DDD9D0]">
                    Getting the flat ready, society papers and rent follow-up.
                  </p>
                </div>
              </Link>

              <Link
                href="/property-management#care"
                className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[12px] bg-[#EAE6DD]"
              >
                <Image
                  src={MEDIA_ASSETS.independentHome.src}
                  alt={MEDIA_ASSETS.independentHome.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#262924]/90 via-[#262924]/30 to-transparent"
                />
                <div className="relative z-10 p-6">
                  <p className="type-eyebrow text-[#EAE6DD]">
                    Joka neighbourhoods
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#F5F3EE]">
                    Independent houses
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#DDD9D0]">
                    Family houses and flats near IIM Joka and Diamond Park.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm text-[#5C635A]">
          Photos are illustrative and do not show the named buildings.
        </p>
      </div>
    </section>
  );
}
