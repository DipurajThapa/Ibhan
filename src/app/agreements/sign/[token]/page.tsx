import { PageHero } from "@/components/sections/PageHero";
import { pageMetadata } from "@/lib/seo/metadata";
import { SignAgreementClient } from "./SignAgreementClient";

export const metadata = pageMetadata({
  title: "Review and Sign Agreement | Ibhan Property Management",
  description:
    "Review your Ibhan Property Management service agreement and confirm digital acceptance securely.",
  path: "/agreements/sign",
  index: false,
});

export const instant = false;

export default async function SignAgreementPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Review Agreement" },
        ]}
        title="Review and accept your agreement"
        intro="Read the agreed scope, monthly fee, and repair approval rules carefully before typing your name to sign."
      />
      <section className="bg-[#F5F3EE] pb-16">
        <div className="mx-auto max-w-[920px] px-5 sm:px-8 lg:px-10">
          <SignAgreementClient token={token} />
        </div>
      </section>
    </>
  );
}
