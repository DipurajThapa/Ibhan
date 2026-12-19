"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface Profile {
  id: number;
  code: string;
  society: string;
  unitNumber: string;
  floor: string;
  configuration: string;
  carpetAreaSqft: number;
  furnishing: string;
  parking: string;
  petsAllowed: string;
  preferredTenant: string;
  expectedRentInr: number;
  expectedDepositInr: number;
  availableFrom: string;
  rentalScope: boolean;
  profileCompletedAt: string;
}

interface Change {
  id: number;
  field: string;
  oldValue: string;
  newValue: string;
  changedBy: string;
  changedByRole: string;
  status: "applied" | "pending" | "rejected";
  createdAt: string;
}

const LABELS: Record<string, string> = {
  society: "Society",
  unitNumber: "Flat number",
  floor: "Floor",
  configuration: "Configuration (e.g. 2 BHK)",
  carpetAreaSqft: "Carpet area (sq ft)",
  furnishing: "Furnishing",
  parking: "Parking",
  petsAllowed: "Pets",
  preferredTenant: "Preferred tenant",
  expectedRentInr: "Expected rent (Rs.)",
  expectedDepositInr: "Expected deposit (Rs.)",
  availableFrom: "Available from",
  rentalScope: "Rent this flat out",
};

const TEXT_FIELDS = [
  "society",
  "unitNumber",
  "floor",
  "configuration",
  "furnishing",
  "parking",
  "petsAllowed",
  "preferredTenant",
  "availableFrom",
] as const;
const NUMBER_FIELDS = ["carpetAreaSqft", "expectedRentInr", "expectedDepositInr"] as const;

const ROLE_LABELS: Record<string, string> = {
  owner: "owner",
  delegate: "delegate",
  property_manager: "property manager",
  staff: "Ibhan staff",
};

interface ProfileResponse {
  ok?: boolean;
  error?: string;
  profile?: Profile;
  changes?: Change[];
  missingFields?: string[];
  actor?: string;
}

async function fetchProfile(propertyId: number): Promise<ProfileResponse> {
  const res = await fetchOrExplain(`/api/properties/${propertyId}`);
  return (await res.json()) as ProfileResponse;
}

/**
 * Flat details shared by the owner and the assigned property manager. The
 * server decides what applies now and what waits for the owner.
 */
