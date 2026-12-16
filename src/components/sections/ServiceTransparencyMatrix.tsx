import type { ServiceMatrixSection } from "@/data/services";
import { Check, ClipboardList, FileKey2, PlusCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Included, how it works, extra costs, what we need: one under the other, in reading order. */
export function ServiceTransparencyMatrix({ matrix }: { matrix: ServiceMatrixSection }) {
  return (
    <div className="max-w-[920px] divide-y divide-[#DDD9D0] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] px-6 sm:px-10">
      <ScopePart icon={Check} title="What is included" summary={matrix.included.summary}>
        <ScopeItems items={matrix.included.items} />
      </ScopePart>

      <ScopePart icon={ClipboardList} title="How it works" summary={matrix.howItWorks.summary}>
        <ol className="space-y-4">
          {matrix.howItWorks.steps.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3.5">
              <span className="type-figure inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#EAE6DD] text-sm font-semibold text-[#262924]">
                {index + 1}
              </span>
              <div>
                <p className="font-semibold text-[#262924]">{step.title}</p>
                <p className="mt-0.5 text-[#5C635A]">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </ScopePart>

      <ScopePart icon={PlusCircle} title="What costs extra" summary={matrix.costsExtra.summary}>
        <ScopeItems items={matrix.costsExtra.items} />
      </ScopePart>

      <ScopePart icon={FileKey2} title="What we need from you" summary={matrix.ownerProvides.summary}>
        <ScopeItems items={matrix.ownerProvides.items} />
      </ScopePart>
    </div>
  );
}

function ScopePart({
  icon: Icon,
  title,
  summary,
  children,
}: {
  icon: LucideIcon;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div className="py-8 sm:py-10">
      <h3 className="flex items-center gap-3 text-xl font-semibold text-[#262924]">
        <Icon className="h-5 w-5 shrink-0 text-[#3D5266]" aria-hidden="true" />
        {title}
      </h3>
      <p className="mt-1.5 text-base text-[#5C635A]">{summary}</p>
      <div className="mt-5 text-base leading-[1.65] text-[#1E211D]">{children}</div>
    </div>
  );
}

function ScopeItems({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3D5266]"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
