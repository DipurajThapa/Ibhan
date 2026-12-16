"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import type { AdminResidentAccount } from "@/lib/repositories/crmRepository";
import { useState, type FormEvent } from "react";

interface ResidentAccountRowProps {
  resident: AdminResidentAccount;
  onChanged: () => Promise<void>;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

const BUTTON_CLASS =
  "min-h-[36px] rounded-full border border-[#D8D3C7] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#262924] hover:bg-[#EAE6DD] disabled:opacity-60";

export function ResidentAccountRow({
  resident,
  onChanged,
  onNotice,
  onError,
}: ResidentAccountRowProps) {
  const [resetOpen, setResetOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function update(
    change: { password?: string; active?: boolean },
    success: string
  ) {
    setSaving(true);
    onError(null);
    onNotice(null);
    try {
      const res = await fetchOrExplain(`/api/admin/crm/residents/${resident.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Unable to update resident.");
      }
      setResetOpen(false);
      setPassword("");
      await onChanged();
      onNotice(success);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Unable to update resident.");
    } finally {
      setSaving(false);
    }
  }

  function handleReset(e: FormEvent) {
    e.preventDefault();
    void update(
      { password },
      `New password saved for ${resident.fullName}. Please share it with them.`
    );
  }

  function handleToggleActive() {
    if (
      resident.active &&
      !window.confirm(
        `Switch off ${resident.fullName}'s login? They will be signed out.`
      )
    ) {
      return;
    }
    void update(
      { active: !resident.active },
      `${resident.fullName}'s login is now ${resident.active ? "off" : "on"}.`
    );
  }

  return (
    <li data-testid={`resident-${resident.email}`} className="py-2.5">
      <p className="font-semibold text-[#262924]">
        {resident.fullName}
        {!resident.active && (
          <span className="ml-2 text-xs font-medium text-[#92352C]">
            Switched off
          </span>
        )}
      </p>
      <p className="text-xs text-[#52564F]">{resident.propertyReference}</p>
      <p className="text-xs text-[#5B7186]">{resident.email}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          aria-expanded={resetOpen}
          onClick={() => setResetOpen((open) => !open)}
          className={BUTTON_CLASS}
        >
          Reset password
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleToggleActive}
          className={BUTTON_CLASS}
        >
          {resident.active ? "Switch off login" : "Switch on login"}
        </button>
      </div>
      {resetOpen && (
        <form onSubmit={handleReset} className="mt-2 flex gap-2">
          <input
            type="text"
            required
            minLength={8}
            autoComplete="off"
            aria-label={`New password for ${resident.fullName}`}
            placeholder="New password (8+ chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-[36px] min-w-0 flex-1 rounded-[8px] border border-[#D8D3C7] px-3 text-sm"
          />
          <button type="submit" disabled={saving} className={BUTTON_CLASS}>
            Save
          </button>
        </form>
      )}
    </li>
  );
}
