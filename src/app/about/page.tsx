import { EnquirySection } from "@/components/sections/EnquirySection";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { MEDIA_ASSETS } from "@/config/media";
import { COVERAGE_ZONES, RESPONSIBILITIES_COMPARISON } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";
import { MapPin } from "lucide-react";
import Link from "next/link";

const LOCAL_FACTS = [
  { label: "Coverage", value: "Joka & Diamond Park" },
  { label: "Proof", value: "Dated photos every visit" },
  { label: "Approvals", value: "Written quotes first" },
] as const;

export const metadata = pageMetadata({
  title: "About Ibhan | Property Managers in Joka, Kolkata",
  description:
    "Who does what when Ibhan looks after your home in Joka: what we handle, what you decide, and the societies and neighbourhoods we cover.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "About Ibhan" }]}
        title="Local property managers for Joka homes"
        intro="Ibhan looks after flats and houses in and around Joka, Kolkata. You get one local contact, dated photos and a written record of every cost."
        photo={MEDIA_ASSETS.featureManagement}
        cta={{ label: "Request a call", href: "#enquire" }}
      />

      <Section tone="white" title="A small area, so we can get there">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 text-base leading-[1.65] text-[#1E211D] lg:col-span-7">
            <p>
              Many people who own homes in Joka live in another city or abroad.
              Leaving a key with a neighbour works until a pipe leaks, a tenant
              moves out or the society sends a notice.
            </p>
            <p>
              We keep daily field operations centred on Joka (700104), covering
              Godrej Se7en, DTC Southern Heights, PS The 102, Diamond Park, and
              nearby homes. Keeping travel short lets us inspect on the agreed
              day and stay on site while a repair is completed, while helping
              tenants who commute along the Joka to Majerhat Metro line toward
              Behala, Taratala, New Alipore, and Tollygunge. Explore{" "}
              <Link
                href="/property-management"
                className="font-medium text-[#3D5266] underline underline-offset-4"
              >
                property care
              </Link>
              ,{" "}
              <Link
                href="/rental-management"
                className="font-medium text-[#3D5266] underline underline-offset-4"
              >
                rental management
              </Link>
              , or{" "}
              <Link
                href="/rentals"
                className="font-medium text-[#3D5266] underline underline-offset-4"
              >
                verified Joka rentals
              </Link>
              .
            </p>
            <dl className="grid gap-4 border-t border-[#DDD9D0] pt-5 sm:grid-cols-3">
              {LOCAL_FACTS.map((fact) => (
                <div key={fact.label}>
                  <dt className="type-eyebrow text-[#3D5266]">{fact.label}</dt>
                  <dd className="mt-1 text-base font-semibold text-[#262924]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6 lg:col-span-5">
            <p className="type-eyebrow text-[#3D5266]">Where we work</p>
            <h3 className="mt-1.5 text-lg font-semibold text-[#262924]">
              Societies and neighbourhoods in Joka
            </h3>
            <ul className="mt-4 divide-y divide-[#DDD9D0] border-t border-[#DDD9D0]">
              {COVERAGE_ZONES.map((zone) => (
                <li key={zone.name} className="flex items-start gap-3 py-3 last:pb-0">
                  <MapPin
                    className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#262924]">{zone.name}</p>
                    <p className="text-sm text-[#5C635A]">{zone.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </Section>

      <Section id="responsibilities" title="What we handle and what you decide">
        <div className="overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF]">
          <div className="hidden grid-cols-12 gap-6 border-b border-[#DDD9D0] bg-[#EAE6DD] px-6 py-4 text-base font-semibold text-[#262924] md:grid">
            <div className="col-span-3">Area</div>
            <div className="col-span-5">Ibhan handles</div>
            <div className="col-span-4">You decide and provide</div>
          </div>
          <div className="divide-y divide-[#DDD9D0]">
            {RESPONSIBILITIES_COMPARISON.map((row) => (
              <div
                key={row.area}
                className="grid gap-3 px-6 py-5 text-base leading-[1.6] md:grid-cols-12 md:gap-6"
              >
                <h3 className="font-semibold text-[#262924] md:col-span-3">{row.area}</h3>
                <div className="text-[#1E211D] md:col-span-5">
                  <span className="block text-sm font-semibold text-[#3D5266] md:hidden">
                    Ibhan handles
                  </span>
                  {row.ibhan}
                </div>
                <div className="text-[#5C635A] md:col-span-4">
                  <span className="block text-sm font-semibold text-[#3D5266] md:hidden">
                    You decide and provide
                  </span>
                  {row.owner}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <EnquirySection
        title="Request a 15-minute call"
        text="Ask us anything before you decide. We confirm the time within 2 working hours, Monday to Saturday."
        id="call"
        details={{ leadType: "nri_consultation", sourcePage: "/about" }}
        choice={{
          name: "preferredWindow",
          label: "When should we call? (India time)",
          options: [
            { label: "Morning, 10 am to 1 pm" },
            { label: "Afternoon, 2 pm to 5 pm" },
            { label: "Evening, 5 pm to 6:30 pm" },
          ],
        }}
        submitLabel="Request a call"
      />
    </>
  );
}
