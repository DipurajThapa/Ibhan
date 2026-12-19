"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import { useEffect, useState, type FormEvent } from "react";

interface Prospect {
  id: number;
  fullName: string;
  phone: string;
  society: string;
  tower: string;
  unitsEstimate: number;
  source: string;
  status: string;
  assignedTo: string;
  doNotContact: boolean;
  doNotContactReason: string;
  leadId: number | null;
  touchCount: number;
  lastTouchAt: string;
  nextTouchAt: string;
}

interface SocietyRow {
  society: string;
  prospects: number;
  touches: number;
  leads: number;
  signedMandates: number;
  doNotContact: number;
  prospectToLeadPct: number;
  leadToMandatePct: number;
}

const SOURCES = [
  ["referral", "Referral"],
  ["society_event", "Society event"],
  ["cold_call", "Cold call"],
  ["portal", "Property portal"],
  ["walk_in", "Walk-in"],
] as const;

const CHANNELS = [
  ["call", "Call"],
  ["whatsapp", "WhatsApp"],
  ["visit", "Visit"],
  ["email", "Email"],
  ["event", "Event"],
] as const;

const OUTCOMES = [
  ["no_answer", "No answer"],
  ["spoke", "Spoke, no decision"],
  ["interested", "Interested"],
  ["meeting_booked", "Meeting booked"],
  ["not_interested", "Not interested"],
  ["asked_not_to_contact", "Asked not to be contacted"],
] as const;

const EMPTY_PROSPECT = { fullName: "", phone: "", society: "", tower: "", unitsEstimate: "1", source: "referral" };
const EMPTY_TOUCH = { channel: "call", outcome: "no_answer", notes: "", nextTouchAt: "" };

const input = "min-h-[36px] rounded-[8px] border border-[#DDD9D0] bg-[#FFFFFF] px-2 text-sm";

function day(iso: string): string {
  return iso ? iso.slice(0, 10) : "";
}

/**
 * Outbound owner prospecting. Each touch is logged by a person; do-not-contact
 * and the touch cadence are enforced by the API, and an interested prospect is
 * handed to the lead pipeline, where the mandate and onboarding take over.
 */
