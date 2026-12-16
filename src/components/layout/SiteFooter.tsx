import { BrandLogo } from "@/components/brand/BrandLogo";
import { CookiePreferencesButton } from "@/components/layout/CookiePreferencesButton";
import { FOOTER_NAV, SITE_CONFIG, buildWhatsAppUrl } from "@/config/site";
import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";

export function SiteFooter() {
  const whatsappUrl = buildWhatsAppUrl(
    "Hello Ibhan Property Management, I would like to enquire about managing a residential property in Joka."
  );

  return (
    <footer className="bg-[#262924] text-[#F5F3EE]">
      <div className="mx-auto max-w-[1320px] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Real Local Address */}
          <div className="lg:col-span-5">
            <BrandLogo tone="dark" variant="footer" />
            <p className="mt-4 max-w-sm text-base leading-relaxed text-[#B8BDB3]">
              Vacant flat care, rental management and supervised repairs for
              homes in Joka, Kolkata.
            </p>
            <ul className="mt-5 space-y-1 text-sm text-[#B8BDB3]">
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="mt-1 h-4 w-4 shrink-0 text-[#8FA3B5]"
                  aria-hidden="true"
                />
                <span>{SITE_CONFIG.officeAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="h-4 w-4 shrink-0 text-[#8FA3B5]"
                  aria-hidden="true"
                />
                <a
                  href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, "")}`}
                  className="inline-flex min-h-[44px] items-center text-[#F5F3EE] underline decoration-[#8FA3B5]/60 underline-offset-4 transition-colors duration-150 hover:text-[#E09F3E]"
                >
                  {SITE_CONFIG.contactPhone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail
                  className="h-4 w-4 shrink-0 text-[#8FA3B5]"
                  aria-hidden="true"
                />
                <a
                  href={`mailto:${SITE_CONFIG.contactEmail}`}
                  className="inline-flex min-h-[44px] items-center text-[#F5F3EE] underline decoration-[#8FA3B5]/60 underline-offset-4 transition-colors duration-150 hover:text-[#E09F3E]"
                >
                  {SITE_CONFIG.contactEmail}
                </a>
              </li>
            </ul>
          </div>

          {/* Services Column */}
          <div className="lg:col-span-3">
            <h2 className="type-eyebrow text-[#B8BDB3]">Services and guides</h2>
            <ul className="mt-3 text-base">
              {FOOTER_NAV.services.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-[44px] items-center text-[#F5F3EE] transition-colors duration-150 hover:text-[#E09F3E]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Help Column */}
          <div className="lg:col-span-4">
            <h2 className="type-eyebrow text-[#B8BDB3]">Company and support</h2>
            <ul className="mt-3 text-base">
              {FOOTER_NAV.company.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-[44px] items-center text-[#F5F3EE] transition-colors duration-150 hover:text-[#E09F3E]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#7A8175] px-4 text-sm font-medium text-[#F5F3EE] transition-colors duration-150 hover:border-[#E09F3E] hover:text-[#E09F3E]"
              >
                Talk to us on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-[#444A41] pt-6 text-sm text-[#B8BDB3] md:flex-row md:items-center">
          <div className="space-y-1">
            <p>© 2026 {SITE_CONFIG.brandName}. Joka, Kolkata 700104.</p>
            <p className="text-xs text-[#B8BDB3]/80">{SITE_CONFIG.officeHours}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/privacy"
              className="text-sm text-[#B8BDB3] underline decoration-[#8FA3B5]/60 underline-offset-4 transition-colors duration-150 hover:text-[#F5F3EE]"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="text-sm text-[#B8BDB3] underline decoration-[#8FA3B5]/60 underline-offset-4 transition-colors duration-150 hover:text-[#F5F3EE]"
            >
              Terms
            </Link>
            {SITE_CONFIG.analyticsEnabled && <CookiePreferencesButton />}
          </div>
        </div>
      </div>
    </footer>
  );
}
