import { randomBytes } from "node:crypto";
import { SITE_CONFIG } from "@/config/site";
import {
  bookChatVisit,
  captureChatLead,
  getAvailableVisitSlots,
  redactSensitiveText,
  requestHumanHandoff,
  searchVerifiedListings,
  type PublicListingCard,
} from "@/lib/ai/ibhanTools";
import { isValidPhone, normalizePhone } from "@/lib/api/validation";
import type { LeadType } from "@/lib/crm/types";
import { getDb } from "@/lib/db/client";

export interface ChatTurnInput {
  sessionId?: string;
  channel?: "web" | "whatsapp" | "voice";
  message: string;
  visitorPhone?: string;
  visitorName?: string;
}

export interface ChatTurnResult {
  ok: true;
  sessionId: string;
  reply: string;
  mode: "gemini" | "grounded_fallback" | "human_paused";
  listings?: PublicListingCard[];
  leadRef?: string;
  handoffRequested?: boolean;
}

const SYSTEM_INSTRUCTION = `You are the 24/7 AI Concierge for Ibhan Property Management in Joka, Kolkata (serving Godrej Se7en, DTC Southern Heights, PS The 102, IIM Joka & Diamond Park).
You support English, Bengali, and Hindi (including Hinglish/Benglish). Reply in the user's language.

STRICT BUSINESS & PRIVACY GUARDRAILS:
1. Always be transparent that you are Ibhan's AI assistant; a human Joka coordinator replies within 2 working hours (Mon-Sat, 9:30 am - 6:30 pm IST).
2. NEVER invent rental prices, availability, or societies. ALWAYS call search_verified_listings for rental queries.
3. NEVER disclose exact flat/unit/tower numbers, owner names, owner phone numbers, or internal notes.
4. NEVER issue UPI payment links, bank account numbers, custom repair quotes, or legal/tax advice.
5. For existing owners or tenants asking about private account details, direct them to /owner or /tenant-support.
6. Keep responses concise, helpful, and focused on next actions (shortlisting verified flats, capturing name+phone for a coordinator callback, or booking a Monday-Saturday IST visit).`;

const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "search_verified_listings",
        description: "Search verified, published rental apartments in Joka managed by Ibhan.",
        parameters: {
          type: "OBJECT",
          properties: {
            locality: { type: "STRING", description: "Society or locality name (e.g., Godrej Se7en, DTC Southern Heights, PS The 102, Joka)" },
            configuration: { type: "STRING", description: "e.g., 2 BHK, 3 BHK" },
            maxRent: { type: "NUMBER", description: "Maximum monthly rent in INR" },
            furnishing: { type: "STRING", description: "unfurnished, semi-furnished, or fully-furnished" },
          },
        },
      },
      {
        name: "get_available_visit_slots",
        description: "Check available Monday-Saturday IST appointment slots for a YYYY-MM-DD date.",
        parameters: {
          type: "OBJECT",
          properties: {
            date: { type: "STRING", description: "Date in YYYY-MM-DD format" },
          },
          required: ["date"],
        },
      },
      {
        name: "capture_qualified_lead",
        description: "Save a prospective owner or tenant enquiry into Ibhan CRM once they provide name and 10-digit phone.",
        parameters: {
          type: "OBJECT",
          properties: {
            fullName: { type: "STRING" },
            phone: { type: "STRING" },
            email: { type: "STRING" },
            locality: { type: "STRING" },
            leadType: {
              type: "STRING",
              description: "One of: vacant_care_assessment, rental_assessment, rental_enquiry, nri_consultation, owner_consultation, maintenance_estimate, owner_enquiry",
            },
            ownerLocation: { type: "STRING", description: "kolkata, other-india, or nri" },
            whatsappConsent: { type: "BOOLEAN" },
            notes: { type: "STRING" },
          },
          required: ["fullName", "phone"],
        },
      },
      {
        name: "book_property_visit",
        description: "Book a Monday-Saturday IST property visit or owner consultation.",
        parameters: {
          type: "OBJECT",
          properties: {
            fullName: { type: "STRING" },
            phone: { type: "STRING" },
            email: { type: "STRING" },
            locality: { type: "STRING" },
            listingSlug: { type: "STRING" },
            scheduledDate: { type: "STRING", description: "YYYY-MM-DD" },
            timeSlot: { type: "STRING", description: "Exact slot string from get_available_visit_slots" },
            notes: { type: "STRING" },
          },
          required: ["fullName", "phone", "locality", "scheduledDate", "timeSlot"],
        },
      },
      {
        name: "request_human_handoff",
        description: "Escalate conversation to a human Joka coordinator and pause AI auto-replies.",
        parameters: {
          type: "OBJECT",
          properties: {
            reason: { type: "STRING" },
            summary: { type: "STRING" },
          },
          required: ["reason", "summary"],
        },
      },
    ],
  },
];

