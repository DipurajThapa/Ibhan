import { after } from "next/server";

const WEBHOOK_TIMEOUT_MS = 20_000;

async function isAccepted(response: Response, url: string): Promise<boolean> {
  if (!response.ok) return false;
  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
  } | null;
  // Google Apps Script answers HTTP 200 even when it refuses a record or shows
  // a sign-in page, so only an explicit ok:true counts as saved there.
  return url === process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim()
    ? body?.ok === true
    : body?.ok !== false;
}

/** Copies a saved record to the external sheet/CRM once the visitor has their reply. */
// ponytail: one attempt, no retry queue; failures stay flagged unsynced in SQLite and are logged.
export function mirrorToWebhook(
  url: string | undefined,
  record: Record<string, unknown> & { kind: string; referenceId: string },
  onSaved: () => void
): void {
  const target = url?.trim();
  if (!target) return;

  after(async () => {
    try {
      const response = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: process.env.SUBMISSION_WEBHOOK_SECRET?.trim() || "",
          ...record,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      });
      if (await isAccepted(response, target)) {
        onSaved();
      } else {
        console.error(
          `Webhook refused ${record.kind} ${record.referenceId} (HTTP ${response.status}); kept in SQLite only.`
        );
      }
    } catch (error) {
      console.error(
        `Webhook failed for ${record.kind} ${record.referenceId}; kept in SQLite only:`,
        error
      );
    }
  });
}
