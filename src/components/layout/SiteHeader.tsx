"use client";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { PRIMARY_NAV } from "@/config/site";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 ease-out ${
        scrolled || mobileOpen
          ? "border-b border-[#D8D3C7]/90 bg-[#F5F3EE]/95 backdrop-blur-md shadow-[0_1px_2px_rgba(38,41,36,0.05)]"
          : "border-b border-[#D8D3C7]/45 bg-[#F5F3EE]/95"
      }`}
    >
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-5 lg:px-10 lg:py-6">
        <BrandLogo tone="light" variant="header" />

        {/* Centered editorial navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center lg:flex lg:gap-7 xl:gap-9"
        >
          {PRIMARY_NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href === "/blog" && pathname.startsWith("/blog/"));

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap px-2 text-[15px] font-medium transition-colors duration-150 ${
                  active
                    ? "text-[#262924]"
                    : "text-[#52564F] hover:text-[#262924]"
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-1.5 h-[2px] bg-[#5B7186]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/contact"
            className="hidden min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-[#262924] px-6 py-2.5 text-[14px] font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3D5266] lg:inline-flex"
          >
            <span>Talk to us</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() =>
              setOpenForPath((prev) => (prev === pathname ? null : pathname))
            }
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation-drawer"
          className="border-t border-[#D8D3C7] bg-[#F5F3EE] px-5 pb-6 pt-3 text-[#1E211D] lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col">
            <Link
              href="/"
              onClick={() => setOpenForPath(null)}
              className="flex min-h-[48px] items-center justify-between border-b border-[#D8D3C7] px-1 text-base font-medium text-[#262924]"
            >
              <span>Home</span>
              {pathname === "/" && (
                <span className="h-2 w-2 rounded-full bg-[#5B7186]" />
              )}
            </Link>
            {PRIMARY_NAV.map((item) => {
              const active =
                pathname === item.href ||
                (item.href === "/blog" && pathname.startsWith("/blog/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenForPath(null)}
                  className="flex min-h-[48px] items-center justify-between border-b border-[#D8D3C7] px-1 text-base font-medium text-[#262924]"
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[#5B7186]" />
                  )}
                </Link>
              );
            })}
            <Link
              href="/tenant-support"
              onClick={() => setOpenForPath(null)}
              className="flex min-h-[48px] items-center justify-between border-b border-[#D8D3C7] px-1 text-base font-medium text-[#262924]"
            >
              <span>Resident Portal</span>
            </Link>
            <Link
              href="/contact"
              onClick={() => setOpenForPath(null)}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#262924] px-6 text-base font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3D5266]"
            >
              <span>Talk to us</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
