import type { ServiceMatrixSection } from "@/data/services";
import { ArrowRight, Check, ClipboardList, FileKey2, PlusCircle } from "lucide-react";
import Link from "next/link";

interface ServiceTransparencyMatrixProps {
  matrix: ServiceMatrixSection;
  cta?: { label: string; href: string };
}

/**
 * Full-width, 3-stage sequential layout:
 * 1. Scope clarity: What is included vs. What costs extra (2-column balanced pair)
 * 2. Sequential process: How it works (4-step horizontal progression)
 * 3. Getting started: What we need from you + contextual CTA
 */
export function ServiceTransparencyMatrix({
  matrix,
  cta,
}: ServiceTransparencyMatrixProps) {
  return (
    <div className="space-y-6">
      {/* Stage 1: Included vs. Costs Extra side-by-side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#ECF2EE] text-[#2F6248]">
              <Check className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xl font-semibold text-[#262924]">What is included</h3>
              <p className="mt-1 text-sm text-[#5C635A]">{matrix.included.summary}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3 border-t border-[#EAE6DD] pt-5 text-base leading-[1.6] text-[#1E211D]">
            {matrix.included.items.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check
                  className="mt-1 h-4 w-4 shrink-0 text-[#2F6248]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FAF2EA] text-[#7A4B0E]">
              <PlusCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xl font-semibold text-[#262924]">What costs extra</h3>
              <p className="mt-1 text-sm text-[#5C635A]">{matrix.costsExtra.summary}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3 border-t border-[#EAE6DD] pt-5 text-base leading-[1.6] text-[#1E211D]">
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
      </div>

      {/* Stage 2: How it works — sequential 4-step flow */}
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF0F2] text-[#3D5266]">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-xl font-semibold text-[#262924]">How it works</h3>
            <p className="mt-1 text-sm text-[#5C635A]">{matrix.howItWorks.summary}</p>
          </div>
        </div>

        <ol className="mt-6 grid gap-6 border-t border-[#EAE6DD] pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {matrix.howItWorks.steps.map((step, index) => (
            <li key={step.title} className="flex flex-col">
              <span className="type-figure inline-flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#EAE6DD] text-sm font-semibold text-[#262924]">
                {index + 1}
              </span>
              <p className="mt-3 text-base font-semibold text-[#262924]">{step.title}</p>
              <p className="mt-1.5 text-sm leading-[1.6] text-[#5C635A]">{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Stage 3: What we need from you + optional CTA */}
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-4">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF0F2] text-[#3D5266]">
                <FileKey2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xl font-semibold text-[#262924]">
                  What we need from you
                </h3>
                <p className="mt-1 text-sm text-[#5C635A]">
                  {matrix.ownerProvides.summary}
                </p>
              </div>
            </div>

            {cta && (
              <div className="mt-5">
                <Link href={cta.href} className="btn btn-dark">
                  <span>{cta.label}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>

          <ul className="grid gap-x-8 gap-y-3 border-t border-[#EAE6DD] pt-5 text-base leading-[1.6] text-[#1E211D] sm:grid-cols-2 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {matrix.ownerProvides.items.map((item) => (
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
      </div>
    </div>
  );
}
