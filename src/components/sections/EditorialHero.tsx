import { MEDIA_ASSETS } from "@/config/media";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const PROMISES = [
  { title: "Dated photos", detail: "After every visit" },
  { title: "Written quotes", detail: "Before any repair starts" },
  { title: "Rent straight to you", detail: "The tenant pays your bank" },
] as const;

export function EditorialHero() {
  return (
    <section className="relative overflow-hidden bg-[#F5F3EE]">
      <div className="relative mx-auto max-w-[1440px] lg:min-h-[560px]">
        <div className="relative h-[260px] w-full sm:h-[360px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[74%]">
          <Image
            src={MEDIA_ASSETS.heroEditorialInterior.src}
            alt={MEDIA_ASSETS.heroEditorialInterior.alt}
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 1024px) 100vw, 74vw"
            className="object-cover object-center lg:object-[68%_50%]"
          />
          {/* The photo fades into the page: upwards on phones, from the left on desktop. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#F5F3EE] via-[#F5F3EE]/15 to-transparent lg:hidden"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:absolute lg:inset-0 lg:block"
            style={{
              background:
                "linear-gradient(90deg, #F5F3EE 0%, rgba(245,243,238,0.97) 26%, rgba(245,243,238,0.78) 46%, rgba(245,243,238,0.16) 70%, rgba(245,243,238,0) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto flex max-w-[1320px] flex-col justify-center px-5 pb-10 pt-5 sm:px-8 lg:min-h-[560px] lg:px-10 lg:py-12">
          <div className="max-w-[560px]">
            <p className="type-eyebrow text-[#3D5266]">Property management in Joka, Kolkata</p>
            <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.025em] text-[#262924] sm:text-[3.25rem] lg:text-[3.75rem]">
              Your Joka home,
              <br />
              quietly cared for.
            </h1>
            <p className="type-lead mt-5 max-w-[500px] text-[#5C635A]">
              We check vacant flats, manage tenants and supervise repairs in
              Godrej Se7en, DTC Southern Heights, PS The 102 and homes across
              Joka.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="#enquire" className="btn btn-brass">
                <span>Request a call back</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link href="#services" className="btn btn-outline">
                See what we do
              </Link>
            </div>

            <p className="mt-4 text-sm text-[#5C635A]">
              Looking for a flat to rent in Joka?{" "}
              <Link
                href="/rentals"
                className="font-semibold text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
              >
                Browse verified rental flats
              </Link>
              .
            </p>

            <ul className="mt-10 grid gap-4 border-t border-[#DDD9D0] pt-6 sm:grid-cols-3">
              {PROMISES.map((promise) => (
                <li key={promise.title}>
                  <p className="text-base font-semibold text-[#262924]">{promise.title}</p>
                  <p className="text-sm text-[#5C635A]">{promise.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
