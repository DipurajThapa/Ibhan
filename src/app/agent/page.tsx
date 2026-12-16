import { AdminSignInForm } from "@/components/admin/AdminSignInForm";
import { AgentWorkspaceClient } from "@/components/agent/AgentWorkspaceClient";
import { getAuthenticatedUser } from "@/lib/auth/session";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Coordinator Workspace | Ibhan Property Management",
  description:
    "Authenticated Joka coordinator workspace for assigned leads, appointments, and structured consultation outcomes.",
  robots: { index: false, follow: false },
};

async function AgentGate() {
  const user = await getAuthenticatedUser();
  if (!user || (user.role !== "agent" && user.role !== "admin")) {
    return (
      <AdminSignInForm
        currentUser={user}
        allowedRoles={["agent", "admin"]}
        eyebrow="Field Operations"
        heading="Coordinator Workspace"
        emailLabel="Coordinator email"
      />
    );
  }
  return <AgentWorkspaceClient user={user} />;
}

export default function AgentPage() {
  return (
    <section className="min-h-[75vh] bg-[#F5F3EE] py-12 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
              Checking coordinator session...
            </div>
          }
        >
          <AgentGate />
        </Suspense>
      </div>
    </section>
  );
}
