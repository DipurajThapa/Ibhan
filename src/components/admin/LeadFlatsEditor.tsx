"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import { useEffect, useState, type FormEvent } from "react";

interface FlatRow {
  id: number;
  society: string;
  unitNumber: string;
  floor: string;
  configuration: string;
  carpetAreaSqft: number;
  scope: "care" | "rental" | "care_and_rental";
  feeInr: number;
  propertyId: number | null;
}

const SCOPE_LABELS = {
  care: "Home care",
  rental: "Rental management",
  care_and_rental: "Care and rental",
} as const;

const EMPTY = { society: "", unitNumber: "", floor: "", configuration: "", carpetAreaSqft: "", scope: "care" };

/**
 * Flats the owner wants managed, captured before the agreement is issued. The
 * agreement freezes this list and its one-time fee (carpet area x rate).
 */
export function LeadFlatsEditor({ leadId }: { leadId: number }) {
  const [flats, setFlats] = useState<FlatRow[]>([]);
  const [total, setTotal] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchOrExplain(`/api/admin/onboarding/flats?leadId=${leadId}`)
      .then((res) => res.json())
      .then((body: { ok?: boolean; flats?: FlatRow[]; totalFeeInr?: number; error?: string }) => {
        if (!active) return;
        if (body.ok) {
          setFlats(body.flats || []);
          setTotal(body.totalFeeInr || 0);
        } else {
          setError(body.error || "Could not load flats.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load flats.");
      });
    return () => {
      active = false;
    };
  }, [leadId, version]);

  async function addFlat(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetchOrExplain("/api/admin/onboarding/flats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, ...form, carpetAreaSqft: Number(form.carpetAreaSqft || 0) }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error || "Could not add the flat.");
      return;
    }
    setForm(EMPTY);
    setVersion((v) => v + 1);
  }

  async function removeFlat(flatId: number) {
    setError(null);
    const res = await fetchOrExplain(`/api/admin/onboarding/flats?leadId=${leadId}&flatId=${flatId}`, {
      method: "DELETE",
    });
    if (!res.ok) setError("Could not remove the flat.");
    setVersion((v) => v + 1);
  }

  return (
    <div data-testid="lead-flats-editor" className="mt-4 rounded-[10px] border border-[#DDD9D0] bg-[#F5F3EE]/60 p-4 text-xs">
      <p className="text-sm font-semibold text-[#262924]">Flats in this agreement</p>
      <p className="mt-1 text-[#5C635A]">
        Add every flat the owner wants managed. One agreement covers them all; the one-time
        onboarding fee is worked out from carpet area. Leave empty for a single flat described by
        the lead.
      </p>
      {flats.length > 0 && (
        <ul className="mt-2 divide-y divide-[#EAE6DD]">
          {flats.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span>
                Flat {f.unitNumber}, {f.society}
                {f.floor ? `, floor ${f.floor}` : ""} · {f.carpetAreaSqft} sq ft carpet ·{" "}
                {SCOPE_LABELS[f.scope]} · Fee ₹{f.feeInr.toLocaleString("en-IN")}
              </span>
              {!f.propertyId && (
                <button type="button" onClick={() => void removeFlat(f.id)} className="underline">
                  Remove
                </button>
              )}
            </li>
          ))}
          <li className="py-1.5 font-semibold">Total onboarding fee: ₹{total.toLocaleString("en-IN")}</li>
        </ul>
      )}
      <form onSubmit={addFlat} className="mt-3 grid gap-2 sm:grid-cols-6">
        <input required placeholder="Society" value={form.society} onChange={(e) => setForm({ ...form, society: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2 sm:col-span-2" />
        <input required placeholder="Flat no." value={form.unitNumber} onChange={(e) => setForm({ ...form, unitNumber: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2" />
        <input placeholder="Floor" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2" />
        <input placeholder="2 BHK" value={form.configuration} onChange={(e) => setForm({ ...form, configuration: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2" />
        <input required type="number" min={1} placeholder="Carpet sq ft" value={form.carpetAreaSqft} onChange={(e) => setForm({ ...form, carpetAreaSqft: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2" />
        <select aria-label="Service scope" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="min-h-[34px] rounded-[8px] border border-[#DDD9D0] px-2 sm:col-span-2">
          <option value="care">Home care</option>
          <option value="rental">Rental management</option>
          <option value="care_and_rental">Care and rental</option>
        </select>
        <button type="submit" className="rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-3 font-semibold text-[#262924]">
          Add flat
        </button>
      </form>
      {error && <p className="mt-2 text-[#92352C]">{error}</p>}
    </div>
  );
}
