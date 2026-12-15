import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/MotionPrimitives";
import type { ServiceMatrixSection } from "@/data/services";
import { Check, ClipboardList, FileKey2, PlusCircle } from "lucide-react";

interface ServiceTransparencyMatrixProps {
  matrix: ServiceMatrixSection;
  embedded?: boolean;
}

export function ServiceTransparencyMatrix({
  matrix,
  embedded = false,
}: ServiceTransparencyMatrixProps) {
  const gridContent = (
    <StaggerGroup className="grid gap-6 lg:grid-cols-2">
          {/* 1. What is included */}
          <StaggerItem>
            <div className="h-full rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#ECF2EE] text-[#2F6248]">
                  <Check className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-[#262924]">
                    What is included
                  </h3>
                  <p className="mt-1 text-sm text-[#5C635A]">
                    {matrix.included.summary}
                  </p>
                </div>
              </div>
              <ul className="mt-6 space-y-3 border-t border-[#DDD9D0] pt-5 text-base leading-[1.65] text-[#1E211D]">
                {matrix.included.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3D5266]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </StaggerItem>

          {/* 2. What costs extra */}
          <StaggerItem>
            <div className="h-full rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#FAF2EA] text-[#7A4B0E]">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-[#262924]">
                    What costs extra
                  </h3>
                  <p className="mt-1 text-sm text-[#5C635A]">
                    {matrix.costsExtra.summary}
                  </p>
                </div>
              </div>
              <ul className="mt-6 space-y-3 border-t border-[#DDD9D0] pt-5 text-base leading-[1.65] text-[#1E211D]">
                {matrix.costsExtra.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7A4B0E]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </StaggerItem>

          {/* 3. How the service works */}
          <StaggerItem>
            <div className="h-full rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#262924] text-[#F5F3EE]">
                  <ClipboardList className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-[#262924]">
                    How the service works
                  </h3>
                  <p className="mt-1 text-sm text-[#5C635A]">
                    {matrix.howItWorks.summary}
                  </p>
                </div>
              </div>
              <ol className="mt-6 space-y-4 border-t border-[#DDD9D0] pt-5">
                {matrix.howItWorks.steps.map((step, index) => (
                  <li key={step.title} className="flex items-start gap-3.5">
                    <span className="type-figure mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#EAE6DD] text-sm font-semibold text-[#262924]">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-base font-semibold text-[#262924]">
                        {step.title}
                      </p>
                      <p className="mt-1 text-base leading-[1.6] text-[#5C635A]">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </StaggerItem>

          {/* 4. What the property owner provides */}
          <StaggerItem>
            <div className="h-full rounded-[12px] border border-[#DDD9D0] bg-[#EAE6DD] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#FFFFFF] text-[#262924] border border-[#DDD9D0]">
                  <FileKey2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-[#262924]">
                    What the property owner provides
                  </h3>
                  <p className="mt-1 text-sm text-[#5C635A]">
                    {matrix.ownerProvides.summary}
                  </p>
                </div>
              </div>
              <ul className="mt-6 space-y-3 border-t border-[#DDD9D0] pt-5 text-base leading-[1.65] text-[#1E211D]">
                {matrix.ownerProvides.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#262924]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </StaggerItem>
        </StaggerGroup>
  );

  if (embedded) {
    return gridContent;
  }

  return (
    <section className="bg-[#F5F3EE] py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Reveal className="mb-10">
          <p className="type-eyebrow text-[#3D5266]">Service Clarity</p>
          <h2 className="type-section mt-3 text-[#262924]">
            What is included and what costs extra
          </h2>
        </Reveal>
        {gridContent}
      </div>
    </section>
  );
}
