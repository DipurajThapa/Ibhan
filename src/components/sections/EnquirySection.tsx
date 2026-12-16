import { EnquiryForm, type EnquiryFormProps } from "@/components/forms/EnquiryForm";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import { SITE_CONFIG } from "@/config/site";

/** The closing Deep Slate band: one form, with a call or a message as the alternative. */
export function EnquirySection({
  title,
  text,
  ...form
}: { title: string; text: string } & EnquiryFormProps) {
  return (
    <section id="enquire" className="bg-[#3D5266] py-14 text-[#F5F3EE] sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <h2 className="type-section text-[#F5F3EE]">{title}</h2>
        <p className="measure-prose mt-3 text-base leading-[1.65] text-[#F5F3EE]/90">{text}</p>

        <div className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-12 lg:gap-12">
          <div className="rounded-[12px] bg-[#FFFFFF] p-6 text-[#1E211D] sm:p-8 lg:col-span-8">
            <EnquiryForm {...form} />
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-xl font-semibold text-[#F5F3EE]">Prefer to talk?</h3>
            <p className="mt-2 text-base leading-[1.65] text-[#F5F3EE]/90">
              Call{" "}
              <a
                href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, "")}`}
                className="whitespace-nowrap font-semibold text-[#F5F3EE] underline underline-offset-4"
              >
                {SITE_CONFIG.contactPhone}
              </a>{" "}
              or send us a message.
            </p>
            <p className="mt-2 text-sm text-[#F5F3EE]/90">{SITE_CONFIG.officeHours}</p>
            <WhatsAppButton
              variant="dark"
              className="mt-5"
              message="Hello Ibhan Property Management, I would like to discuss my home in Joka."
            />
          </div>
        </div>
      </div>
    </section>
  );
}
