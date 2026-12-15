import { Reveal } from "@/components/motion/MotionPrimitives";
import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function JokaCommunitiesShowcase() {
  return (
    <section
      id="joka-communities"
      className="border-t border-[#D8D3C7] bg-[#FFFFFF] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <Reveal>
          <div className="flex flex-col justify-between gap-4 border-b border-[#D8D3C7] pb-6 md:flex-row md:items-end">
            <div>
              <p className="type-eyebrow text-[#5B7186]">Priority Communities</p>
              <h2 className="type-section mt-2 text-[#262924]">
                Gated towers and homes in Joka
              </h2>
            </div>
            <Link
              href="/property-management"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 transition-colors duration-150 hover:text-[#3D5266]"
            >
              <span>See all care plans</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        {/* 12-Column Asymmetric Architectural Bento Photo Gallery */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Primary Lead Feature — Godrej Se7en */}
          <Link
            href="/property-management#care"
            className="group relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[14px] bg-[#EAE6DD] lg:col-span-6 lg:min-h-[540px]"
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
              <p className="type-eyebrow text-[#8FA3B5]">
                2 &amp; 3 BHK Investment Flats
              </p>
              <h3 className="mt-1.5 text-2xl font-semibold text-[#F5F3EE]">
                Godrej Se7en, Joka
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#D8D3C7]">
                Vacant flat airing, CESC meter records, verified tenant search,
                and supervised repair coordination.
              </p>
            </div>
          </Link>

          {/* Right Column Asymmetric Trio */}
          <div className="grid gap-6 lg:col-span-6">
            {/* Wide Horizontal Card — DTC Southern Heights */}
            <Link
              href="/property-management#care"
              className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[14px] bg-[#EAE6DD]"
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
                <p className="type-eyebrow text-[#8FA3B5]">Gated Community</p>
                <h3 className="mt-1 text-xl font-semibold text-[#F5F3EE]">
                  DTC Southern Heights, Joka
                </h3>
                <p className="mt-1.5 max-w-lg text-sm text-[#D8D3C7]">
                  Fortnightly walkthroughs, monsoon waterproofing checks, and full
                  tenancy coordination.
                </p>
              </div>
            </Link>

            {/* Bottom Twin Pair — PS The 102 & Independent Houses */}
            <div className="grid gap-6 sm:grid-cols-2">
              <Link
                href="/rental-management"
                className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[14px] bg-[#EAE6DD]"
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
                  <p className="type-eyebrow text-[#8FA3B5]">Tenancy &amp; Care</p>
                  <h3 className="mt-1 text-lg font-semibold text-[#F5F3EE]">
                    PS The 102, Joka
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#D8D3C7]">
                    Move-in readiness, society permissions &amp; rent tracking.
                  </p>
                </div>
              </Link>

              <Link
                href="/property-management#maintenance"
                className="group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[14px] bg-[#EAE6DD]"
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
                  <p className="type-eyebrow text-[#8FA3B5]">
                    Joka Neighbourhoods
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#F5F3EE]">
                    Independent Houses
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#D8D3C7]">
                    Family bungalows &amp; local flats near IIM Joka &amp; Diamond Park.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
