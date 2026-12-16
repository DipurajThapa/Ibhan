"use client";

import { AlertTriangle, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function TenantSignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both your resident email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(
          data.error || "Email or password did not match our resident records."
        );
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not sign you in right now."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[540px] rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8">
      <div className="flex items-start gap-3 border-b border-[#DDD9D0] pb-5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#EEF1F4] text-[#3D5266]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="type-eyebrow text-[#3D5266]">For current residents</p>
          <h2 className="mt-1 text-2xl font-semibold text-[#262924]">
            Resident Support Portal
          </h2>
          <p className="mt-1 text-base text-[#5C635A]">
            Sign in with the resident email and password shared at flat handover.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        {error && (
          <div
            role="alert"
            data-testid="login-error"
            className="flex items-start gap-2.5 rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="resident-email"
            className="mb-2 block text-[13px] font-medium text-[#1E211D]"
          >
            Resident email
          </label>
          <input
            id="resident-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="resident@example.com"
            className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
          />
        </div>

        <div>
          <label
            htmlFor="resident-password"
            className="mb-2 block text-[13px] font-medium text-[#1E211D]"
          >
            Password
          </label>
          <input
            id="resident-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[48px] w-full rounded-full bg-[#262924] px-6 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34] disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className="mt-6 border-t border-[#DDD9D0] pt-4 text-sm leading-[1.6] text-[#5C635A]">
        <p>
          Need your resident sign-in details reset? Message your named Ibhan
          coordinator on WhatsApp or write to dipuraj.thapa@gmail.com.
        </p>
        <p className="mt-2">
          Property owner looking for flat management in Joka?{" "}
          <Link
            href="/contact"
            className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
          >
            Contact us about your flat
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
