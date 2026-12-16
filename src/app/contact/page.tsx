import { OwnerOnboardingForm } from "@/components/forms/OwnerOnboardingForm";
import { PageHero } from "@/components/sections/PageHero";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import { SITE_CONFIG } from "@/config/site";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { pageMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { Suspense } from "react";

export const metadata = pageMetadata({
  title: "Contact Ibhan | Property Help in Joka, Kolkata",
  description:
    "Ask about vacant flat care, renting out or repairs in Joka, Kolkata. Send the short form, call, or message on WhatsApp. We reply within 2 working hours.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Contact" },
        ]}
        eyebrow="Contact"
        titlePlain="Talk to Ibhan about"
        titleItalic="your Joka home"
        intro="Three short steps, about two minutes. A named person replies within 2 working hours, Monday to Saturday."
      />

      <section className="bg-[#F5F3EE] py-14 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Suspense
                fallback={
                  <div className="min-h-[760px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A] sm:min-h-[560px]">
                    Loading the form...
                  </div>
                }
              >
                <OwnerOnboardingForm />
              </Suspense>
            </div>

            <aside className="space-y-6 lg:col-span-5">
              <div className="rounded-[12px] border border-[#444A41] bg-[#262924] p-6 text-[#F5F3EE] sm:p-8">
                <p className="type-eyebrow text-[#8FA3B5]">
                  WhatsApp
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-[#F5F3EE]">
                  Prefer to send a message?
                </h2>
                <p className="mt-3 text-base leading-[1.65] text-[#B8BDB3]">
                  Useful if you live abroad, or want to send a photo, floor plan
                  or location first.
                </p>
                <div className="mt-5">
                  <WhatsAppButton
                    variant="accent"
                    label="Talk to us on WhatsApp"
                    message="Hello Ibhan Property Management, I would like to book a consultation for my property in Joka."
                  />
                </div>
              </div>

              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
                <h2 className="text-xl font-semibold text-[#262924]">
                  Office and hours
                </h2>
                <ul className="mt-4 space-y-3.5 text-base text-[#1E211D]">
                  <li className="flex items-start gap-3">
                    <MapPin
                      className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]"
                      aria-hidden="true"
                    />
                    <span>{SITE_CONFIG.officeAddress}</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Phone
                      className="h-4 w-4 shrink-0 text-[#3D5266]"
                      aria-hidden="true"
                    />
                    <a
                      href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, "")}`}
                      className="text-[#3D5266] underline decoration-[#3D5266]/50 underline-offset-4 hover:decoration-[#3D5266]"
                    >
                      {SITE_CONFIG.contactPhone}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <Mail
                      className="h-4 w-4 shrink-0 text-[#3D5266]"
                      aria-hidden="true"
                    />
                    <a
                      href={`mailto:${SITE_CONFIG.contactEmail}`}
                      className="text-[#3D5266] underline decoration-[#3D5266]/50 underline-offset-4 hover:decoration-[#3D5266]"
                    >
                      {SITE_CONFIG.contactEmail}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <Clock
                      className="h-4 w-4 shrink-0 text-[#3D5266]"
                      aria-hidden="true"
                    />
                    <span className="text-[#5C635A]">{SITE_CONFIG.officeHours}</span>
                  </li>
                </ul>

                <div className="mt-6 border-t border-[#DDD9D0] pt-4 text-sm text-[#5C635A]">
                  Are you a current resident requesting a flat repair?{" "}
                  <Link
                    href="/tenant-support"
                    className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                  >
                    Sign in to Resident Portal
                  </Link>
                  . Own a flat that needs a repair?{" "}
                  <Link
                    href="/property-management#maintenance"
                    className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
                  >
                    Ask for a repair quote
                  </Link>
                  .
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
