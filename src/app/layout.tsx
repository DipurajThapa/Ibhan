import { CookieConsentBanner } from "@/components/layout/CookieConsentBanner";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { MotionProvider } from "@/components/motion/MotionPrimitives";
import { SITE_CONFIG } from "@/config/site";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: "Property Management in Joka, Kolkata | Ibhan",
  description:
    "Residential property management, rental administration, and supervised maintenance in Joka, Kolkata. Clear scope, pre-approved repair quotes, and photo-documented visits.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon_32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: SITE_CONFIG.brandName,
    images: [
      {
        url: "/og/og_default_1200x630.png",
        width: 1200,
        height: 630,
        alt: "Ibhan Property Management — Joka, Kolkata",
      },
    ],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const localBusinessJsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: SITE_CONFIG.brandName,
    url: SITE_CONFIG.siteUrl,
    telephone: SITE_CONFIG.contactPhone,
    email: SITE_CONFIG.contactEmail,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Godrej Se7en, Joka",
      addressLocality: "Kolkata",
      addressRegion: "WB",
      postalCode: "700104",
      addressCountry: "IN",
    },
    areaServed: SITE_CONFIG.serviceCorridors,
  };

  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col bg-[#F5F3EE] text-[#1E211D]">
        <MotionProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[8px] focus:bg-[#D4943A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#1E211D]"
          >
            Skip to main content
          </a>
          <Suspense fallback={<div className="h-[88px] border-b border-[#D8D3C7]/45 bg-[#F5F3EE]" />}>
            <SiteHeader />
          </Suspense>
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <CookieConsentBanner />
        </MotionProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessJsonLd),
          }}
        />
      </body>
    </html>
  );
}
