"use client";

import { LitWindowMark } from "@/components/brand/BrandDevices";
import { TenantSupportForm } from "@/components/forms/TenantSupportForm";
import { WhatsAppButton } from "@/components/sections/WhatsAppButton";
import type { AuthUser } from "@/lib/auth/session";
import type { TenantRequestRecord } from "@/lib/submissions/types";
import { AlertTriangle, Check, Clock, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ActiveTenancySummary {
  id: number;
  monthlyRent: number;
  securityDeposit: number;
  startDate: string;
  endDate: string;
  status: string;
  propertyLabel: string;
}

interface AuthenticatedTenantPortalProps {
  user: AuthUser;
  initialRequests: TenantRequestRecord[];
  activeTenancy?: ActiveTenancySummary | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  plumbing: "Plumbing / Water",
  electrical: "Electrical",
  appliance: "Appliance / Fixture",
  "carpentry-locks": "Carpentry / Lock",
  "seepage-painting": "Seepage / Wall",
  "society-common": "Society / Common Area",
  other: "Other",
};

export function AuthenticatedTenantPortal({
  user,
  initialRequests,
  activeTenancy,
}: AuthenticatedTenantPortalProps) {
  const router = useRouter();
  const [requests, setRequests] = useState<TenantRequestRecord[]>(initialRequests);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div data-testid="authenticated-tenant-portal" className="space-y-8">
      {/* Resident Session Header */}
      <div className="flex flex-col justify-between gap-4 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="type-eyebrow text-[#3D5266]">Signed In Resident</p>
          <p className="mt-1 text-xl font-semibold text-[#262924]">
            {user.fullName} · {user.propertyReference}
          </p>
          <p className="text-sm text-[#5C635A]">{user.email}</p>
        </div>
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#767D73] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD] disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{signingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>

      {/* Active Tenancy Details (when linked to an onboarded tenancy) */}
      {activeTenancy && (
        <div className="grid gap-4 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-5 sm:grid-cols-4 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Active tenancy
            </p>
            <p className="mt-1 text-sm font-semibold text-[#262924]">
              {activeTenancy.propertyLabel}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Monthly rent
            </p>
            <p className="type-figure mt-1 text-base font-semibold text-[#262924]">
              ₹{activeTenancy.monthlyRent.toLocaleString("en-IN")}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Security deposit
            </p>
            <p className="type-figure mt-1 text-base font-semibold text-[#262924]">
              ₹{activeTenancy.securityDeposit.toLocaleString("en-IN")}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C635A]">
              Agreement period
            </p>
            <p className="type-figure mt-1 text-sm font-semibold text-[#262924]">
              {activeTenancy.startDate} to {activeTenancy.endDate}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <TenantSupportForm
            defaultUser={{
              fullName: user.fullName,
              phone: user.phone,
              propertyReference: user.propertyReference,
            }}
            onRequestCreated={(newRecord) => {
              setRequests((prev) => [newRecord, ...prev]);
            }}
          />
        </div>

        <aside className="space-y-6 lg:col-span-5">
          {/* Logged Requests or Calm Empty State */}
          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 border-b border-[#DDD9D0] pb-4">
              <h2 className="text-xl font-semibold text-[#262924]">
                Your service requests
              </h2>
              <span className="type-figure inline-flex min-h-[24px] items-center rounded-full bg-[#EEF1F4] px-3 py-0.5 text-xs font-semibold text-[#3D5266]">
                {requests.length}
              </span>
            </div>

            {requests.length === 0 ? (
              <div className="py-8 text-center">
                <div className="flex justify-center">
                  <LitWindowMark size={24} tone="light" />
                </div>
                <p className="mt-4 text-lg font-semibold text-[#262924]">
                  No open requests
                </p>
                <p className="mt-1.5 text-sm leading-[1.6] text-[#5C635A]">
                  Everything at {user.propertyReference} is handled. If
                  something needs attention, send a request here.
                </p>
              </div>
            ) : (
              <ul
                data-testid="resident-requests-list"
                className="mt-4 divide-y divide-[#DDD9D0]"
              >
                {requests.map((item) => (
                  <li key={item.referenceId} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-figure text-xs font-semibold text-[#3D5266]">
                        {item.referenceId}
                      </span>
                      <span className="inline-flex min-h-[24px] items-center gap-1 rounded-full bg-[#ECF2EE] px-2.5 py-0.5 text-xs font-medium capitalize text-[#2F6248]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {item.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-base font-semibold text-[#262924]">
                      {CATEGORY_LABELS[item.issueCategory] || item.issueCategory}
                    </p>
                    <p className="mt-1 text-sm leading-[1.55] text-[#5C635A]">
                      {item.description}
                    </p>
                    <p className="mt-1.5 text-xs text-[#5C635A]">
                      Preferred visit: {item.preferredWindow}
                    </p>
                    {item.assignedTo && (
                      <p className="mt-1 text-xs font-medium text-[#3D5266]">
                        Assigned technician: {item.assignedTo}
                      </p>
                    )}
                    {item.staffNotes && (
                      <p className="mt-1 rounded-[6px] bg-[#EEF1F4] px-2.5 py-1.5 text-xs text-[#262924]">
                        Coordinator update: {item.staffNotes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-[#3D5266]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#262924]">
                Response standards
              </h2>
            </div>
            <p className="mt-2 text-sm leading-[1.6] text-[#5C635A]">
              Routine repairs are acknowledged within 2 working hours with the
              visiting technician’s name and window.
            </p>
          </div>

          <div className="rounded-[12px] border border-[#C9822B] bg-[#FAF2EA] p-6">
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className="h-5 w-5 text-[#7A4B0E]"
                aria-hidden="true"
              />
              <h2 className="text-lg font-semibold text-[#7A4B0E]">
                Urgent leaks or power faults
              </h2>
            </div>
            <p className="mt-2 text-sm leading-[1.6] text-[#1E211D]">
              Turn off the nearest valve or MCB safely, log your request, and
              message our WhatsApp desk right away.
            </p>
            <div className="mt-4">
              <WhatsAppButton
                variant="primary"
                label="Urgent WhatsApp Help"
                message={`Urgent Resident Request: ${user.fullName} (${user.propertyReference}) needs immediate help.`}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
