import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { PageHero } from "@/components/sections/PageHero";
import { SITE_CONFIG } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";
import Link from "next/link";

export const metadata = pageMetadata({
  title: "Privacy Notice | Ibhan Property Management",
  description:
    "How Ibhan Property Management uses and stores owner enquiries, resident repair requests, photos and Owner Notes sign-ups, and how to have them removed.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Privacy Notice" },
        ]}
        eyebrow="Privacy Notice"
        titlePlain="How we handle"
        titleItalic="your details"
        intro="We ask only for the information needed to assess your flat, schedule repairs, or send Owner Notes when you opt in."
      />

      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="measure-prose space-y-8 text-base leading-[1.65] text-[#1E211D]">
            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                1. What we collect and why
              </h2>
              <p>
                When you send an owner enquiry, callback request, or resident
                repair request, we record your name, phone number, locality or
                flat reference, and request notes solely to coordinate the next
                step and assign a local coordinator.
              </p>
              <p>
                Resident repair photos uploaded in the Resident Portal are stored
                only to diagnose the repair and verify completion with the owner.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                2. Owner Notes newsletter
              </h2>
              <p>
                Monthly Owner Notes are sent only when you actively tick the
                consent box. You can stop emails immediately using the link in
                every note or on the{" "}
                <Link
                  href="/newsletter/unsubscribe"
                  className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                >
                  unsubscribe page
                </Link>
                .
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                3. Cookies and choices
              </h2>
              <p>
                {SITE_CONFIG.analyticsEnabled
                  ? "Essential cookies keep residents and staff signed in. Analytics cookies run only if you accept them in our cookie notice, and you can change that choice at any time from Cookie preferences in the footer."
                  : "We use one essential cookie, which keeps residents and staff signed in. We do not use analytics or advertising cookies."}
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                4. Access, correction, or deletion
              </h2>
              <p>
                We never sell or share your phone number or email with outside
                brokers. To request correction or removal of an enquiry or
                subscription record, write to{" "}
                <a
                  href={`mailto:${SITE_CONFIG.contactEmail}`}
                  className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                >
                  {SITE_CONFIG.contactEmail}
                </a>{" "}
                or call {SITE_CONFIG.contactPhone}.
              </p>
            </section>
          </div>
        </div>
      </section>

      <ConsultationBand />
    </>
  );
}
