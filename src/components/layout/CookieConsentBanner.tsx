"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "ibhan_cookie_consent_v1";
const VISITOR_KEY = "ibhan_visitor_id_v1";
const POLICY_VERSION = "2026-04";
const CONSENT_CHANGE_EVENT = "ibhan:cookie-consent-changed";

interface StoredConsent {
  analyticsAccepted: boolean;
  policyVersion: string;
  updatedAt: string;
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const generated =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `vis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(VISITOR_KEY, generated);
    return generated;
  } catch {
    return `vis-${Date.now()}`;
  }
}

function subscribeConsentStore(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
  };
}

function getClientNeedsPrompt(): boolean {
  try {
    return !window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return true;
  }
}

function getServerNeedsPrompt(): boolean {
  return false;
}

export function CookieConsentBanner() {
  const needsPrompt = useSyncExternalStore(
    subscribeConsentStore,
    getClientNeedsPrompt,
    getServerNeedsPrompt
  );
  const [forceOpen, setForceOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleOpenPreferences = () => setForceOpen(true);
    window.addEventListener("ibhan:open-cookie-preferences", handleOpenPreferences);
    return () => {
      window.removeEventListener(
        "ibhan:open-cookie-preferences",
        handleOpenPreferences
      );
    };
  }, []);

  async function saveChoice(analyticsAccepted: boolean) {
    setSaving(true);
    const payload: StoredConsent = {
      analyticsAccepted,
      policyVersion: POLICY_VERSION,
      updatedAt: new Date().toISOString(),
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      document.cookie = `ibhan_consent=${analyticsAccepted ? "analytics" : "essential"}; Path=/; Max-Age=15552000; SameSite=Lax`;
      window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    } catch {
      // Ignore storage failures in restricted contexts
    }

    try {
      const visitorId = getOrCreateVisitorId();
      await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitorId,
          analyticsAccepted,
          policyVersion: POLICY_VERSION,
        }),
      });
    } catch {
      // Non-blocking audit persistence
    } finally {
      setSaving(false);
      setForceOpen(false);
    }
  }

  if (!needsPrompt && !forceOpen) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Cookie preferences"
      data-testid="cookie-consent-banner"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DDD9D0] bg-[#FFFFFF]/95 shadow-[0_-4px_16px_rgba(38,41,36,0.06)] backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-5 py-3 sm:px-8 lg:px-10 md:flex-row md:items-center md:justify-between">
        <p className="text-sm leading-[1.5] text-[#5C635A]">
          <strong className="font-semibold text-[#262924]">Cookies:</strong> We
          use essential cookies to run this site and, with your consent,
          analytics to improve it.{" "}
          <Link
            href="/privacy"
            className="font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]"
          >
            Privacy notice
          </Link>
          .
        </p>
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveChoice(true)}
            className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full bg-[#262924] px-4 text-sm font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#373B34] disabled:opacity-60 sm:min-h-[44px]"
          >
            Accept analytics
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveChoice(false)}
            className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-full border-[1.5px] border-[#262924] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#262924] transition-colors duration-150 hover:bg-[#EAE6DD] disabled:opacity-60 sm:min-h-[44px]"
          >
            Essential only
          </button>
        </div>
      </div>
    </aside>
  );
}
