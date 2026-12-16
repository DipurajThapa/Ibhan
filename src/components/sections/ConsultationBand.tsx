import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import Link from "next/link";

interface ConsultationBandProps {
  heading?: string;
  subheading?: string;
  defaultService?: "property-management" | "rental-management" | "maintenance";
}

/**
 * One Deep Slate (#3D5266) closing band per page (Website Design Kit p.4 & p.11).
 * Warm Linen text (#F5F3EE on #3D5266 = 7.45:1+ AAA / White 8.09:1 AAA) with single Brushed Brass CTA.
 */
export function ConsultationBand({
  heading = "Ready to hand it over?",
  subheading = "Message us on WhatsApp or share a short property brief. One named person replies within 2 working hours.",
  defaultService,
}: ConsultationBandProps) {
  const contactHref = defaultService
    ? `/contact?service=${defaultService}`
    : "/contact";

  return (
    <section className="bg-[#3D5266] py-16 text-[#F5F3EE] sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="type-section text-[#F5F3EE]">{heading}</h2>
            <p className="measure-prose mt-2 text-base leading-[1.65] text-[#F5F3EE]/90">
              {subheading}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <WhatsAppButton
              variant="accent"
              label="Talk to us on WhatsApp"
              message="Hello Ibhan Property Management, I would like to discuss management for my residential property in Joka."
            />
            <Link
              href={contactHref}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#F5F3EE]/60 px-5 py-2.5 text-base font-medium text-[#F5F3EE] transition-colors duration-150 hover:bg-[#F5F3EE]/10"
            >
              Tell us about your home
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
