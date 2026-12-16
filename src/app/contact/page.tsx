import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { PageHero } from "@/components/sections/PageHero";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import { SITE_CONFIG } from "@/config/site";
import { ENQUIRY_LOCALITIES } from "@/lib/crm/types";
import { pageMetadata } from "@/lib/seo/metadata";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

export const metadata = pageMetadata({
  title: "Contact Ibhan | Property Help in Joka, Kolkata",
  description:
    "Ask about vacant flat care, renting out or repairs in Joka, Kolkata. Send the short form, call, or message on WhatsApp. We reply within 2 working hours.",
  path: "/contact",
});

const SERVICES = [
  { label: "Property management", send: { serviceScope: "property-management" } },
  { label: "Rental management", send: { serviceScope: "rental-management" } },
  { label: "A repair", send: { serviceScope: "maintenance" } },
];

const LINK = "font-medium text-[#3D5266] underline underline-offset-4";

/** A link can choose the service and the society, as in /contact?service=maintenance. */
async function ContactForm({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { service, area } = await searchParams;
  const initial = SERVICES.findIndex((option) => option.send.serviceScope === service);
  return (
    <EnquiryForm
      id="contact"
      endpoint="/api/enquiries"
      details={{ sourcePage: "contact" }}
      choice={{
        name: "service",
        label: "What do you need?",
        options: SERVICES,
        initial: initial < 0 ? undefined : initial,
      }}
      initialLocality={ENQUIRY_LOCALITIES.find((place) => place === area)}
      askEmail
      askNotes
      submitLabel="Send my request"
    />
  );
}

export default function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
        title="Talk to Ibhan about your Joka home"
        intro="Send the short form, call or message us. We reply within 2 working hours, Monday to Saturday."
      />

      <section className="bg-[#F5F3EE] pb-14 sm:pb-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="grid items-start gap-6 lg:grid-cols-12">
            <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-8">
              <Suspense
                fallback={
                  <div className="min-h-[760px] text-base text-[#5C635A] sm:min-h-[560px]">
                    Loading the form...
                  </div>
                }
              >
                <ContactForm searchParams={searchParams} />
              </Suspense>
            </div>

            <aside className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-4">
              <h2 className="text-xl font-semibold text-[#262924]">Call or message us</h2>
              <ul className="mt-5 space-y-4 text-base text-[#1E211D]">
                <li className="flex items-start gap-3">
                  <Phone className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                  <a href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, "")}`} className={LINK}>
                    {SITE_CONFIG.contactPhone}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <Mail className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                  <a
                    href={`mailto:${SITE_CONFIG.contactEmail}`}
                    className={`min-w-0 break-words ${LINK}`}
                  >
                    {SITE_CONFIG.contactEmail}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <Clock className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                  <span>{SITE_CONFIG.officeHours}</span>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                  <span>{SITE_CONFIG.officeAddress}</span>
                </li>
              </ul>
              <WhatsAppButton
                variant="primary"
                className="mt-6"
                message="Hello Ibhan Property Management, I would like to discuss my home in Joka."
              />
              <p className="mt-6 border-t border-[#DDD9D0] pt-5 text-base leading-[1.65] text-[#5C635A]">
                Live in a home we manage?{" "}
                <Link href="/tenant-support" className={LINK}>
                  Report a repair in the Resident Portal
                </Link>
                .
              </p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
