import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";
import { AdminSignInForm } from "@/components/admin/AdminSignInForm";
import { getAuthenticatedUser } from "@/lib/auth/session";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Staff Blog CMS & CRM | Ibhan Property Management",
  description:
    "Authenticated Ibhan Property Management workspace for editorial publishing and Joka homeowner/resident CRM.",
  robots: { index: false, follow: false },
};

async function AdminGate() {
  const user = await getAuthenticatedUser();
  if (!user || user.role !== "admin") {
    return <AdminSignInForm currentUser={user} />;
  }

  return <AdminConsoleClient admin={user} />;
}

export default function AdminPage() {
  return (
    <section className="min-h-[75vh] bg-[#F5F3EE] py-12 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#52564F]">
              Verifying staff workspace session...
            </div>
          }
        >
          <AdminGate />
        </Suspense>
      </div>
    </section>
  );
}
