import { QuickOnboardingBar } from "@/components/forms/QuickOnboardingBar";
import { AudiencePathways } from "@/components/sections/AudiencePathways";
import { ConsultationBand } from "@/components/sections/ConsultationBand";
import { EditorialHero } from "@/components/sections/EditorialHero";
import { EditorialStatement } from "@/components/sections/EditorialStatement";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { JokaCommunitiesShowcase } from "@/components/sections/JokaCommunitiesShowcase";
import { NewsletterSignupSection } from "@/components/sections/NewsletterSignupSection";
import { OwnerGuidesPreview } from "@/components/sections/OwnerGuidesPreview";
import { ProcessTimeline } from "@/components/sections/ProcessTimeline";
import { HOME_FAQS } from "@/data/services";
import { blogRepository } from "@/lib/repositories/blogRepository";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Property Management in Joka, Kolkata | Ibhan",
  description:
    "Residential property management for vacant investment flats, rental handovers, and supervised repairs across Godrej Se7en, DTC Southern Heights, PS The 102, and Joka.",
  alternates: { canonical: "/" },
};

async function LiveBlogPreview() {
  await connection();
  const posts = blogRepository.listPublishedPosts({ limit: 4 });
  return <OwnerGuidesPreview posts={posts} />;
}

export default function HomePage() {
  return (
    <>
      {/* 1. Sunlit Architectural Editorial Hero on Warm Linen (#F5F3EE) */}
      <EditorialHero />

      {/* 2. Elevated Quick Brief & Callback Dock (#quick-brief) */}
      <section
        id="quick-brief"
        className="border-t border-[#D8D3C7] bg-[#F5F3EE] py-10 sm:py-12"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <QuickOnboardingBar />
        </div>
      </section>

      {/* 3. Priority Joka Communities Asymmetric Bento Gallery on Pure White */}
      <JokaCommunitiesShowcase />

      {/* 4. Built For Joka Owners Interactive Pathway Split on Warm Linen */}
      <AudiencePathways />

      {/* 5. Owner Proof Switcher on Deep Plaster (#262924) */}
      <EditorialStatement />

      {/* 6. Visual 4-Step Process Strip on Pure White */}
      <ProcessTimeline />

      {/* 7. Live Ibhan Blog Magazine Preview on Warm Linen */}
      <Suspense
        fallback={
          <section className="border-t border-[#D8D3C7] bg-[#F5F3EE] py-16">
            <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
              <p className="text-base text-[#52564F]">
                Loading Joka homeowner guides...
              </p>
            </div>
          </section>
        }
      >
        <LiveBlogPreview />
      </Suspense>

      {/* 8. Owner Notes Newsletter on Pure White */}
      <NewsletterSignupSection sourcePage="home" surface="white" />

      {/* 9. Concise Joka FAQs on Warm Linen */}
      <FaqAccordion faqs={HOME_FAQS} surface="linen" />

      {/* 10. Deep Slate Closing CTA (#3D5266) */}
      <ConsultationBand />
    </>
  );
}
