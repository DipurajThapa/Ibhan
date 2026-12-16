import { PageHero } from "@/components/sections/PageHero";
import { pageMetadata } from "@/lib/seo/metadata";
import { Suspense } from "react";
import { UnsubscribeClient } from "./UnsubscribeClient";

export const metadata = pageMetadata({
  title: "Unsubscribe from Owner Notes | Ibhan",
  description:
    "Stop monthly Owner Notes emails from Ibhan Property Management, or check your choice.",
  path: "/newsletter/unsubscribe",
  index: false,
});

export default function NewsletterUnsubscribePage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Owner Notes" },
          { label: "Unsubscribe" },
        ]}
        title="Manage your email updates"
        intro="You can opt out of monthly Owner Notes in one click. Operational messages for active managed homes are unaffected."
      />

      <section className="bg-[#F5F3EE] pb-14 sm:pb-20">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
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
