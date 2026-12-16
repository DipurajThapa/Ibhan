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
        title="How we handle your details"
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
                When you send an owner enquiry, callback request, property visit
                booking, rental application, or resident repair request, we
                record your name, phone number, email address if you give one,
                locality or flat reference, and request notes to coordinate your
                service and assign a local coordinator.
              </p>
              <p>
                During tenancy onboarding and ongoing care, we also store rental
                application details, digital agreement acceptance timestamps,
                UPI payment verification references, monthly owner statements,
                and resident repair photographs. These records are accessible
                only to authorised Ibhan staff and the relevant property owner
                or tenant.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold text-[#262924]">
                2. Owner Notes newsletter
              </h2>
              <p>
                Monthly Owner Notes are sent only when you actively tick the
                consent box. Service and booking updates remain separate from
                marketing notes. You can stop newsletter emails immediately
                using the link in every note or on the{" "}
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
                3. Cookies, browser storage, and first-party measurement
              </h2>
              <p>
                We use one essential session cookie to keep signed-in owners,
                residents, coordinators, and administrators logged in. We do not
                use third-party advertising cookies.
              </p>
              <p>
                To understand which pages and listings lead to enquiries, we
                record lightweight first-party events (such as listing views,
                form submissions, and booking completions) along with campaign
                tags on our server. Your browser also keeps campaign tags, ad
                click identifiers and a visit identifier in session storage so
                we can connect enquiries to their source. We exclude private
                signing, checkout and account pages from funnel tracking.
              </p>
              <p>
                Forms offer an optional, unchecked-by-default box to remember
                your name, phone, email, and locality in your browser so you do
                not have to retype them on repeat visits. If you tick that box,
                the details stay only on your device for up to 30 days and can
                be removed at any time using the &ldquo;Clear saved details&rdquo;
                button shown on any form.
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
    </>
  );
}
