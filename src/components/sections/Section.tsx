import type { ReactNode } from "react";

/** The frame every page section uses, so spacing and headings match across the site. */
export function Section({
  id,
  tone = "linen",
  title,
  text,
  children,
}: {
  id?: string;
  tone?: "linen" | "white";
  title: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`border-t border-[#DDD9D0] py-14 sm:py-20 ${
        tone === "white" ? "bg-[#FFFFFF]" : "bg-[#F5F3EE]"
      }`}
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <h2 className="type-section text-[#262924]">{title}</h2>
        {text && (
          <p className="measure-prose mt-3 text-base leading-[1.65] text-[#5C635A]">{text}</p>
        )}
        {children && <div className="mt-8 sm:mt-10">{children}</div>}
      </div>
    </section>
  );
}
