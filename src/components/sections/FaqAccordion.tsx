import type { ServiceFaq } from "@/data/services";
import { Plus } from "lucide-react";

/** Native <details>, so every answer is in the page for readers and search engines alike. */
export function FaqAccordion({
  title = "Questions owners ask",
  faqs,
  surface = "white",
}: {
  title?: string;
  faqs: ServiceFaq[];
  surface?: "white" | "linen";
}) {
  const bgClass = surface === "linen" ? "bg-[#F5F3EE]" : "bg-[#FFFFFF]";

  return (
    <section className={`border-t border-[#DDD9D0] ${bgClass} py-16 sm:py-24`}>
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <p className="type-eyebrow text-[#3D5266]">Questions and answers</p>
        <h2 className="type-section mt-3 text-[#262924]">{title}</h2>

        <div className="mt-10 max-w-[920px] divide-y divide-[#DDD9D0] border-y border-[#DDD9D0]">
          {faqs.map((faq, index) => (
            <details key={faq.question} name="faq" open={index === 0} className="group py-5">
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 py-1 text-lg font-semibold text-[#262924] [&::-webkit-details-marker]:hidden">
                {faq.question}
                <Plus
                  className="h-5 w-5 shrink-0 text-[#3D5266] transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <p className="measure-prose pb-2 pt-2 text-base leading-[1.65] text-[#1E211D]">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
