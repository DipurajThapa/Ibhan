import { PageHero } from "@/components/sections/PageHero";
import { pageMetadata } from "@/lib/seo/metadata";
import { PaymentCheckoutClient } from "./PaymentCheckoutClient";

export const metadata = pageMetadata({
  title: "UPI Payment and Receipt | Ibhan Property Management",
  description:
    "Pay your Ibhan Property Management fee via UPI, submit your transaction reference for bank verification, and view your official receipt.",
  path: "/payments",
  index: false,
});

export const instant = false;

export default async function PaymentPage({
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
          { label: "UPI Payment" },
        ]}
        title="Complete your UPI payment"
        intro="Confirm the payee before paying and share your transaction reference below. Our team checks the bank statement before issuing your receipt and starting onboarding."
      />
      <section className="bg-[#F5F3EE] pb-16">
        <div className="mx-auto max-w-[820px] px-5 sm:px-8 lg:px-10">
          <PaymentCheckoutClient token={token} />
        </div>
      </section>
    </>
  );
}
