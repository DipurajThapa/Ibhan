"use client";

import { focusOnMount } from "@/components/forms/focusOnMount";
import { trackFunnelEvent } from "@/lib/analytics/trackEvent";
import { postJson } from "@/lib/api/postJson";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export function NewsletterSignupSection({ sourcePage }: { sourcePage: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const data = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      const reply = await postJson<{ message: string }>(
        "/api/newsletter/subscribe",
        {
          email: String(data.get("email") ?? "").trim(),
          topicInterest: String(data.get("topicInterest") ?? "all").trim(),
          consent: data.has("consent"),
          website: data.get("website"),
          sourcePage,
        },
        "Could not subscribe right now."
      );
      trackFunnelEvent("newsletter_subscribe", sourcePage);
      setMessage(reply.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not subscribe right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="owner-notes"
      className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8"
    >
      {message ? (
        <div data-testid="newsletter-success">
          <h2
            ref={focusOnMount}
            tabIndex={-1}
            className="text-2xl font-semibold text-[#262924] outline-none"
          >
            Subscribed to Owner Notes.
          </h2>
          <p className="mt-2 text-base leading-[1.65] text-[#1E211D]">{message}</p>
          <Link
            href="/newsletter/unsubscribe"
            className="mt-3 inline-flex min-h-[44px] items-center text-base font-medium text-[#3D5266] underline underline-offset-4"
          >
            Manage or unsubscribe
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-semibold text-[#262924]">Get Owner Notes by email</h2>
            <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">
              One short email a month on monsoon checks, society rules and renting
              out. Read our{" "}
              <Link
                href="/privacy"
                className="font-medium text-[#3D5266] underline underline-offset-4"
              >
                privacy notice
              </Link>
              .
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
            {/* Hidden from people; a filled value marks the sender as a bot. */}
            <div className="hidden" aria-hidden="true">
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label htmlFor="newsletter-email" className="field-label">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="field"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="newsletter-topic" className="field-label">
                  Topic focus
                </label>
                <select
                  id="newsletter-topic"
                  name="topicInterest"
                  defaultValue="all"
                  className="field"
                >
                  <option value="all">All Owner Notes</option>
                  <option value="vacant-care">Vacant &amp; NRI care</option>
                  <option value="rental-management">Renting &amp; society rules</option>
                  <option value="maintenance">Monsoon &amp; repairs</option>
                </select>
              </div>
            </div>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[#1E211D] sm:text-base">
              <input
                id="newsletter-consent"
                name="consent"
                type="checkbox"
                required
                className="h-5 w-5 shrink-0 accent-[#3D5266]"
              />
              <span>
                Send me monthly Owner Notes from Ibhan. I can unsubscribe at any
                time.
              </span>
            </label>
            {error && (
              <p
                role="alert"
                tabIndex={-1}
                ref={focusOnMount}
                className="rounded-[8px] border border-[#B5453A] bg-[#F8ECEB] px-4 py-3 text-base text-[#92352C]"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-dark w-full sm:w-auto"
            >
              {submitting ? "Subscribing..." : "Subscribe to Owner Notes"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
