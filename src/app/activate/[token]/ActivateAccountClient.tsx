"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export function ActivateAccountClient({
  token,
  email,
  fullName,
  role,
  error: initialError,
}: {
  token: string;
  email?: string;
  fullName?: string;
  role?: string;
  error?: string;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError || null);
  const [done, setDone] = useState<{ redirectTo: string } | null>(null);

  if (initialError) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#DDD9D0] bg-white p-6 text-sm">
        <h1 className="text-lg font-semibold text-[#1E211D]">Portal Activation</h1>
        <p className="mt-2 text-[#92352C]">{initialError}</p>
        <Link href="/contact" className="mt-4 inline-block font-semibold text-[#3D5266] underline">
          Contact Joka desk
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = (await res.json()) as { ok?: boolean; redirectTo?: string; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not activate account.");
        return;
      }
      setDone({ redirectTo: json.redirectTo || "/owner" });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#DDD9D0] bg-white p-6 text-sm">
        <h1 className="text-lg font-semibold text-[#2F6248]">Portal Account Activated</h1>
        <p className="mt-2 text-[#1E211D]">
          Your password is set for <strong>{email}</strong>. You can now sign in to your{" "}
          {role === "owner" ? "Owner Portal" : "Resident Support Portal"}.
        </p>
        <Link
          href={done.redirectTo}
          className="mt-4 inline-flex rounded-full bg-[#262924] px-5 py-2.5 text-xs font-semibold text-[#F5F3EE] hover:bg-[#3D5266]"
        >
          Go to {role === "owner" ? "Owner Portal" : "Resident Portal"}
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="mx-auto max-w-md space-y-4 rounded-xl border border-[#DDD9D0] bg-white p-6 text-sm"
    >
      <div>
        <h1 className="text-lg font-semibold text-[#1E211D]">Activate your Ibhan Portal</h1>
        <p className="mt-1 text-xs text-[#5C635A]">
          Welcome {fullName}. Set a password for <strong>{email}</strong>.
        </p>
      </div>
      {error && <p className="rounded-lg bg-[#F8ECEB] px-3 py-2 text-xs text-[#92352C]">{error}</p>}
      <div>
        <label htmlFor="act-pass" className="block text-xs font-medium text-[#1E211D]">
          New password (min 8 characters)
        </label>
        <input
          id="act-pass"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[#DDD9D0] px-3 py-2"
          required
        />
      </div>
      <div>
        <label htmlFor="act-confirm" className="block text-xs font-medium text-[#1E211D]">
          Confirm password
        </label>
        <input
          id="act-confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[#DDD9D0] px-3 py-2"
          required
        />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-[#D4943A] py-2.5 text-xs font-semibold text-[#1E211D] hover:bg-[#C0822D] disabled:opacity-50"
      >
        {busy ? "Activating…" : "Set password & activate"}
      </button>
    </form>
  );
}
