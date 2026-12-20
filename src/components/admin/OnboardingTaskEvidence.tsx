"use client";

import { fetchOrExplain } from "@/lib/api/postJson";
import { useState, type FormEvent } from "react";

export interface EvidenceTask {
  id: number;
  property_id: number;
  title: string;
  status: string;
  required_evidence?: string;
  evidence_category?: string;
}

const MAX_BYTES = 5 * 1024 * 1024;

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Closes one checklist item with the proof it asks for: an uploaded file for
 * document and photo items, a written note for the rest.
 */
export function OnboardingTaskEvidence({
  task,
  onDone,
  onError,
}: {
  task: EvidenceTask;
  onDone: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const kind = task.required_evidence || "note";
  const needsFile = kind === "document" || kind === "photo";

  if (task.status === "completed") {
    return <span className="rounded-full bg-[#ECF2EE] px-3 py-1 font-semibold text-[#2F6248]">Completed</span>;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let documentId: number | undefined;
      if (needsFile) {
        if (!file) throw new Error("Choose the file that proves this item.");
        if (file.size > MAX_BYTES) throw new Error("Files must be 5 MB or smaller.");
        const up = await fetchOrExplain("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            propertyId: task.property_id,
            category: task.evidence_category,
            displayName: file.name,
            mimeType: file.type || "application/octet-stream",
            contentBase64: await toBase64(file),
          }),
        });
        const upBody = (await up.json().catch(() => ({}))) as { error?: string; document?: { id: number } };
        if (!up.ok || !upBody.document) throw new Error(upBody.error || "Upload failed.");
        documentId = upBody.document.id;
      }
      const res = await fetchOrExplain(`/api/admin/onboarding/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, note }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; propertyActivated?: boolean };
      if (!res.ok) throw new Error(body.error || "Could not close this item.");
      await onDone(body.propertyActivated ? "Item closed. All items done: the flat is now active." : "Item closed with evidence.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not close this item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      {needsFile ? (
        <input
          type="file"
          aria-label={`Evidence for ${task.title}`}
          accept={kind === "photo" ? "image/*" : "image/*,application/pdf"}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="max-w-[220px] text-xs"
        />
      ) : null}
      <input
        type="text"
        aria-label={`Note for ${task.title}`}
        placeholder={needsFile ? "Note (optional)" : "What was done (required)"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="min-h-[30px] min-w-[180px] rounded-[8px] border border-[#DDD9D0] px-2 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded-full border border-[#DDD9D0] bg-[#FFFFFF] px-3 py-1 font-semibold text-[#262924] disabled:opacity-50"
      >
        {busy ? "Saving..." : "Close with evidence"}
      </button>
    </form>
  );
}
