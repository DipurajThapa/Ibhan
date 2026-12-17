import { createHmac, timingSafeEqual } from "node:crypto";

const FRAPPE_TIMEOUT_MS = 12_000;

export interface FrappeConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  apiSecret: string;
  syncUser: string;
}

export function getFrappeConfig(): FrappeConfig {
  const enabled = process.env.FRAPPE_CRM_ENABLED?.trim().toLowerCase() === "true";
  const baseUrl = (process.env.FRAPPE_BASE_URL?.trim() || "").replace(/\/+$/, "");
  const apiKey = process.env.FRAPPE_API_KEY?.trim() || "";
  const apiSecret = process.env.FRAPPE_API_SECRET?.trim() || "";
  const syncUser = process.env.FRAPPE_SYNC_USER?.trim() || "ibhan-sync@ibhan.in";
  return {
    enabled: Boolean(enabled && baseUrl && apiKey && apiSecret),
    baseUrl,
    apiKey,
    apiSecret,
    syncUser,
  };
}

export interface FrappeSyncResult {
  ok: boolean;
  mode: "live" | "disabled";
  remoteId?: string;
  error?: string;
}

async function frappeRequest(
  cfg: FrappeConfig,
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data?: Record<string, unknown>; error?: string }> {
  try {
    const response = await fetch(`${cfg.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `token ${cfg.apiKey}:${cfg.apiSecret}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(FRAPPE_TIMEOUT_MS),
    });

    const json = (await response.json().catch(() => ({}))) as {
      data?: Record<string, unknown> | Array<Record<string, unknown>>;
      message?: string;
      exc_type?: string;
    };

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: json.message || json.exc_type || `Frappe HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: (Array.isArray(json.data) ? { items: json.data } : json.data) || {},
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : "Frappe network error",
    };
  }
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Ibhan", lastName: "Enquiry" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

const IBHAN_STAGE_TO_FRAPPE_STATUS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  inspection_scheduled: "Inspection Scheduled",
  proposal_sent: "Proposal Sent",
  won: "Converted",
  lost: "Lost",
};

/**
 * Idempotently creates or updates a Frappe CRM Lead keyed by custom_ibhan_ref_id.
 * Supports partialUpdate=true so consent/stage updates never overwrite existing lead fields.
 */
export async function upsertFrappeLead(
  payload: Record<string, unknown>
): Promise<FrappeSyncResult> {
  const cfg = getFrappeConfig();
  if (!cfg.enabled) {
    return { ok: true, mode: "disabled" };
  }

  const refId = String(payload.referenceId || "").trim();
  if (!refId) {
    return { ok: false, mode: "live", error: "Missing referenceId for Frappe Lead upsert" };
  }

  const isPartial = payload.partialUpdate === true;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://ibhan.in").replace(/\/+$/, "");

  const docBody: Record<string, unknown> = {
    custom_ibhan_ref_id: refId,
  };

  if (!isPartial || typeof payload.fullName === "string") {
    const { firstName, lastName } = splitName(String(payload.fullName || ""));
    docBody.first_name = firstName;
    docBody.last_name = lastName;
  }
  if (!isPartial || typeof payload.phone === "string") {
    docBody.mobile_no = String(payload.phone || "");
  }
  if (!isPartial || typeof payload.email === "string") {
    docBody.email = String(payload.email || "");
  }
  if (!isPartial) {
    docBody.source = String(payload.utmSource || payload.sourcePage || "Website");
    docBody.custom_lead_type = String(payload.leadType || "");
    docBody.custom_persona = String(payload.persona || "");
    docBody.custom_lead_score = Number(payload.leadScore || 50);
    docBody.custom_priority = String(payload.priority || "medium");
    docBody.custom_sla_due_at = String(payload.slaDueAt || "");
    docBody.custom_ibhan_admin_url = `${siteUrl}/admin?ref=${encodeURIComponent(refId)}`;
  }
  if (!isPartial || typeof payload.locality === "string") {
    docBody.custom_locality = String(payload.locality || "");
  }
  if (typeof payload.whatsappConsent === "boolean") {
    docBody.custom_whatsapp_consent = payload.whatsappConsent ? 1 : 0;
  } else if (!isPartial) {
    docBody.custom_whatsapp_consent = 0;
  }
  if (typeof payload.doNotContact === "boolean") {
    docBody.custom_do_not_contact = payload.doNotContact ? 1 : 0;
  } else if (!isPartial) {
    docBody.custom_do_not_contact = 0;
  }
  if (typeof payload.stage === "string" && IBHAN_STAGE_TO_FRAPPE_STATUS[payload.stage]) {
    docBody.status = IBHAN_STAGE_TO_FRAPPE_STATUS[payload.stage];
  }
  if (typeof payload.lostReason === "string" && payload.lostReason) {
    docBody.lost_reason = payload.lostReason;
  }
  if (typeof payload.assignedCoordinator === "string" && payload.assignedCoordinator) {
    docBody.custom_ibhan_coordinator = payload.assignedCoordinator;
    if (!payload.assignedCoordinatorEmail && payload.assignedCoordinator.includes("@")) {
      docBody.lead_owner = payload.assignedCoordinator.trim();
    }
  }
  if (payload.assignedCoordinatorEmail) {
    docBody.lead_owner = String(payload.assignedCoordinatorEmail);
  }

  const filters = encodeURIComponent(JSON.stringify([["custom_ibhan_ref_id", "=", refId]]));
  const existing = await frappeRequest(
    cfg,
    "GET",
    `/api/resource/CRM%20Lead?filters=${filters}&fields=["name"]&limit_page_length=1`
  );

  if (!existing.ok) {
    return { ok: false, mode: "live", error: existing.error };
  }

  const items = (existing.data?.items as Array<{ name?: string }> | undefined) || [];
  const existingName = items[0]?.name;

  if (existingName) {
    const updated = await frappeRequest(
      cfg,
      "PUT",
      `/api/resource/CRM%20Lead/${encodeURIComponent(existingName)}`,
      docBody
    );
    return updated.ok
      ? { ok: true, mode: "live", remoteId: existingName }
      : { ok: false, mode: "live", error: updated.error };
  }

  if (isPartial) {
    // If lead doesn't exist yet in Frappe and this is only a partial patch, nothing to overwrite
    return { ok: true, mode: "live", remoteId: "" };
  }

  const created = await frappeRequest(cfg, "POST", "/api/resource/CRM%20Lead", docBody);
  if (!created.ok) {
    return { ok: false, mode: "live", error: created.error };
  }

  return {
    ok: true,
    mode: "live",
    remoteId: String(created.data?.name || ""),
  };
}

export async function createFrappeCallLog(
  payload: Record<string, unknown>
): Promise<FrappeSyncResult> {
  const cfg = getFrappeConfig();
  if (!cfg.enabled) return { ok: true, mode: "disabled" };

  const res = await frappeRequest(cfg, "POST", "/api/resource/CRM%20Call%20Log", {
    id: String(payload.callSid || `IBH-CALL-${Date.now()}`),
    from: String(payload.from || ""),
    to: String(payload.to || ""),
    type: String(payload.direction || "Incoming"),
    status: String(payload.status || "Completed"),
    duration: Number(payload.durationSec || 0),
    note: String(payload.summary || "").slice(0, 2000),
  });

  return res.ok
    ? { ok: true, mode: "live", remoteId: String(res.data?.name || "") }
    : { ok: false, mode: "live", error: res.error };
}

export async function createFrappeNote(
  payload: Record<string, unknown>
): Promise<FrappeSyncResult> {
  const cfg = getFrappeConfig();
  if (!cfg.enabled) return { ok: true, mode: "disabled" };

  const res = await frappeRequest(cfg, "POST", "/api/resource/CRM%20Note", {
    title: String(payload.title || "Ibhan Activity").slice(0, 140),
    content: String(payload.content || "").slice(0, 4000),
    reference_doctype: String(payload.referenceDoctype || "CRM Lead"),
    reference_docname: String(payload.referenceDocname || ""),
  });

  return res.ok
    ? { ok: true, mode: "live", remoteId: String(res.data?.name || "") }
    : { ok: false, mode: "live", error: res.error };
}

/**
 * Verifies Frappe's X-Frappe-Webhook-Signature (base64 HMAC-SHA256 of raw body).
 */
export function verifyFrappeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.FRAPPE_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}
