"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

export function UnsubscribeClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/newsletter/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      cache: "no-store",
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data.ok) {
          setStatusMessage(data.message);
        } else {
          setErrorMessage(data.message || "We could not match that link.");
        }
      })
      .catch(() => {
        if (active) {
          setErrorMessage("Could not process your request right now.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  async function handleEmailUnsubscribe(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not process your request.");
      }
      setStatusMessage(data.message);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not process your request."
      );
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8 text-base text-[#5C635A]">
        Updating your Owner Notes preference...
      </div>
    );
  }

  if (statusMessage) {
    return (
      <div
        data-testid="unsubscribe-success"
        className="rounded-[12px] border border-[#3D7A5A]/40 bg-[#FFFFFF] p-6 sm:p-8"
      >
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-[8px] bg-[#ECF2EE] text-[#2F6248]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-2xl font-semibold text-[#262924]">
          Preferences updated.
        </h2>
        <p className="measure-prose mt-2 text-base leading-[1.65] text-[#1E211D]">
          {statusMessage}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#262924] px-5 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34]"
          >
            Back to homepage
          </Link>
          <Link
            href="/blog"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#767D73] bg-[#FFFFFF] px-5 text-base font-medium text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD]"
          >
            Read owner guides
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleEmailUnsubscribe}
      className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8"
    >
      <h2 className="text-xl font-semibold text-[#262924]">
        Unsubscribe from Owner Notes
      </h2>
      <p className="mt-2 text-base leading-[1.6] text-[#5C635A]">
        Enter the email address you subscribed with and we will stop sending
        monthly notes immediately.
      </p>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="mt-5">
        <label
          htmlFor="unsubscribe-email"
          className="mb-2 block text-[13px] font-medium text-[#1E211D]"
        >
          Email address
        </label>
        <input
          id="unsubscribe-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          className="h-12 w-full rounded-[8px] border border-[#767D73] bg-[#FFFFFF] px-3.5 text-base text-[#1E211D]"
        />
      </div>

      <button
        type="submit"
        className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#262924] px-6 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34]"
      >
        Unsubscribe
      </button>
    </form>
  );
}
