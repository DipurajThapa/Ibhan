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
      className={`border-t border-[#DDD9D0] py-12 sm:py-16 ${
        tone === "white" ? "bg-[#FFFFFF]" : "bg-[#F5F3EE]"
      }`}
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <h2 className="type-section text-[#262924]">{title}</h2>
        {text && (
          <p className="mt-2.5 max-w-4xl text-base leading-[1.65] text-[#5C635A]">{text}</p>
        )}
        {children && <div className="mt-7 sm:mt-8">{children}</div>}
      </div>
    </section>
  );
}
