import { AttributionTracker } from "@/components/analytics/AttributionTracker";
import { IbhanChatWidget } from "@/components/chat/IbhanChatWidget";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_CONFIG } from "@/config/site";
import { businessSchema } from "@/lib/seo/structuredData";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon_32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className="h-full">
      <body className="flex min-h-full flex-col bg-[#F5F3EE] text-[#1E211D]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[8px] focus:bg-[#D4943A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#1E211D]"
        >
          Skip to main content
        </a>
        <Suspense fallback={null}>
          <AttributionTracker />
        </Suspense>
        <Suspense fallback={<div className="h-[88px] border-b border-[#DDD9D0]/45 bg-[#F5F3EE]" />}>
          <SiteHeader />
        </Suspense>
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Suspense fallback={null}>
          <IbhanChatWidget />
        </Suspense>
        <JsonLd data={businessSchema()} />
      </body>
    </html>
  );
}