export function PropertyProfileEditor({ propertyId }: { propertyId: number }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [changes, setChanges] = useState<Change[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [actor, setActor] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((body: ProfileResponse) => {
    if (!body.ok || !body.profile) {
      setError(body.error || "Could not load flat details.");
      return;
    }
    setProfile(body.profile);
    setChanges(body.changes || []);
    setMissing(body.missingFields || []);
    setActor(body.actor || "");
    const next: Record<string, string | boolean> = { rentalScope: body.profile.rentalScope };
    for (const f of TEXT_FIELDS) next[f] = body.profile[f];
    for (const f of NUMBER_FIELDS) next[f] = body.profile[f] ? String(body.profile[f]) : "";
    setDraft(next);
  }, []);

  const load = useCallback(async () => {
    apply(await fetchProfile(propertyId));
  }, [apply, propertyId]);

  useEffect(() => {
    let active = true;
    fetchProfile(propertyId)
      .then((body) => {
        if (active) apply(body);
      })
      .catch(() => {
        if (active) setError("Could not load flat details.");
      });
    return () => {
      active = false;
    };
  }, [apply, propertyId]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    const changesToSend: Record<string, unknown> = {};
    for (const f of TEXT_FIELDS) if (draft[f] !== profile[f]) changesToSend[f] = draft[f];
    for (const f of NUMBER_FIELDS) {
      const value = Number(draft[f] || 0);
      if (value !== profile[f]) changesToSend[f] = value;
    }
    if (draft.rentalScope !== profile.rentalScope) changesToSend.rentalScope = draft.rentalScope;
    if (Object.keys(changesToSend).length === 0) {
      setSaving(false);
      setMessage("Nothing to save.");
      return;
    }
    try {
      const res = await fetchOrExplain(`/api/properties/${propertyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes: changesToSend }),
      });
      const body = (await res.json()) as { ok?: boolean; error?: string; pending?: string[] };
      if (!body.ok) throw new Error(body.error || "Could not save.");
      setMessage(
        body.pending?.length
          ? `Saved. ${body.pending.map((f) => LABELS[f] || f).join(", ")} will change once the owner confirms.`
          : "Saved."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function decide(changeId: number, decision: "approved" | "rejected") {
    setError(null);
    const res = await fetchOrExplain(`/api/properties/${propertyId}/changes/${changeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!body.ok) setError(body.error || "Could not save your decision.");
    await load();
  }

  if (!profile) {
    return error ? <p className="text-sm text-[#92352C]">{error}</p> : <p className="text-sm">Loading details...</p>;
  }

  const canDecide = actor === "owner" || actor === "staff";
  const pending = changes.filter((c) => c.status === "pending");
  const history = changes.filter((c) => c.status !== "pending").slice(0, 8);

  return (
    <div data-testid={`property-profile-${propertyId}`} className="mt-3 space-y-3 text-sm">
      <p className="text-xs text-[#5C635A]">
        {missing.length === 0
          ? "Details complete: ready for a listing."
          : `Still needed for a listing: ${missing.map((f) => LABELS[f] || f).join(", ")}.`}
      </p>
      <form onSubmit={save} className="grid gap-2 sm:grid-cols-2">
        {TEXT_FIELDS.map((f) => (
          <label key={f} className="flex flex-col gap-1">
            <span className="text-xs text-[#5C635A]">{LABELS[f]}</span>
            <input
              name={f}
              type="text"
              value={String(draft[f] ?? "")}
              onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
              className="min-h-[36px] rounded-[8px] border border-[#DDD9D0] px-2"
            />
          </label>
        ))}
        {NUMBER_FIELDS.map((f) => (
          <label key={f} className="flex flex-col gap-1">
            <span className="text-xs text-[#5C635A]">{LABELS[f]}</span>
            <input
              name={f}
              type="number"
              min={0}
              value={String(draft[f] ?? "")}
              onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
              className="min-h-[36px] rounded-[8px] border border-[#DDD9D0] px-2"
            />
          </label>
        ))}
        <label className="flex items-center gap-2 sm:col-span-2">
          <input
            name="rentalScope"
            type="checkbox"
            checked={Boolean(draft.rentalScope)}
            onChange={(e) => setDraft({ ...draft, rentalScope: e.target.checked })}
            className="h-4 w-4 accent-[#3D5266]"
          />
          <span>{LABELS.rentalScope}</span>
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={saving} className="btn btn-dark">
            {saving ? "Saving..." : "Save details"}
          </button>
        </div>
      </form>
      {message && <p className="text-xs text-[#2F6248]">{message}</p>}
      {error && <p className="text-xs text-[#92352C]">{error}</p>}
      {pending.length > 0 && (
        <div className="rounded-[8px] border border-[#E7D3B8] bg-[#FAF2EA] p-3">
          <p className="text-xs font-semibold text-[#7A4B0E]">Waiting for the owner</p>
          <ul className="mt-1 space-y-1">
            {pending.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 text-xs">
                <span>
                  {LABELS[c.field] || c.field}: {c.oldValue || "empty"} → {c.newValue} (by{" "}
                  {ROLE_LABELS[c.changedByRole] || c.changedByRole})
                </span>
                {canDecide && (
                  <>
                    <button type="button" onClick={() => void decide(c.id, "approved")} className="underline">
                      Confirm
                    </button>
                    <button type="button" onClick={() => void decide(c.id, "rejected")} className="underline">
                      Reject
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {history.length > 0 && (
        <ul className="space-y-0.5 text-xs text-[#5C635A]">
          {history.map((c) => (
            <li key={c.id}>
              {LABELS[c.field] || c.field} {c.status === "rejected" ? "change rejected" : `set to ${c.newValue || "empty"}`}{" "}
              · Updated by {ROLE_LABELS[c.changedByRole] || c.changedByRole} ({c.changedBy}) on{" "}
              {c.createdAt.slice(0, 10)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
