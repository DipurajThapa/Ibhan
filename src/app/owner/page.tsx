import { AdminSignInForm } from "@/components/admin/AdminSignInForm";
import { OwnerPortalClient } from "@/components/owner/OwnerPortalClient";
import { getAuthenticatedUser } from "@/lib/auth/session";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Owner Portal | Ibhan Property Management",
  description:
    "View your Joka properties, visit checklists, repair quote approvals, signed agreements, and monthly owner statements.",
  robots: { index: false, follow: false },
};

async function OwnerGate() {
  const user = await getAuthenticatedUser();
  if (!user || (user.role !== "owner" && user.role !== "admin")) {
    return (
      <AdminSignInForm
        currentUser={user}
        allowedRoles={["owner", "admin"]}
        eyebrow="Property Owners"
        heading="Owner Portal"
        emailLabel="Owner email"
      />
    );
  }
  return <OwnerPortalClient user={user} />;
}

export default function OwnerPortalPage() {
  return (
    <section className="min-h-[75vh] bg-[#F5F3EE] py-12 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
              Loading your Owner Portal...
            </div>
          }
        >
          <OwnerGate />
        </Suspense>
      </div>
    </section>
  );
}
