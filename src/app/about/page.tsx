import { EnquirySection } from "@/components/sections/EnquirySection";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { MEDIA_ASSETS } from "@/config/media";
import { RESPONSIBILITIES_COMPARISON } from "@/data/services";
import { pageMetadata } from "@/lib/seo/metadata";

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
        <div className="measure-prose space-y-4 text-base leading-[1.65] text-[#1E211D]">
          <p>
            Many people who own homes in Joka live in another city or abroad.
            Leaving a key with a neighbour works until a pipe leaks, a tenant
            moves out or the society sends a notice.
          </p>
          <p>
            We keep to Godrej Se7en, DTC Southern Heights, PS The 102, Diamond
            Park and nearby homes. That keeps travel short, so we can visit on
            the agreed day and stay while a repair is done.
          </p>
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
