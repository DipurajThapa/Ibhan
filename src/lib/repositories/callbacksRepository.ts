import { generateReferenceId } from "@/lib/api/validation";
import type { LeadWorkflowResult } from "@/lib/crm/types";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { getDb } from "@/lib/db/client";
import { mirrorToWebhook } from "@/lib/submissions/webhook";

export interface CallbackRequestPayload {
  fullName: string;
  phone: string;
  locality: string;
  whatsappConsent: boolean;
  sourcePage?: string;
  metadata?: Record<string, unknown>;
}

export const callbacksRepository = {
  saveCallbackRequest(payload: CallbackRequestPayload): LeadWorkflowResult {
    const referenceId = generateReferenceId("IBH-CBK");
    const receivedAt = new Date().toISOString();
    const db = getDb();

    const saveCallback = () => {
      db.prepare(
        `
        INSERT INTO callback_requests (
          reference_id, full_name, phone, locality, whatsapp_consent,
          source_page, status, sheets_synced, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'received', 0, ?)
      `
      ).run(
        referenceId,
        payload.fullName,
        payload.phone,
        payload.locality,
        payload.whatsappConsent ? 1 : 0,
        payload.sourcePage || "home",
        receivedAt
      );
    };

    const result = captureAndAutomateLead(
      {
        leadType: "quick_callback",
        sourcePage: payload.sourcePage || "home",
        fullName: payload.fullName,
        phone: payload.phone,
        locality: payload.locality,
        whatsappConsent: payload.whatsappConsent,
        metadata: payload.metadata,
      },
      { referenceId, save: saveCallback }
    );

    if (result.referenceId === referenceId) {
      mirrorToWebhook(
        process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL,
        { kind: "callback_request", referenceId, receivedAt, payload },
        () =>
          db
            .prepare(
              "UPDATE callback_requests SET sheets_synced = 1 WHERE reference_id = ?"
            )
            .run(referenceId)
      );
    }

    return result;
  },
};
