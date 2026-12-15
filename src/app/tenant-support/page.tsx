import { AuthenticatedTenantPortal } from "@/components/auth/AuthenticatedTenantPortal";
import { TenantSignInForm } from "@/components/auth/TenantSignInForm";
import { PageHero } from "@/components/sections/PageHero";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { sqliteSubmissionRepo } from "@/lib/submissions/sqliteSubmissionRepository";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Resident Portal & Service Requests | Ibhan",
  description:
    "Sign in to the Ibhan Resident Portal to submit and track repair requests for managed homes in Joka, Kolkata.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/tenant-support" },
};

async function TenantPortalGate() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return <TenantSignInForm />;
  }

  const initialRequests = sqliteSubmissionRepo.listTenantRequestsByUser(user.id);
  return (
    <AuthenticatedTenantPortal user={user} initialRequests={initialRequests} />
  );
}

export default function TenantSupportPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Resident Portal" },
        ]}
        eyebrow="Resident Support"
        titlePlain="Something need attention?"
        titleItalic="Sign in to log it."
        intro="For current residents living in Ibhan-managed homes in Joka. Sign in to submit repair requests and view live updates."
      />

      <section className="bg-[#F5F3EE] py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Suspense
            fallback={
              <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
                Checking resident session...
              </div>
            }
          >
            <TenantPortalGate />
          </Suspense>
        </div>
      </section>
    </>
  );
}
