import type { ServiceFaq } from "@/data/services";
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";

/** Native <details>, so every answer is in the page for readers and search engines alike. */
export function FaqAccordion({
  faqs,
  tone = "linen",
}: {
  faqs: ServiceFaq[];
  tone?: "white" | "linen";
}) {
  return (
    <section
      className={`border-t border-[#DDD9D0] py-12 sm:py-16 ${
        tone === "white" ? "bg-[#FFFFFF]" : "bg-[#F5F3EE]"
      }`}
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <h2 className="type-section text-[#262924]">Questions owners ask</h2>
            <p className="mt-3 max-w-md text-base leading-[1.65] text-[#5C635A]">
              Direct answers on property visits, written repair quotes, rent transfers, and society rules.
            </p>
            <Link
              href="#enquire"
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 transition-colors duration-150 hover:text-[#3D5266]"
            >
              <span>Have another question? Talk to us</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-[#DDD9D0] border-y border-[#DDD9D0] lg:col-span-7">
            {faqs.map((faq, index) => (
              <details key={faq.question} name="faq" open={index === 0} className="group py-4">
                <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 py-1 text-lg font-semibold text-[#262924] [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <Plus
                    className="h-5 w-5 shrink-0 text-[#3D5266] transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <p className="pb-2 pt-2 text-base leading-[1.65] text-[#1E211D]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
