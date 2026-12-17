"use client";

import type { WorkflowExceptionItem } from "@/lib/automation/exceptionQueue";
import type { OutboxSummary } from "@/lib/integrations/crmOutbox";
import { AlertTriangle, RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface VendorItem {
  id: number;
  name: string;
  trade: string;
  phone: string;
  corridors: string;
  verified: boolean;
  active: boolean;
  notes: string;
}

export function OmnichannelIntegrationsPanel() {
  const [outbox, setOutbox] = useState<OutboxSummary | null>(null);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [exceptions, setExceptions] = useState<WorkflowExceptionItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [vendorName, setVendorName] = useState("");
  const [vendorTrade, setVendorTrade] = useState("Plumbing");
  const [vendorPhone, setVendorPhone] = useState("");

  const loadData = useCallback(async () => {
    const [outboxRes, vendorsRes, excRes] = await Promise.all([
      fetch("/api/admin/integrations/outbox", { cache: "no-store" }),
      fetch("/api/admin/vendors", { cache: "no-store" }),
      fetch("/api/admin/exceptions", { cache: "no-store" }),
    ]);
    if (outboxRes.ok) {
      const json = (await outboxRes.json()) as { outbox?: OutboxSummary };
      if (json.outbox) setOutbox(json.outbox);
    }
    if (vendorsRes.ok) {
      const json = (await vendorsRes.json()) as { vendors?: VendorItem[] };
      if (json.vendors) setVendors(json.vendors);
    }
    if (excRes.ok) {
      const json = (await excRes.json()) as { exceptions?: WorkflowExceptionItem[] };
      if (json.exceptions) setExceptions(json.exceptions);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/integrations/outbox", { cache: "no-store" }),
      fetch("/api/admin/vendors", { cache: "no-store" }),
      fetch("/api/admin/exceptions", { cache: "no-store" }),
    ])
      .then(async ([outboxRes, vendorsRes, excRes]) => {
        if (!active) return;
        if (outboxRes.ok) {
          const json = (await outboxRes.json()) as { outbox?: OutboxSummary };
          if (active && json.outbox) setOutbox(json.outbox);
        }
        if (vendorsRes.ok) {
          const json = (await vendorsRes.json()) as { vendors?: VendorItem[] };
          if (active && json.vendors) setVendors(json.vendors);
        }
        if (excRes.ok) {
          const json = (await excRes.json()) as { exceptions?: WorkflowExceptionItem[] };
          if (active && json.exceptions) setExceptions(json.exceptions);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function handleResolveException(
    item: WorkflowExceptionItem,
    action: "retry" | "dismiss"
  ) {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/exceptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: item.source, sourceId: item.sourceId, action }),
      });
      const json = (await res.json()) as {
        message?: string;
        exceptions?: WorkflowExceptionItem[];
      };
      if (json.exceptions) setExceptions(json.exceptions);
      if (json.message) setStatusMsg(json.message);
      await loadData();
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncNow() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/integrations/outbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "process" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        outbox?: OutboxSummary;
        processed?: { frappeEnabled: boolean; delivered: number; retrying: number; deadLettered: number };
      };
      if (json.outbox) setOutbox(json.outbox);
      setStatusMsg(
        json.processed?.frappeEnabled
          ? `Sync run complete: ${json.processed.delivered} delivered, ${json.processed.retrying} retrying, ${json.processed.deadLettered} dead-letter.`
          : "Frappe CRM sync is in standby (FRAPPE_CRM_ENABLED=false). All leads remain safely queued in SQLite."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryItem(id: number) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/integrations/outbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry", id }),
      });
      const json = (await res.json()) as { outbox?: OutboxSummary };
      if (json.outbox) setOutbox(json.outbox);
      setStatusMsg(`Queued outbox item #${id} for retry.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddVendor(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: vendorName,
          trade: vendorTrade,
          phone: vendorPhone,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || "Could not add vendor.");
        return;
      }
      setVendorName("");
      setVendorPhone("");
      setStatusMsg("Vendor added to Joka directory.");
      await loadData();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 space-y-6 rounded-xl border border-[#DDD9D0] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#1E211D]">
            Frappe CRM Outbox, Omnichannel &amp; Joka Vendors
          </h3>
          <p className="text-xs text-[#5C635A]">
            Durable SQLite outbox guarantees zero lead loss across Website, AI Concierge, WhatsApp, and Exotel Voice.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSyncNow()}
          disabled={busy}
          className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#262924] px-4 text-xs font-semibold text-[#F5F3EE] hover:bg-[#3D5266] disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Run CRM Sync</span>
        </button>
      </div>

      {statusMsg && (
        <p className="rounded-lg border border-[#DDD9D0] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1E211D]">
          {statusMsg}
        </p>
      )}

      {exceptions.length > 0 && (
        <div className="rounded-lg border border-[#C9822B]/40 bg-[#FAF2EA] p-4">
          <div className="mb-2 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#7A4B0E]" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-[#7A4B0E]">
              Actionable Workflow Exceptions ({exceptions.length})
            </h4>
          </div>
          <div className="space-y-2">
            {exceptions.slice(0, 6).map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DDD9D0] bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-[240px] flex-1">
                  <p className="font-semibold text-[#1E211D]">
                    {ex.title} · <span className="font-mono text-[#5C635A]">{ex.entityRef}</span>
                  </p>
                  <p className="text-[#5C635A]">{ex.reason}</p>
                  <p className="text-[11px] text-[#3D5266]">Next: {ex.recommendedResolution}</p>
                </div>
                {ex.canAutoResume && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolveException(ex, "retry")}
                      className="rounded-full bg-[#262924] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#3D5266]"
                    >
                      Retry &amp; Resume
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolveException(ex, "dismiss")}
                      className="rounded-full border border-[#DDD9D0] px-2.5 py-1 text-[11px] text-[#5C635A] hover:bg-[#FAF8F4]"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {outbox && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#DDD9D0] bg-[#FAF8F4] p-3">
            <p className="text-[11px] uppercase tracking-wide text-[#5C635A]">Frappe Sync</p>
            <p className="mt-1 text-sm font-semibold text-[#1E211D]">
              {outbox.frappeEnabled ? "Live Enabled" : "Standby (Queued)"}
            </p>
          </div>
          <div className="rounded-lg border border-[#DDD9D0] bg-[#FAF8F4] p-3">
            <p className="text-[11px] uppercase tracking-wide text-[#5C635A]">Pending</p>
            <p className="mt-1 text-lg font-semibold text-[#1E211D]">{outbox.pending}</p>
          </div>
          <div className="rounded-lg border border-[#DDD9D0] bg-[#ECF2EE] p-3">
            <p className="text-[11px] uppercase tracking-wide text-[#2F6248]">Delivered</p>
            <p className="mt-1 text-lg font-semibold text-[#2F6248]">{outbox.delivered}</p>
          </div>
          <div className="rounded-lg border border-[#DDD9D0] bg-[#F8ECEB] p-3">
            <p className="text-[11px] uppercase tracking-wide text-[#92352C]">Dead Letter</p>
            <p className="mt-1 text-lg font-semibold text-[#92352C]">{outbox.deadLetter}</p>
          </div>
        </div>
      )}

      {outbox && outbox.recent.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DDD9D0] text-[#5C635A]">
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Remote ID</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {outbox.recent.slice(0, 8).map((item) => (
                <tr key={item.id} className="border-b border-[#EAE6DD]">
                  <td className="py-2 pr-3 font-medium text-[#1E211D]">{item.entityType}</td>
                  <td className="py-2 pr-3 font-mono text-[#1E211D]">{item.entityRef}</td>
                  <td className="py-2 pr-3">{item.status}</td>
                  <td className="py-2 pr-3 font-mono text-[#5C635A]">{item.remoteId || "—"}</td>
                  <td className="py-2">
                    {item.status !== "delivered" && (
                      <button
                        type="button"
                        onClick={() => void handleRetryItem(item.id)}
                        disabled={busy}
                        className="rounded-full border border-[#5B7186] px-2.5 py-1 text-[11px] font-medium text-[#3D5266] hover:bg-[#EEF1F4]"
                      >
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-[#EAE6DD] pt-5">
        <div className="mb-3 flex items-center gap-2">
          <Wrench className="h-4 w-4 text-[#5B7186]" aria-hidden="true" />
          <h4 className="text-sm font-semibold text-[#1E211D]">Verified Joka Vendor Directory</h4>
        </div>
        <form onSubmit={(e) => void handleAddVendor(e)} className="mb-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={vendorName}
            onChange={(e) => setVendorName(e.target.value)}
            placeholder="Vendor / technician name"
            className="min-w-[180px] flex-1 rounded-lg border border-[#DDD9D0] px-3 py-2 text-xs"
            required
          />
          <select
            value={vendorTrade}
            onChange={(e) => setVendorTrade(e.target.value)}
            className="rounded-lg border border-[#DDD9D0] px-3 py-2 text-xs"
          >
            <option value="Plumbing">Plumbing</option>
            <option value="Electrical">Electrical</option>
            <option value="AC & Appliances">AC &amp; Appliances</option>
            <option value="Carpentry">Carpentry</option>
            <option value="Deep Cleaning">Deep Cleaning</option>
            <option value="Painting">Painting</option>
          </select>
          <input
            type="text"
            value={vendorPhone}
            onChange={(e) => setVendorPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-[160px] rounded-lg border border-[#DDD9D0] px-3 py-2 text-xs"
            required
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#D4943A] px-4 py-2 text-xs font-semibold text-[#1E211D] hover:bg-[#C0822D] disabled:opacity-50"
          >
            Add Vendor
          </button>
        </form>

        {vendors.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {vendors.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-lg border border-[#EAE6DD] bg-[#FAF8F4] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1E211D]">{v.name}</p>
                  <p className="text-[#5C635A]">
                    {v.trade} · {v.phone}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF2EE] px-2 py-0.5 text-[11px] font-medium text-[#2F6248]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Verified
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
