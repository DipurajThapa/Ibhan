import { PageHero } from "@/components/sections/PageHero";
import type { Metadata } from "next";
import { Suspense } from "react";
import { UnsubscribeClient } from "./UnsubscribeClient";

export const metadata: Metadata = {
  title: "Unsubscribe from Owner Notes | Ibhan",
  description: "Manage or unsubscribe from monthly Owner Notes by Ibhan Property Management.",
  alternates: { canonical: "/newsletter/unsubscribe" },
};

export default function NewsletterUnsubscribePage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Owner Notes" },
          { label: "Unsubscribe" },
        ]}
        eyebrow="Owner Notes"
        titlePlain="Manage your"
        titleItalic="email updates"
        intro="You can opt out of monthly Owner Notes in one click. Operational messages for active managed homes are unaffected."
      />

      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6">
          <Suspense
            fallback={
              <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
                Loading preferences...
              </div>
            }
          >
            <UnsubscribeClient />
          </Suspense>
        </div>
      </section>
    </>
  );
}
