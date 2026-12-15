import { getDb } from "@/lib/db/client";

export interface ConsentInput {
  visitorId: string;
  analyticsAccepted: boolean;
  policyVersion: string;
}

export const consentRepository = {
  logConsent(input: ConsentInput): { ok: true; loggedAt: string } {
    const db = getDb();
    const loggedAt = new Date().toISOString();

    db.prepare(
      `
      INSERT INTO consent_logs (visitor_id, analytics_accepted, policy_version, created_at)
      VALUES (?, ?, ?, ?)
    `
    ).run(
      input.visitorId.trim().slice(0, 120),
      input.analyticsAccepted ? 1 : 0,
      input.policyVersion.trim().slice(0, 40),
      loggedAt
    );

    return { ok: true, loggedAt };
  },
};