function ensureSession(input: ChatTurnInput): {
  sessionId: string;
  aiPausedUntil: string;
} {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const channel = input.channel || "web";
  const requestedId = (input.sessionId || "").trim();

  // Channel isolation: web callers may NEVER access or mint wa_* / voice_* session IDs
  const allowedToLookup =
    requestedId.length > 0 &&
    (channel !== "web" || (!requestedId.startsWith("wa_") && !requestedId.startsWith("voice_")));

  if (allowedToLookup) {
    const existing = db
      .prepare("SELECT id, channel, ai_paused_until FROM ai_chat_sessions WHERE id = ? LIMIT 1")
      .get(requestedId) as { id?: string; channel?: string; ai_paused_until?: string } | undefined;
    if (existing?.id && existing.channel === channel) {
      db.prepare("UPDATE ai_chat_sessions SET updated_at = ? WHERE id = ?").run(nowIso, existing.id);
      return {
        sessionId: existing.id,
        aiPausedUntil: String(existing.ai_paused_until || ""),
      };
    }
  }

  // Web channel sessions are strictly server-generated random tokens to prevent session fixation
  const newId =
    channel !== "web" && requestedId && /^[a-zA-Z0-9_-]{6,64}$/.test(requestedId)
      ? requestedId
      : `chat_${randomBytes(16).toString("hex")}`;

  db.prepare(
    `INSERT OR IGNORE INTO ai_chat_sessions (
       id, channel, visitor_name, visitor_phone, visitor_email, language,
       handoff_requested, handoff_reason, ai_paused_until, created_at, updated_at
     ) VALUES (?, ?, ?, ?, '', 'en', 0, '', '', ?, ?)`
  ).run(
    newId,
    channel,
    redactSensitiveText(input.visitorName || "").slice(0, 120),
    isValidPhone(normalizePhone(input.visitorPhone || ""))
      ? normalizePhone(input.visitorPhone || "").slice(0, 40)
      : "",
    nowIso,
    nowIso
  );

  return { sessionId: newId, aiPausedUntil: "" };
}

function logMessage(
  sessionId: string,
  role: "user" | "assistant",
  content: string,
  toolCalls: string[] = []
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO ai_chat_messages (session_id, role, content, tool_calls_json, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    role,
    redactSensitiveText(content).slice(0, 4000),
    JSON.stringify(toolCalls),
    new Date().toISOString()
  );
}

