"use client";

import type { AuthUser } from "@/lib/auth/session";
import { Lock, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface AdminSignInFormProps {
  currentUser: AuthUser | null;
  allowedRoles?: Array<AuthUser["role"]>;
  eyebrow?: string;
  heading?: string;
  emailLabel?: string;
}

const ROLE_DESTINATIONS: Record<AuthUser["role"], { label: string; href: string }> = {
  admin: { label: "Staff Admin Console", href: "/admin" },
  agent: { label: "Coordinator Workspace", href: "/agent" },
  owner: { label: "Owner Portal", href: "/owner" },
  tenant: { label: "Resident Portal", href: "/tenant-support" },
};

export function AdminSignInForm({
  currentUser,
  allowedRoles = ["admin"],
  eyebrow = "Staff Operations",
  heading = "Ibhan Blog CMS & CRM",
  emailLabel = "Staff email",
}: AdminSignInFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json()) as {
        error?: string;
        user?: AuthUser;
      };
      if (!response.ok) {
        setError(payload.error || "Unable to sign in.");
        return;
      }
      if (payload.user && !allowedRoles.includes(payload.user.role)) {
        const dest = ROLE_DESTINATIONS[payload.user.role];
        setError(
          `This account belongs to the ${dest.label}. Please open ${dest.href} or sign in with an authorised account for ${heading}.`
        );
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-7 sm:p-10">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF1F4] text-[#3D5266]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="type-eyebrow text-[#5B7186]">{eyebrow}</p>
          <h1 className="text-2xl font-semibold text-[#262924]">{heading}</h1>
        </div>
      </div>

      {currentUser && !allowedRoles.includes(currentUser.role) && (
        <div className="mt-5 rounded-[8px] border border-[#D8D3C7] bg-[#F5F3EE] p-4 text-sm text-[#1E211D]">
          <p>
            You are currently signed in as {currentUser.role}{" "}
            <span className="font-semibold">{currentUser.email}</span>. You can
            open the{" "}
            <a
              href={ROLE_DESTINATIONS[currentUser.role].href}
              className="font-semibold text-[#3D5266] underline"
            >
              {ROLE_DESTINATIONS[currentUser.role].label}
            </a>{" "}
            or sign out below to switch accounts.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-3 inline-flex min-h-[38px] items-center gap-2 rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out current session</span>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="admin-email"
            className="block text-sm font-semibold text-[#262924]"
          >
            {emailLabel}
          </label>
          <input
            id="admin-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-sm font-semibold text-[#262924]"
          >
            Password
          </label>
          <input
            id="admin-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter staff password"
            className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#D8D3C7] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[8px] border border-[#B54B3C]/40 bg-[#FDF3F2] px-3.5 py-2.5 text-sm text-[#92352C]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#262924] px-6 text-sm font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#3D5266] disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in to CMS & CRM"}
        </button>
      </form>
    </div>
  );
}
