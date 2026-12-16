import { Section } from "@/components/sections/Section";
import { PROCESS_STEPS } from "@/data/services";

export function ProcessTimeline() {
  return (
    <Section id="how-it-works" tone="white" title="How it works">
      <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {PROCESS_STEPS.map((step, index) => (
          <li key={step.title}>
            <span className="type-figure inline-flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#EAE6DD] text-base font-semibold text-[#262924]">
              {index + 1}
            </span>
            <h3 className="mt-4 text-lg font-semibold text-[#262924]">{step.title}</h3>
            <p className="mt-1.5 text-base leading-[1.65] text-[#5C635A]">{step.description}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