function getRecentHistory(sessionId: string): Array<{ role: string; content: string }> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT role, content FROM ai_chat_messages
       WHERE session_id = ?
       ORDER BY id DESC LIMIT 10`
    )
    .all(sessionId);
  return rows.reverse().map((r) => ({ role: String(r.role), content: String(r.content) }));
}

function runGroundedFallback(
  sessionId: string,
  channel: "web" | "whatsapp" | "voice",
  message: string,
  visitorPhone?: string,
  visitorName?: string
): { reply: string; listings?: PublicListingCard[]; leadRef?: string; handoffRequested?: boolean; toolCalls: string[] } {
  const lower = message.toLowerCase();
  const toolCalls: string[] = [];

  // Redact Aadhaar/PAN/OTPs BEFORE scanning for phone numbers so Aadhaar is never captured as a phone
  const redactedForScan = redactSensitiveText(message);
  const phoneCandidates = redactedForScan.match(/(?:\+?\d[\d\s().-]{8,16}\d)/g) || [];
  const validCandidate = phoneCandidates
    .map((c) => normalizePhone(c))
    .find((c) => isValidPhone(c));

  if (validCandidate) {
    const phone = validCandidate;
    const isNri = /\b(nri|abroad|us|uk|dubai|uae|singapore|overseas)\b/i.test(lower);
    const isRental = /\b(rent|bhk|flat|tenant|visit)\b/i.test(lower);
    const leadType: LeadType = isNri
      ? "nri_consultation"
      : isRental
        ? "rental_enquiry"
        : "owner_enquiry";
    const captured = captureChatLead({
      fullName: visitorName || "Website Chat Visitor",
      phone,
      locality: lower.includes("godrej")
        ? "Godrej Se7en, Joka"
        : lower.includes("dtc")
          ? "DTC Southern Heights, Joka"
          : lower.includes("102")
            ? "PS The 102, Joka"
            : "Joka Residential Areas",
      leadType,
      ownerLocation: isNri ? "nri" : undefined,
      whatsappConsent: channel === "whatsapp",
      notes: redactedForScan,
      channel,
      sessionId,
    });
    toolCalls.push("capture_qualified_lead");
    if (captured.ok) {
      return {
        reply: `Thank you! I've logged your enquiry under reference **${captured.referenceId}** and routed it to **${captured.assignedCoordinator}**. Our Joka team replies within 2 working hours (${SITE_CONFIG.officeHours}).`,
        leadRef: captured.referenceId,
        toolCalls,
      };
    }
  }

  if (/\b(human|agent|coordinator|call me|speak to someone|talk to)\b/i.test(lower)) {
    requestHumanHandoff({
      sessionId,
      reason: "User requested human coordinator",
      summary: `User asked: ${message}`,
    });
    toolCalls.push("request_human_handoff");
    return {
      reply: `I've flagged your conversation for our Joka coordinator desk (${SITE_CONFIG.officeHours}). Share your name and phone number if you haven't already, or call us at ${SITE_CONFIG.contactPhone}.`,
      handoffRequested: true,
      toolCalls,
    };
  }

  if (/\b(rent|rental|bhk|flat|apartment|listing|available|godrej|dtc|102)\b/i.test(lower)) {
    const bhkMatch = lower.match(/\b([1-4])\s*bhk\b/i);
    const budgetMatch = lower.match(/(?:under|below|max|₹|rs\.?)\s*(\d{4,6})/i);
    const locality = lower.includes("godrej")
      ? "Godrej Se7en"
      : lower.includes("dtc")
        ? "DTC Southern Heights"
        : lower.includes("102")
          ? "PS The 102"
          : undefined;
    const listings = searchVerifiedListings({
      locality,
      configuration: bhkMatch ? `${bhkMatch[1]} BHK` : undefined,
      maxRent: budgetMatch ? Number(budgetMatch[1]) : undefined,
    });
    toolCalls.push("search_verified_listings");

    if (listings.length > 0) {
      const summary = listings
        .map((l) => `• ${l.title} (${l.society}) — ₹${l.monthlyRent.toLocaleString("en-IN")}/mo`)
        .join("\n");
      return {
        reply: `Here are our current verified rental listings in Joka:\n${summary}\n\nShare your preferred date or phone number and I can help schedule a guided visit.`,
        listings,
        toolCalls,
      };
    }
    return {
      reply: `I don't see an exact published match for those filters right now, but new Joka apartments come up regularly. Share your name, phone, and preferred move-in window so our Joka Rentals Team can shortlist upcoming verified flats for you.`,
      toolCalls,
    };
  }

  if (/\b(nri|owner|vacant|manage|management|inspection|care|maintain)\b/i.test(lower)) {
    return {
      reply: `Ibhan Property Management looks after vacant flats, NRI-owned homes, rental placement, and periodic inspections across Godrej Se7en, DTC Southern Heights, PS The 102, and Diamond Park in Joka. Share your society, flat configuration, and phone number (or email) and our senior coordinator will reach out within 2 working hours.`,
      toolCalls,
    };
  }

  if (/\b(visit|slot|appointment|schedule|tour)\b/i.test(lower)) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (tomorrow.getUTCDay() === 0) tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const dateStr = tomorrow.toISOString().slice(0, 10);
    const slots = getAvailableVisitSlots(dateStr);
    toolCalls.push("get_available_visit_slots");
    return {
      reply: `We host guided visits Monday to Saturday (IST). Open slots for ${dateStr}: ${
        slots.availableSlots.length > 0 ? slots.availableSlots.join(", ") : "Please check another date"
      }. Share your name, phone number, and preferred slot to request a booking.`,
      toolCalls,
    };
  }

  if (/\b(repair|leak|plumb|electric|tenant portal|owner portal|statement|login)\b/i.test(lower)) {
    return {
      reply: `For existing residents and property owners, please sign in directly at /tenant-support (for repair requests) or /owner (for inspection reports, quote approvals, and monthly statements) so your private property records stay protected.`,
      toolCalls,
    };
  }

  return {
    reply: `Hello! I'm Ibhan Property Management's 24/7 AI assistant for Joka, Kolkata. I can help you:\n• Search verified rental flats (Godrej Se7en, DTC Southern Heights, PS The 102)\n• Explore NRI & vacant flat property management\n• Check guided visit slots or connect you with a Joka coordinator\n\nHow can I help today?`,
    toolCalls,
  };
}

