import { ProgressiveStep, Reveal } from "@/components/motion/MotionPrimitives";
import { PROCESS_STEPS } from "@/data/services";

export function ProcessTimeline() {
  return (
    <section
      id="how-it-works"
      className="border-t border-[#D8D3C7] bg-[#FFFFFF] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <Reveal>
          <p className="type-eyebrow text-[#5B7186]">Operating Rhythm</p>
          <h2 className="type-section mt-2 text-[#262924]">
            Four steps from handover to monthly report
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-8 border-t border-[#D8D3C7] pt-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {PROCESS_STEPS.map((step, index) => (
            <ProgressiveStep key={step.number} index={index}>
              <div className="flex h-full flex-col border-l border-[#D8D3C7] pl-5 first:border-l-0 first:pl-0 sm:border-l sm:pl-5">
                <span className="type-figure text-4xl font-semibold tracking-tight text-[#8FA3B5]">
                  {step.number}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-[#262924]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-[1.65] text-[#52564F]">
                  {step.description}
                </p>
              </div>
            </ProgressiveStep>
          ))}
        </div>
      </div>
    </section>
  );
}
