import { createHmac, timingSafeEqual } from "node:crypto";

export type WhatsAppTemplateName =
  | "ibhan_lead_ack_v1"
  | "ibhan_visit_confirm_v1"
  | "ibhan_visit_reminder_24h_v1"
  | "ibhan_owner_quote_approval_v1"
  | "ibhan_agreement_ready_v1"
  | "ibhan_inspection_published_v1";

export interface WhatsAppSendResult {
  ok: boolean;
  mode: "meta_cloud" | "simulated" | "blocked_no_consent";
  messageId?: string;
  error?: string;
}

export function verifyMetaWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret || !signatureHeader) return false;

  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`;
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");
  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

function normalizeWaRecipient(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function sendWhatsAppTextReply(input: {
  toPhone: string;
  text: string;
  consentVerified: boolean;
  doNotContact?: boolean;
}): Promise<WhatsAppSendResult> {
  if (!input.consentVerified || input.doNotContact) {
    return { ok: false, mode: "blocked_no_consent", error: "Recipient has not consented or opted out." };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken) {
    return { ok: true, mode: "simulated", messageId: `sim-wa-${Date.now()}` };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizeWaRecipient(input.toPhone),
          type: "text",
          text: { body: input.text.slice(0, 4000) },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        mode: "meta_cloud",
        error: data.error?.message || `Meta Cloud API HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      mode: "meta_cloud",
      messageId: data.messages?.[0]?.id,
    };
  } catch (error) {
    return {
      ok: false,
      mode: "meta_cloud",
      error: error instanceof Error ? error.message : "Meta Cloud API network error",
    };
  }
}

export async function sendWhatsAppUtilityTemplate(input: {
  toPhone: string;
  template: WhatsAppTemplateName;
  parameters: string[];
  consentVerified: boolean;
  doNotContact?: boolean;
}): Promise<WhatsAppSendResult> {
  if (!input.consentVerified || input.doNotContact) {
    return { ok: false, mode: "blocked_no_consent", error: "Recipient has not consented or opted out." };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken) {
    return { ok: true, mode: "simulated", messageId: `sim-tpl-${Date.now()}` };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizeWaRecipient(input.toPhone),
          type: "template",
          template: {
            name: input.template,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: input.parameters.map((text) => ({
                  type: "text",
                  text: text.slice(0, 500),
                })),
              },
            ],
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        mode: "meta_cloud",
        error: data.error?.message || `Meta Cloud API HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      mode: "meta_cloud",
      messageId: data.messages?.[0]?.id,
    };
  } catch (error) {
    return {
      ok: false,
      mode: "meta_cloud",
      error: error instanceof Error ? error.message : "Meta Cloud API network error",
    };
  }
}
