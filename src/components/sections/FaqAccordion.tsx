"use client";

import type { ServiceFaq } from "@/data/services";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";

export function FaqAccordion({
  title = "Questions owners ask",
  faqs,
  surface = "white",
}: {
  title?: string;
  faqs: ServiceFaq[];
  surface?: "white" | "linen";
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const bgClass = surface === "linen" ? "bg-[#F5F3EE]" : "bg-[#FFFFFF]";

  return (
    <section className={`border-t border-[#DDD9D0] ${bgClass} py-16 sm:py-24`}>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div>
          <p className="type-eyebrow text-[#3D5266]">Questions and Answers</p>
          <h2 className="type-section mt-3 text-[#262924]">{title}</h2>
        </div>

        <div className="mt-10 max-w-[920px] divide-y divide-[#DDD9D0] border-y border-[#DDD9D0]">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={faq.question} className="py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-4 py-1 text-left"
                >
                  <span className="text-lg font-semibold text-[#262924]">
                    {faq.question}
                  </span>
                  {isOpen ? (
                    <Minus
                      className="h-5 w-5 shrink-0 text-[#3D5266]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus
                      className="h-5 w-5 shrink-0 text-[#5C635A]"
                      aria-hidden="true"
                    />
                  )}
                </button>
                {isOpen && (
                  <p className="measure-prose pb-2 pt-2 text-base leading-[1.65] text-[#1E211D]">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
