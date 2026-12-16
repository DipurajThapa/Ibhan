import { AuthenticatedTenantPortal } from "@/components/auth/AuthenticatedTenantPortal";
import { TenantSignInForm } from "@/components/auth/TenantSignInForm";
import { PageHero } from "@/components/sections/PageHero";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { sqliteSubmissionRepo } from "@/lib/submissions/sqliteSubmissionRepository";
import { pageMetadata } from "@/lib/seo/metadata";
import { Suspense } from "react";

export const metadata = pageMetadata({
  title: "Resident Portal and Repair Requests | Ibhan",
  description:
    "Sign in to the Ibhan Resident Portal to send and track repair requests for a managed home in Joka, Kolkata.",
  path: "/tenant-support",
  index: false,
});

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
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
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
