import { RooflineMark } from "@/components/brand/BrandDevices";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | Ibhan Property Management",
  description: "This page is not on the Ibhan Property Management website.",
};

export default function NotFound() {
  return (
    <section className="bg-[#F5F3EE] py-20 sm:py-28">
      <div className="mx-auto flex max-w-[1320px] flex-col items-center px-5 text-center sm:px-8 lg:px-10">
        <RooflineMark tone="light" width={56} />
        <p className="type-figure mt-6 text-5xl font-semibold text-[#262924] sm:text-6xl">
          404
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[#262924] sm:text-3xl">
          This page has moved out.
        </h1>
        <p className="mt-2 text-base text-[#5C635A]">
          The address may have changed or been typed wrongly. These pages may help.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#D4943A] px-6 py-2.5 text-base font-semibold text-[#1E211D] transition-colors duration-150 hover:bg-[#C0822D]"
          >
            Go to the homepage
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#767D73] bg-[#FFFFFF] px-6 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            Talk to us
          </Link>
          <Link
            href="/blog"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#767D73] bg-[#FFFFFF] px-6 py-2.5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            Read owner guides
          </Link>
        </div>
      </div>
    </section>
  );
}