async function runGeminiWithTools(
  apiKey: string,
  sessionId: string,
  channel: "web" | "whatsapp" | "voice",
  history: Array<{ role: string; content: string }>,
  visitorPhone?: string,
  visitorName?: string
): Promise<{ reply: string; listings?: PublicListingCard[]; leadRef?: string; handoffRequested?: boolean; toolCalls: string[] } | null> {
  const model = process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents: Array<Record<string, unknown>> = history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  let foundListings: PublicListingCard[] | undefined;
  let capturedLeadRef: string | undefined;
  let handoffRequested = false;
  const toolCalls: string[] = [];

  for (let round = 0; round < 3; round++) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        tools: GEMINI_TOOLS,
        generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);

    if (!response || !response.ok) return null;

    const data = (await response.json().catch(() => null)) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
    } | null;

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const fnCall = parts.find((p) => p.functionCall)?.functionCall;

    if (!fnCall) {
      const text = parts.map((p) => p.text || "").join("").trim();
      return text
        ? {
            reply: text,
            listings: foundListings,
            leadRef: capturedLeadRef,
            handoffRequested,
            toolCalls,
          }
        : null;
    }

    toolCalls.push(fnCall.name);
    const args = fnCall.args || {};
    let toolResult: unknown = { ok: false, error: "Unknown tool" };

    if (fnCall.name === "search_verified_listings") {
      foundListings = searchVerifiedListings({
        locality: typeof args.locality === "string" ? args.locality : undefined,
        configuration: typeof args.configuration === "string" ? args.configuration : undefined,
        maxRent: typeof args.maxRent === "number" ? args.maxRent : undefined,
        furnishing: typeof args.furnishing === "string" ? args.furnishing : undefined,
      });
      toolResult = { listings: foundListings };
    } else if (fnCall.name === "get_available_visit_slots") {
      toolResult = getAvailableVisitSlots(String(args.date || ""));
    } else if (fnCall.name === "capture_qualified_lead") {
      const res = captureChatLead({
        fullName: String(args.fullName || visitorName || ""),
        phone: String(args.phone || visitorPhone || ""),
        email: typeof args.email === "string" ? args.email : undefined,
        locality: typeof args.locality === "string" ? args.locality : undefined,
        leadType: typeof args.leadType === "string" ? (args.leadType as LeadType) : undefined,
        ownerLocation: typeof args.ownerLocation === "string" ? args.ownerLocation : undefined,
        whatsappConsent: Boolean(args.whatsappConsent),
        notes: typeof args.notes === "string" ? args.notes : undefined,
        channel,
        sessionId,
      });
      if (res.referenceId) capturedLeadRef = res.referenceId;
      toolResult = res;
    } else if (fnCall.name === "book_property_visit") {
      toolResult = bookChatVisit({
        fullName: String(args.fullName || visitorName || ""),
        phone: String(args.phone || visitorPhone || ""),
        email: typeof args.email === "string" ? args.email : undefined,
        locality: String(args.locality || "Joka Residential Areas"),
        listingSlug: typeof args.listingSlug === "string" ? args.listingSlug : undefined,
        scheduledDate: String(args.scheduledDate || ""),
        timeSlot: String(args.timeSlot || ""),
        notes: typeof args.notes === "string" ? args.notes : undefined,
      });
    } else if (fnCall.name === "request_human_handoff") {
      handoffRequested = true;
      toolResult = requestHumanHandoff({
        sessionId,
        reason: String(args.reason || "User requested coordinator"),
        summary: String(args.summary || ""),
      });
    }

    contents.push({ role: "model", parts: [{ functionCall: fnCall }] });
    contents.push({
      role: "user",
      parts: [{ functionResponse: { name: fnCall.name, response: toolResult } }],
    });
  }

  return null;
}

export async function handleChatTurn(input: ChatTurnInput): Promise<ChatTurnResult> {
  const channel = input.channel || "web";
  const cleanMessage = input.message.trim().slice(0, 1200);
  const { sessionId, aiPausedUntil } = ensureSession(input);

  logMessage(sessionId, "user", cleanMessage);

  // Respect human coordinator takeover lock so AI never talks over staff
  if (aiPausedUntil && Date.parse(aiPausedUntil) > Date.now()) {
    const reply = `Your conversation is currently assigned to a Joka coordinator who will reply shortly (${SITE_CONFIG.officeHours}).`;
    logMessage(sessionId, "assistant", reply);
    return { ok: true, sessionId, reply, mode: "human_paused", handoffRequested: true };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const history = getRecentHistory(sessionId);
    const aiResult = await runGeminiWithTools(
      apiKey,
      sessionId,
      channel,
      history,
      input.visitorPhone,
      input.visitorName
    );
    if (aiResult) {
      logMessage(sessionId, "assistant", aiResult.reply, aiResult.toolCalls);
      return {
        ok: true,
        sessionId,
        reply: aiResult.reply,
        mode: "gemini",
        listings: aiResult.listings,
        leadRef: aiResult.leadRef,
        handoffRequested: aiResult.handoffRequested,
      };
    }
  }

  const fallback = runGroundedFallback(
    sessionId,
    channel,
    cleanMessage,
    input.visitorPhone,
    input.visitorName
  );
  logMessage(sessionId, "assistant", fallback.reply, fallback.toolCalls);
  return {
    ok: true,
    sessionId,
    reply: fallback.reply,
    mode: "grounded_fallback",
    listings: fallback.listings,
    leadRef: fallback.leadRef,
    handoffRequested: fallback.handoffRequested,
  };
}
