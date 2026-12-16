import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { PageHero } from "@/components/sections/PageHero";
import { SITE_CONFIG } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Terms of Use | Ibhan Property Management",
  description:
    "Terms for using the Ibhan Property Management website in Joka, Kolkata: when a service agreement starts, sample figures, and the limits of our guides.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Terms of Use" },
        ]}
        eyebrow="Terms"
        titlePlain="Website terms"
        titleItalic="of use"
        intro="Plain terms governing the use of this website, owner guides, and online enquiry forms."
      />

      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="measure-prose space-y-8 text-base leading-[1.65] text-[#1E211D]">
            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                1. Written agreements govern active management
              </h2>
              <p>
                Information on this website explains how Ibhan Property
                Management operates in Joka and South Kolkata. Actual property
                care, rental coordination, and maintenance services start only
                after a signed management scope and owner authorisation.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                2. Sample statements and owner guides
              </h2>
              <p>
                Illustrative monthly statement figures shown on the site are for
                format clarity only. Owner guides provide general practical
                checklists and are not formal legal or tax advice.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                3. Office details
              </h2>
              <p>
                {SITE_CONFIG.brandName}, {SITE_CONFIG.officeAddress}. Enquiries:{" "}
                {SITE_CONFIG.contactPhone} · {SITE_CONFIG.contactEmail}.
              </p>
            </section>
          </div>
        </div>
      </section>

      <ConsultationBand />
    </>
  );
}
