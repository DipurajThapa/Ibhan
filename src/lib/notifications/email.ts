import { SITE_CONFIG } from "@/config/site";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSendResult {
  ok: boolean;
  mode: "resend" | "dev_sink";
  deliveryState: "provider_accepted" | "simulated" | "failed";
  providerId?: string;
  error?: string;
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/**
 * Transactional email sender backed by Resend.
 * When RESEND_API_KEY is not configured (local dev/tests), records a clean
 * simulated result so workflows run end-to-end without sending live emails.
 */
export async function sendTransactionalEmail(
  message: EmailMessage
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    `${SITE_CONFIG.brandName} <no-reply@ibhan.in>`;

  if (!apiKey) {
    return {
      ok: true,
      mode: "dev_sink",
      deliveryState: "simulated",
      providerId: `dev-${Date.now()}`,
    };
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html:
          message.html ||
          `<div style="font-family:sans-serif;line-height:1.6;color:#1E211D;max-width:600px">${message.text
            .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
            .split("\n")
            .map((line) => (line.trim() ? `<p>${line}</p>` : ""))
            .join("")}</div>`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!response.ok) {
      return {
        ok: false,
        mode: "resend",
        deliveryState: "failed",
        error: data.message || `Resend returned HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      mode: "resend",
      deliveryState: "provider_accepted",
      providerId: data.id,
    };
  } catch (error) {
    return {
      ok: false,
      mode: "resend",
      deliveryState: "failed",
      error: error instanceof Error ? error.message : "Email request failed",
    };
  }
}

export function buildEnquiryAckEmail(input: {
  fullName: string;
  referenceId: string;
  locality: string;
  coordinatorName: string;
}): { subject: string; text: string } {
  return {
    subject: `We received your request (${input.referenceId})`,
    text: [
      `Hello ${input.fullName},`,
      `Thank you for reaching out about your home in ${input.locality}.`,
      `Your request reference is ${input.referenceId}, and ${input.coordinatorName} is reviewing it now.`,
      `We reply within 2 working hours, Monday to Saturday (9:30 am to 6:30 pm IST).`,
      `If you prefer to speak right away, call us on ${SITE_CONFIG.contactPhone}.`,
      `Warm regards,`,
      SITE_CONFIG.brandName,
    ].join("\n"),
  };
}

export function buildAppointmentConfirmEmail(input: {
  fullName: string;
  referenceId: string;
  scheduledDate: string;
  timeSlot: string;
  locality: string;
  agentName: string;
  manageUrl: string;
}): { subject: string; text: string } {
  return {
    subject: `Appointment confirmed for ${input.scheduledDate} (${input.timeSlot})`,
    text: [
      `Hello ${input.fullName},`,
      `Your appointment for ${input.locality} is confirmed.`,
      `Date: ${input.scheduledDate}`,
      `Time: ${input.timeSlot}`,
      `Coordinator: ${input.agentName}`,
      `Reference: ${input.referenceId}`,
      `Need to change or cancel your time? Use your personal link: ${input.manageUrl}`,
      `Warm regards,`,
      SITE_CONFIG.brandName,
    ].join("\n"),
  };
}

export function buildAppointmentReminderEmail(input: {
  fullName: string;
  scheduledDate: string;
  timeSlot: string;
  locality: string;
  manageUrl: string;
}): { subject: string; text: string } {
  return {
    subject: `Reminder: Your Ibhan appointment on ${input.scheduledDate}`,
    text: [
      `Hello ${input.fullName},`,
      `This is a quick reminder for your upcoming Ibhan appointment regarding ${input.locality}.`,
      `Date: ${input.scheduledDate}`,
      `Time: ${input.timeSlot}`,
      `If your plans have changed, you can pick another time here: ${input.manageUrl}`,
      `Warm regards,`,
      SITE_CONFIG.brandName,
    ].join("\n"),
  };
}