export function OwnerOutreachTab({ onNotice }: { onNotice: (message: string) => void }) {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [report, setReport] = useState<SocietyRow[]>([]);
  const [form, setForm] = useState(EMPTY_PROSPECT);
  const [touchFor, setTouchFor] = useState<number | null>(null);
  const [touch, setTouch] = useState(EMPTY_TOUCH);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOrExplain("/api/admin/outreach/prospects").then((r) => r.json()),
      fetchOrExplain("/api/admin/outreach/report").then((r) => r.json()),
    ])
      .then(([p, r]: [{ prospects?: Prospect[] }, { societies?: SocietyRow[] }]) => {
        if (!active) return;
        setProspects(p.prospects || []);
        setReport(r.societies || []);
      })
      .catch(() => {
        if (active) setError("Could not load outreach.");
      });
    return () => {
      active = false;
    };
  }, [version]);

  async function send(url: string, method: string, body?: unknown): Promise<boolean> {
    setError(null);
    const res = await fetchOrExplain(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; referenceId?: string };
    if (!res.ok) {
      setError(json.error || "Request failed.");
      return false;
    }
    if (json.referenceId) onNotice(`Lead ${json.referenceId} created from outreach.`);
    setVersion((v) => v + 1);
    return true;
  }

  async function addProspect(e: FormEvent) {
    e.preventDefault();
    if (await send("/api/admin/outreach/prospects", "POST", { ...form, unitsEstimate: Number(form.unitsEstimate) })) {
      setForm(EMPTY_PROSPECT);
      onNotice("Prospect added.");
    }
  }

  async function logTouch(e: FormEvent) {
    e.preventDefault();
    if (touchFor && (await send(`/api/admin/outreach/prospects/${touchFor}/touches`, "POST", touch))) {
      setTouch(EMPTY_TOUCH);
      setTouchFor(null);
    }
  }

  async function markDoNotContact(p: Prospect) {
    const reason = window.prompt(`Why should ${p.fullName} not be contacted?`);
    if (reason) await send(`/api/admin/outreach/prospects/${p.id}`, "PATCH", { doNotContact: true, doNotContactReason: reason });
  }

  return (
    <div data-testid="owner-outreach-tab" className="space-y-6">
      <section className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-5">
        <h2 className="text-lg font-semibold text-[#262924]">Outreach by society</h2>
        <p className="mt-1 text-sm text-[#5C635A]">
          Prospects reached, touches logged, leads handed to the pipeline and mandates signed.
        </p>
        {report.length === 0 ? (
          <p className="mt-3 text-sm text-[#5C635A]">No prospects yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table data-testid="outreach-society-report" className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-[#5C635A]">
                <tr>
                  <th className="py-1 pr-3">Society</th>
                  <th className="py-1 pr-3">Prospects</th>
                  <th className="py-1 pr-3">Touches</th>
                  <th className="py-1 pr-3">Leads</th>
                  <th className="py-1 pr-3">Signed</th>
                  <th className="py-1 pr-3">Do not contact</th>
                  <th className="py-1 pr-3">Prospect → lead</th>
                  <th className="py-1">Lead → mandate</th>
                </tr>
              </thead>
              <tbody>
                {report.map((r) => (
                  <tr key={r.society} className="border-t border-[#EAE6DD]">
                    <td className="py-1.5 pr-3 font-medium">{r.society}</td>
                    <td className="py-1.5 pr-3">{r.prospects}</td>
                    <td className="py-1.5 pr-3">{r.touches}</td>
                    <td className="py-1.5 pr-3">{r.leads}</td>
                    <td className="py-1.5 pr-3">{r.signedMandates}</td>
                    <td className="py-1.5 pr-3">{r.doNotContact}</td>
                    <td className="py-1.5 pr-3">{r.prospectToLeadPct}%</td>
                    <td className="py-1.5">{r.leadToMandatePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-5">
        <h2 className="text-lg font-semibold text-[#262924]">Add a prospect</h2>
        <form onSubmit={addProspect} className="mt-3 grid gap-2 sm:grid-cols-7">
          <input required aria-label="Owner name" placeholder="Owner name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={`${input} sm:col-span-2`} />
          <input required aria-label="Phone" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={input} />
          <input required aria-label="Society" placeholder="Society" value={form.society} onChange={(e) => setForm({ ...form, society: e.target.value })} className={input} />
          <input aria-label="Tower" placeholder="Tower" value={form.tower} onChange={(e) => setForm({ ...form, tower: e.target.value })} className={input} />
          <input aria-label="Estimated flats" type="number" min={1} value={form.unitsEstimate} onChange={(e) => setForm({ ...form, unitsEstimate: e.target.value })} className={input} />
          <select aria-label="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className={input}>
            {SOURCES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <button type="submit" data-testid="outreach-add-prospect" className="rounded-[8px] bg-[#262924] px-3 text-sm font-semibold text-[#FFFFFF] sm:col-span-7 sm:justify-self-start sm:py-2">
            Add prospect
          </button>
        </form>
      </section>

      {error && (
        <p role="alert" className="rounded-[10px] border border-[#B54B3C]/40 bg-[#FDF3F2] px-4 py-3 text-sm text-[#92352C]">
          {error}
        </p>
      )}

      <section className="rounded-[12px] border border-[#D8D3C7] bg-[#FFFFFF] p-5">
        <h2 className="text-lg font-semibold text-[#262924]">Prospects ({prospects.length})</h2>
        <ul className="mt-3 divide-y divide-[#EAE6DD]">
          {prospects.map((p) => (
            <li key={p.id} data-testid="outreach-prospect" className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{p.fullName}</strong> · {p.phone} · {p.society}
                  {p.tower ? `, tower ${p.tower}` : ""} · about {p.unitsEstimate} flat(s)
                </span>
                <span className="rounded-full bg-[#EAE6DD] px-2 py-0.5 text-xs font-semibold">
                  {p.doNotContact ? "Do not contact" : p.status.replace("_", " ")}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5C635A]">
                {p.touchCount} touch(es){p.lastTouchAt ? `, last ${day(p.lastTouchAt)}` : ""}
                {p.nextTouchAt ? `, next ${day(p.nextTouchAt)}` : ""}
                {p.doNotContactReason ? ` · ${p.doNotContactReason}` : ""}
                {p.leadId ? ` · Lead #${p.leadId}` : ""}
              </p>
              {!p.doNotContact && p.status !== "converted" && (
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  <button type="button" className="underline" onClick={() => setTouchFor(touchFor === p.id ? null : p.id)}>
                    Log a touch
                  </button>
                  {p.status === "interested" && (
                    <button type="button" className="font-semibold underline" onClick={() => void send(`/api/admin/outreach/prospects/${p.id}/convert`, "POST")}>
                      Hand over as lead
                    </button>
                  )}
                  <button type="button" className="underline" onClick={() => void markDoNotContact(p)}>
                    Do not contact
                  </button>
                </div>
              )}
              {touchFor === p.id && (
                <form onSubmit={logTouch} className="mt-2 grid gap-2 sm:grid-cols-5">
                  <select aria-label="Channel" value={touch.channel} onChange={(e) => setTouch({ ...touch, channel: e.target.value })} className={input}>
                    {CHANNELS.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                  <select aria-label="Outcome" value={touch.outcome} onChange={(e) => setTouch({ ...touch, outcome: e.target.value })} className={input}>
                    {OUTCOMES.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                  <input aria-label="Notes" placeholder="What was said" value={touch.notes} onChange={(e) => setTouch({ ...touch, notes: e.target.value })} className={input} />
                  <input aria-label="Next touch" type="date" value={touch.nextTouchAt} onChange={(e) => setTouch({ ...touch, nextTouchAt: e.target.value })} className={input} />
                  <button type="submit" className="rounded-[8px] border border-[#DDD9D0] px-3 text-sm font-semibold">
                    Save touch
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
