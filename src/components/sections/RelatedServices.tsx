import { Reveal } from "@/components/motion/MotionPrimitives";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface RelatedLink {
  title: string;
  description: string;
  href: string;
}

export function RelatedServices({
  heading = "Related pages and support",
  items,
}: {
  heading?: string;
  items: RelatedLink[];
}) {
  return (
    <section className="border-t border-[#DDD9D0] bg-[#F5F3EE] py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Reveal>
          <p className="type-eyebrow text-[#3D5266]">Continue Exploring</p>
          <h2 className="type-section mt-3 text-[#262924]">{heading}</h2>
        </Reveal>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex flex-col justify-between rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 transition-shadow duration-150 hover:shadow-[0_1px_2px_rgba(38,41,36,0.05)]"
            >
              <div>
                <h3 className="text-xl font-semibold text-[#262924]">
                  {item.title}
                </h3>
                <p className="mt-2 text-base leading-[1.6] text-[#5C635A]">
                  {item.description}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-base font-medium text-[#3D5266] underline decoration-[#3D5266]/50 underline-offset-4 group-hover:decoration-[#3D5266]">
                <span>Learn more</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
