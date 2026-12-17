import { isValidPhone, normalizePhone, phoneTail10, sqlPhoneTail10 } from "@/lib/api/validation";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import type { LeadType } from "@/lib/crm/types";
import { getDb } from "@/lib/db/client";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { appointmentsRepository } from "@/lib/repositories/appointmentsRepository";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";

export interface PublicListingCard {
  slug: string;
  title: string;
  society: string;
  locality: string;
  configuration: string;
  furnishing: string;
  monthlyRent: number;
  securityDeposit: number;
  availableFrom: string;
  url: string;
}

/**
 * Redacts Aadhaar (12 digits, without clobbering +91/91[6-9] Indian phones),
 * PAN, OTPs/PINs, and flat/unit/tower numbers from AI transcripts and summaries.
 */
export function redactSensitiveText(text: string): string {
  return (
    text
      // Explicit Aadhaar / UID labels
      .replace(
        /(\b(?:aadhaar|aadhar|uid)\b[\s:=#-]*)\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/gi,
        "$1[REDACTED-ID]"
      )
      // 4-4-4 grouped 12-digit Aadhaar (never starts with +)
      .replace(/(?<!\+)\b[2-9]\d{3}[\s-]\d{4}[\s-]\d{4}\b/g, "[REDACTED-ID]")
      // Continuous 12-digit Aadhaar (excluding 91 + [6-9] Indian mobile format)
      .replace(/(?<!\+)\b(?:[2-8]\d{11}|9(?!1[6-9])\d{11})\b/g, "[REDACTED-ID]")
      // PAN card
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[REDACTED-PAN]")
      // OTP / PIN codes (e.g. "OTP - 654321", "OTP: 1234", "PIN is 4321")
      .replace(/\b(?:otp|pin)\b[\s:=-]*(?:is[\s:=-]*)?\d{4,8}\b/gi, "[REDACTED-OTP]")
      // Tower / Block + unit number (e.g. "Tower C 902", "Tower 2, 1403", "Block B-304")
      .replace(
        /\b(?:tower|block)\s+[a-z0-9]{1,4}[\s,:/-]+(?:(?:flat|unit|apt)\s*(?:no\.?|number|#|:|-)?\s*)?(?=[a-z0-9-]*\d)[a-z0-9-]{1,8}\b/gi,
        "[unit hidden]"
      )
      // Flat / Unit / Apt + identifier containing at least one digit, excluding BHK config (e.g. "flat 3BHK")
      .replace(
        /\b(?:flat|unit|apt|apartment)\s*(?:no\.?|number|#|:|-)?\s*(?!\d+\s*bhk\b)(?=[a-z0-9-]*\d)[a-z0-9-]{1,8}\b/gi,
        "[unit hidden]"
      )
  );
}

export function searchVerifiedListings(params: {
  locality?: string;
  configuration?: string;
  maxRent?: number;
  furnishing?: string;
}): PublicListingCard[] {
  const published = rentalListingsRepository.listPublished();
  const loc = (params.locality || "").trim().toLowerCase();
  const config = (params.configuration || "").trim().toLowerCase();
  const furn = (params.furnishing || "").trim().toLowerCase();
  const maxRent = Number(params.maxRent || 0);

  return published
    .filter((item) => {
      if (maxRent > 0 && item.monthlyRent > maxRent) return false;
      if (
        loc &&
        !loc.includes("joka") &&
        !item.locality.toLowerCase().includes(loc) &&
        !item.society.toLowerCase().includes(loc)
      ) {
        return false;
      }
      if (config && !item.configuration.toLowerCase().includes(config.replace(/\s+/g, " "))) {
        return false;
      }
      if (furn && !item.furnishing.toLowerCase().includes(furn)) {
        return false;
      }
      return true;
    })
    .slice(0, 4)
    .map((item) => ({
      slug: item.slug,
      title: item.title,
      society: item.society,
      locality: item.locality,
      configuration: item.configuration,
      furnishing: item.furnishing,
      monthlyRent: item.monthlyRent,
      securityDeposit: item.securityDeposit,
      availableFrom: item.availableFrom || "Immediate / On request",
      url: `/rentals/${item.slug}`,
    }));
}

export function getAvailableVisitSlots(dateStr: string): {
  date: string;
  availableSlots: string[];
} {
  const slots = appointmentsRepository.getSlotsForDate(dateStr);
  return {
    date: dateStr,
    availableSlots: slots.filter((s) => s.available).map((s) => s.slot),
  };
}

export function captureChatLead(input: {
  fullName: string;
  phone: string;
  email?: string;
  locality?: string;
  leadType?: LeadType;
  ownerLocation?: string;
  whatsappConsent?: boolean;
  notes?: string;
  channel: "web" | "whatsapp" | "voice";
  sessionId: string;
}): { ok: boolean; referenceId?: string; assignedCoordinator?: string; error?: string } {
  const name = redactSensitiveText(input.fullName).trim();
  const cleanPhone = normalizePhone(input.phone);

  // Strict phone validation prevents 12-digit Aadhaar or random IDs from being stored as phone numbers
  if (name.length < 2 || !isValidPhone(cleanPhone)) {
    return {
      ok: false,
      error:
        "Please share your name and a valid 10-digit Indian mobile number (or +country code for NRI numbers) so our Joka team can reach you.",
    };
  }

  const saved = captureAndAutomateLead({
    leadType: input.leadType || "owner_enquiry",
    sourcePage: `ai_${input.channel}`,
    fullName: name,
    phone: cleanPhone,
    email: (input.email || "").trim(),
    locality: (input.locality || "Joka Residential Areas").trim(),
    ownerLocation: input.ownerLocation,
    whatsappConsent: Boolean(input.whatsappConsent),
    notes: redactSensitiveText(input.notes || `Captured via Ibhan AI ${input.channel} assistant`),
    metadata: {
      ai_session_id: input.sessionId,
      intake_channel: input.channel,
    },
  });

  const db = getDb();
  const leadRow = db
    .prepare("SELECT id FROM crm_leads WHERE reference_id = ? LIMIT 1")
    .get(saved.referenceId) as { id?: number } | undefined;

  if (leadRow?.id) {
    db.prepare(
      `UPDATE ai_chat_sessions
       SET lead_id = ?, visitor_name = ?, visitor_phone = ?, visitor_email = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      leadRow.id,
      name.slice(0, 120),
      cleanPhone.slice(0, 40),
      (input.email || "").trim().slice(0, 160),
      new Date().toISOString(),
      input.sessionId
    );
  }

  return {
    ok: true,
    referenceId: saved.referenceId,
    assignedCoordinator: saved.assignedCoordinator,
  };
}

export function bookChatVisit(input: {
  fullName: string;
  phone: string;
  email?: string;
  locality: string;
  listingSlug?: string;
  scheduledDate: string;
  timeSlot: string;
  notes?: string;
}): { ok: boolean; referenceId?: string; error?: string } {
  const cleanPhone = normalizePhone(input.phone);
  if (!isValidPhone(cleanPhone)) {
    return { ok: false, error: "Please provide a valid mobile number to book a visit." };
  }

  const res = appointmentsRepository.bookAppointment({
    appointmentType: input.listingSlug ? "property_visit" : "owner_consultation",
    listingSlug: input.listingSlug,
    fullName: redactSensitiveText(input.fullName),
    phone: cleanPhone,
    email: input.email,
    locality: input.locality || "Joka Residential Areas",
    scheduledDate: input.scheduledDate,
    timeSlot: input.timeSlot,
    notes: redactSensitiveText(input.notes || "Booked via Ibhan AI Assistant"),
    sourcePage: "ai_chat",
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return { ok: true, referenceId: res.appointment.referenceId };
}

export function requestHumanHandoff(input: {
  sessionId: string;
  reason: string;
  summary: string;
}): { ok: true; pausedUntil: string } {
  const db = getDb();
  const now = new Date();
  const pausedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const cleanSummary = redactSensitiveText(input.summary).slice(0, 2000);
  const cleanReason = redactSensitiveText(input.reason).slice(0, 200);

  db.prepare(
    `UPDATE ai_chat_sessions
     SET handoff_requested = 1, handoff_reason = ?, ai_paused_until = ?, updated_at = ?
     WHERE id = ?`
  ).run(cleanReason, pausedUntil, now.toISOString(), input.sessionId);

  const session = db
    .prepare("SELECT lead_id, visitor_phone FROM ai_chat_sessions WHERE id = ? LIMIT 1")
    .get(input.sessionId) as { lead_id?: number; visitor_phone?: string } | undefined;

  const sessionTail = phoneTail10(String(session?.visitor_phone || ""));
  if (!session?.lead_id && sessionTail.length === 10) {
    db.prepare(
      `UPDATE crm_leads SET priority = 'high', ai_paused_until = ?, updated_at = ?
       WHERE ${sqlPhoneTail10("phone")} = ?`
    ).run(pausedUntil, now.toISOString(), sessionTail);
  }

  if (session?.lead_id) {
    const lead = db
      .prepare("SELECT reference_id, frappe_lead_id FROM crm_leads WHERE id = ? LIMIT 1")
      .get(session.lead_id) as { reference_id?: string; frappe_lead_id?: string } | undefined;

    db.prepare(
      `UPDATE crm_leads SET priority = 'high', ai_paused_until = ?, updated_at = ? WHERE id = ?`
    ).run(pausedUntil, now.toISOString(), session.lead_id);

    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, 'system:ai_handoff', 'human_handoff_requested', ?, ?, ?)`
    ).run(
      session.lead_id,
      `AI handoff requested: ${cleanReason.slice(0, 140)}`,
      JSON.stringify({ summary: cleanSummary }),
      now.toISOString()
    );

    if (lead?.reference_id) {
      enqueueCrmSync({
        idempotencyKey: `ai-handoff:${input.sessionId}:${now.toISOString().slice(0, 16)}`,
        entityType: "crm_note",
        entityRef: lead.reference_id,
        operation: "create",
        payload: {
          title: `AI Handoff (${lead.reference_id})`,
          content: `Reason: ${cleanReason}\n\nSummary:\n${cleanSummary}`,
          referenceDoctype: "CRM Lead",
          referenceDocname: lead.frappe_lead_id || "",
        },
      });
    }
  }

  return { ok: true, pausedUntil };
}
