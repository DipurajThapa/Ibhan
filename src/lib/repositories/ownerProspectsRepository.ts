import { isValidEmail, isValidPhone, normalizePhone, phoneTail10 } from "@/lib/api/validation";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { getDb, inTransaction } from "@/lib/db/client";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";

export const PROSPECT_SOURCES = ["referral", "society_event", "cold_call", "portal", "walk_in"] as const;
export type ProspectSource = (typeof PROSPECT_SOURCES)[number];

export const PROSPECT_STATUSES = ["new", "contacted", "interested", "paused", "not_interested", "converted"] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export const TOUCH_CHANNELS = ["call", "whatsapp", "visit", "email", "event"] as const;
export type TouchChannel = (typeof TOUCH_CHANNELS)[number];

export const TOUCH_OUTCOMES = [
  "no_answer",
  "spoke",
  "interested",
  "meeting_booked",
  "not_interested",
  "asked_not_to_contact",
] as const;
export type TouchOutcome = (typeof TOUCH_OUTCOMES)[number];

export interface OwnerProspect {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  society: string;
  tower: string;
  unitsEstimate: number;
  source: ProspectSource;
  status: ProspectStatus;
  assignedTo: string;
  doNotContact: boolean;
  doNotContactReason: string;
  notes: string;
  leadId: number | null;
  touchCount: number;
  lastTouchAt: string;
  nextTouchAt: string;
  createdAt: string;
}

export interface ProspectTouch {
  id: number;
  prospectId: number;
  channel: TouchChannel;
  outcome: TouchOutcome;
  notes: string;
  nextTouchAt: string;
  actor: string;
  createdAt: string;
}

export interface SocietyOutreachRow {
  society: string;
  prospects: number;
  touches: number;
  leads: number;
  signedMandates: number;
  doNotContact: number;
  /** Converted prospects as a share of prospects, 0 to 100. */
  prospectToLeadPct: number;
  /** Signed mandates as a share of converted leads, 0 to 100. */
  leadToMandatePct: number;
}

type Result<T> = ({ ok: true } & T) | { ok: false; status: number; error: string };

const POSITIVE_OUTCOMES: ReadonlySet<TouchOutcome> = new Set(["interested", "meeting_booked"]);

function mapProspect(row: Record<string, unknown>): OwnerProspect {
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email || ""),
    society: String(row.society),
    tower: String(row.tower || ""),
    unitsEstimate: Number(row.units_estimate || 1),
    source: String(row.source) as ProspectSource,
    status: String(row.status) as ProspectStatus,
    assignedTo: String(row.assigned_to || ""),
    doNotContact: Number(row.do_not_contact) === 1,
    doNotContactReason: String(row.do_not_contact_reason || ""),
    notes: String(row.notes || ""),
    leadId: row.lead_id == null ? null : Number(row.lead_id),
    touchCount: Number(row.touch_count || 0),
    lastTouchAt: String(row.last_touch_at || ""),
    nextTouchAt: String(row.next_touch_at || ""),
    createdAt: String(row.created_at),
  };
}

function mapTouch(row: Record<string, unknown>): ProspectTouch {
  return {
    id: Number(row.id),
    prospectId: Number(row.prospect_id),
    channel: String(row.channel) as TouchChannel,
    outcome: String(row.outcome) as TouchOutcome,
    notes: String(row.notes || ""),
    nextTouchAt: String(row.next_touch_at || ""),
    actor: String(row.actor),
    createdAt: String(row.created_at),
  };
}

const SELECT_PROSPECT = `
  SELECT p.*,
    (SELECT COUNT(*) FROM prospect_touches t WHERE t.prospect_id = p.id) AS touch_count,
    (SELECT MAX(t.created_at) FROM prospect_touches t WHERE t.prospect_id = p.id) AS last_touch_at,
    (SELECT t.next_touch_at FROM prospect_touches t WHERE t.prospect_id = p.id ORDER BY t.id DESC LIMIT 1) AS next_touch_at
  FROM owner_prospects p`;

function windowStartIso(now: Date): string {
  return new Date(now.getTime() - BUSINESS_RULES.outreach.touchWindowDays * 86_400_000).toISOString();
}

/** Touches in the cadence window, oldest first, so the caller can say when the next one is allowed. */
function touchesInWindow(prospectId: number, now: Date): string[] {
  const rows = getDb()
    .prepare(
      "SELECT created_at FROM prospect_touches WHERE prospect_id = ? AND created_at >= ? ORDER BY created_at ASC"
    )
    .all(prospectId, windowStartIso(now)) as Array<{ created_at: string }>;
  return rows.map((r) => r.created_at);
}

export const ownerProspectsRepository = {
  get(id: number): OwnerProspect | null {
    const row = getDb().prepare(`${SELECT_PROSPECT} WHERE p.id = ?`).get(id) as Record<string, unknown> | undefined;
    return row ? mapProspect(row) : null;
  },

  list(filter: { society?: string; status?: string } = {}): OwnerProspect[] {
    const where: string[] = [];
    const args: string[] = [];
    if (filter.society) {
      where.push("LOWER(p.society) = LOWER(?)");
      args.push(filter.society.trim());
    }
    if (filter.status && (PROSPECT_STATUSES as readonly string[]).includes(filter.status)) {
      where.push("p.status = ?");
      args.push(filter.status);
    }
    const rows = getDb()
      .prepare(`${SELECT_PROSPECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY p.id DESC LIMIT 500`)
      .all(...args) as Array<Record<string, unknown>>;
    return rows.map(mapProspect);
  },

  listTouches(prospectId: number): ProspectTouch[] {
    const rows = getDb()
      .prepare("SELECT * FROM prospect_touches WHERE prospect_id = ? ORDER BY id DESC")
      .all(prospectId) as Array<Record<string, unknown>>;
    return rows.map(mapTouch);
  },

  create(
    input: {
      fullName: string;
      phone: string;
      email?: string;
      society: string;
      tower?: string;
      unitsEstimate?: number;
      source: string;
      assignedTo?: string;
      notes?: string;
    },
    actor: string
  ): Result<{ prospect: OwnerProspect }> {
    const fullName = input.fullName.trim();
    const phone = normalizePhone(input.phone || "");
    const email = (input.email || "").trim().toLowerCase();
    const society = input.society.trim();
    const units = Math.trunc(Number(input.unitsEstimate ?? 1));
    if (fullName.length < 2) return { ok: false, status: 400, error: "Owner name is required." };
    if (!isValidPhone(phone)) return { ok: false, status: 400, error: "A valid phone number is required." };
    if (email && !isValidEmail(email)) return { ok: false, status: 400, error: "Email is not valid." };
    if (society.length < 2) return { ok: false, status: 400, error: "Society is required." };
    if (!(PROSPECT_SOURCES as readonly string[]).includes(input.source)) {
      return { ok: false, status: 400, error: `Source must be one of: ${PROSPECT_SOURCES.join(", ")}.` };
    }
    if (!Number.isInteger(units) || units < 1 || units > 200) {
      return { ok: false, status: 400, error: "Estimated flats must be between 1 and 200." };
    }
    const tail = phoneTail10(phone);
    const db = getDb();
    const existing = db.prepare("SELECT id FROM owner_prospects WHERE phone_tail = ?").get(tail) as
      | { id: number }
      | undefined;
    if (existing) {
      return { ok: false, status: 409, error: `This phone number is already prospect #${existing.id}.` };
    }
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO owner_prospects (
          full_name, phone, phone_tail, email, society, tower, units_estimate, source,
          status, assigned_to, notes, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?)`
      )
      .run(
        fullName.slice(0, 120),
        phone,
        tail,
        email,
        society.slice(0, 120),
        (input.tower || "").trim().slice(0, 40),
        units,
        input.source,
        (input.assignedTo || "").trim().slice(0, 120),
        (input.notes || "").trim().slice(0, 2000),
        actor,
        now,
        now
      );
    return { ok: true, prospect: this.get(Number(info.lastInsertRowid))! };
  },

  update(
    id: number,
    patch: { assignedTo?: string; doNotContact?: boolean; doNotContactReason?: string; status?: string; notes?: string }
  ): Result<{ prospect: OwnerProspect }> {
    const prospect = this.get(id);
    if (!prospect) return { ok: false, status: 404, error: "Prospect not found." };
    const db = getDb();
    const now = new Date().toISOString();
    if (patch.doNotContact === true) {
      const reason = (patch.doNotContactReason || "").trim();
      if (reason.length < 3) {
        return { ok: false, status: 400, error: "Say why the owner should not be contacted." };
      }
      db.prepare(
        "UPDATE owner_prospects SET do_not_contact = 1, do_not_contact_reason = ?, status = CASE WHEN status = 'converted' THEN status ELSE 'not_interested' END, updated_at = ? WHERE id = ?"
      ).run(reason.slice(0, 300), now, id);
    } else if (patch.doNotContact === false) {
      // Lifting a do-not-contact flag is allowed only when the owner asks to be contacted again.
      const reason = (patch.doNotContactReason || "").trim();
      if (reason.length < 3) {
        return { ok: false, status: 400, error: "Record how the owner asked to be contacted again." };
      }
      db.prepare(
        "UPDATE owner_prospects SET do_not_contact = 0, do_not_contact_reason = ?, status = CASE WHEN status = 'converted' THEN status ELSE 'contacted' END, updated_at = ? WHERE id = ?"
      ).run(`Contact allowed again: ${reason.slice(0, 280)}`, now, id);
    }
    if (patch.status !== undefined) {
      // Staff may only close a prospect by hand; converted and paused are set by the rules below.
      if (patch.status !== "not_interested") {
        return { ok: false, status: 400, error: "Only not_interested can be set by hand." };
      }
      if (prospect.status === "converted") {
        return { ok: false, status: 409, error: "A converted prospect is followed up from its lead." };
      }
      db.prepare("UPDATE owner_prospects SET status = 'not_interested', updated_at = ? WHERE id = ?").run(now, id);
    }
    if (patch.assignedTo !== undefined) {
      db.prepare("UPDATE owner_prospects SET assigned_to = ?, updated_at = ? WHERE id = ?").run(
        patch.assignedTo.trim().slice(0, 120),
        now,
        id
      );
    }
    if (patch.notes !== undefined) {
      db.prepare("UPDATE owner_prospects SET notes = ?, updated_at = ? WHERE id = ?").run(
        patch.notes.trim().slice(0, 2000),
        now,
        id
      );
    }
    return { ok: true, prospect: this.get(id)! };
  },

  addTouch(
    prospectId: number,
    input: { channel: string; outcome: string; notes?: string; nextTouchAt?: string },
    actor: string,
    now: Date = new Date()
  ): Result<{ touch: ProspectTouch; prospect: OwnerProspect }> {
    const prospect = this.get(prospectId);
    if (!prospect) return { ok: false, status: 404, error: "Prospect not found." };
    if (prospect.doNotContact) {
      return { ok: false, status: 409, error: "This owner asked not to be contacted. No touch can be logged." };
    }
    if (prospect.status === "converted") {
      return { ok: false, status: 409, error: "This prospect is now a lead. Follow up from the lead." };
    }
    if (!(TOUCH_CHANNELS as readonly string[]).includes(input.channel)) {
      return { ok: false, status: 400, error: `Channel must be one of: ${TOUCH_CHANNELS.join(", ")}.` };
    }
    if (!(TOUCH_OUTCOMES as readonly string[]).includes(input.outcome)) {
      return { ok: false, status: 400, error: `Outcome must be one of: ${TOUCH_OUTCOMES.join(", ")}.` };
    }
    let nextTouchAt = "";
    if (input.nextTouchAt) {
      const parsed = new Date(input.nextTouchAt);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() < now.getTime() - 86_400_000) {
        return { ok: false, status: 400, error: "Next touch date must be today or later." };
      }
      nextTouchAt = parsed.toISOString();
    }
    const outcome = input.outcome as TouchOutcome;
    const { maxTouchesInWindow, touchWindowDays } = BUSINESS_RULES.outreach;
    const recent = touchesInWindow(prospectId, now);
    // An owner who has shown interest is no longer cold outreach, so the cadence cap does not apply.
    if (prospect.status !== "interested" && recent.length >= maxTouchesInWindow) {
      const allowedFrom = new Date(
        new Date(recent[recent.length - maxTouchesInWindow]).getTime() + touchWindowDays * 86_400_000
      );
      return {
        ok: false,
        status: 409,
        error: `Paused: ${maxTouchesInWindow} touches in ${touchWindowDays} days. Next touch allowed from ${allowedFrom.toISOString().slice(0, 10)}.`,
      };
    }

    const nowIso = now.toISOString();
    const touchId = inTransaction(() => {
      const db = getDb();
      const info = db
        .prepare(
          `INSERT INTO prospect_touches (prospect_id, channel, outcome, notes, next_touch_at, actor, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(prospectId, input.channel, outcome, (input.notes || "").trim().slice(0, 2000), nextTouchAt, actor, nowIso);

      let status: ProspectStatus;
      if (outcome === "asked_not_to_contact") {
        db.prepare(
          "UPDATE owner_prospects SET do_not_contact = 1, do_not_contact_reason = 'Owner asked not to be contacted', updated_at = ? WHERE id = ?"
        ).run(nowIso, prospectId);
        status = "not_interested";
      } else if (outcome === "not_interested") {
        status = "not_interested";
      } else if (POSITIVE_OUTCOMES.has(outcome) || prospect.status === "interested") {
        status = "interested";
      } else if (recent.length + 1 >= maxTouchesInWindow) {
        status = "paused";
      } else {
        status = "contacted";
      }
      db.prepare("UPDATE owner_prospects SET status = ?, updated_at = ? WHERE id = ?").run(status, nowIso, prospectId);
      return Number(info.lastInsertRowid);
    });
    const touch = mapTouch(
      getDb().prepare("SELECT * FROM prospect_touches WHERE id = ?").get(touchId) as Record<string, unknown>
    );
    return { ok: true, touch, prospect: this.get(prospectId)! };
  },

  /** Hands an interested prospect to the owner pipeline as a CRM lead. */
  convertToLead(prospectId: number, actor: string): Result<{ prospect: OwnerProspect; leadId: number; referenceId: string }> {
    const prospect = this.get(prospectId);
    if (!prospect) return { ok: false, status: 404, error: "Prospect not found." };
    if (prospect.doNotContact) {
      return { ok: false, status: 409, error: "This owner asked not to be contacted." };
    }
    if (prospect.status === "converted" || prospect.leadId) {
      return { ok: false, status: 409, error: "This prospect is already a lead." };
    }
    if (prospect.status !== "interested") {
      return {
        ok: false,
        status: 409,
        error: "Log a touch with the outcome interested or meeting_booked before converting.",
      };
    }
    const result = captureAndAutomateLead({
      leadType: "owner_consultation",
      sourcePage: `outreach:${prospect.source}`,
      fullName: prospect.fullName,
      phone: prospect.phone,
      email: prospect.email,
      locality: prospect.society,
      notes: [
        `From owner outreach (prospect #${prospect.id}, logged by ${actor}).`,
        prospect.tower ? `Tower ${prospect.tower}.` : "",
        `About ${prospect.unitsEstimate} flat(s).`,
        prospect.notes,
      ]
        .filter(Boolean)
        .join(" "),
      metadata: { prospectId: prospect.id, society: prospect.society, unitsEstimate: prospect.unitsEstimate },
    });
    const db = getDb();
    const lead = db.prepare("SELECT id FROM crm_leads WHERE reference_id = ?").get(result.referenceId) as
      | { id: number }
      | undefined;
    if (!lead) return { ok: false, status: 500, error: "Lead was not saved." };
    db.prepare("UPDATE owner_prospects SET status = 'converted', lead_id = ?, updated_at = ? WHERE id = ?").run(
      lead.id,
      new Date().toISOString(),
      prospectId
    );
    return { ok: true, prospect: this.get(prospectId)!, leadId: lead.id, referenceId: result.referenceId };
  },

  /** Funnel per society: prospects, touches, leads and signed mandates. */
  societyReport(): SocietyOutreachRow[] {
    const rows = getDb()
      .prepare(
        `SELECT p.society AS society,
           COUNT(*) AS prospects,
           SUM((SELECT COUNT(*) FROM prospect_touches t WHERE t.prospect_id = p.id)) AS touches,
           SUM(CASE WHEN p.lead_id IS NOT NULL THEN 1 ELSE 0 END) AS leads,
           SUM(CASE WHEN EXISTS (
             SELECT 1 FROM agreements a WHERE a.lead_id = p.lead_id AND a.status = 'signed'
           ) THEN 1 ELSE 0 END) AS signed,
           SUM(p.do_not_contact) AS dnc
         FROM owner_prospects p
         GROUP BY LOWER(p.society)
         ORDER BY prospects DESC, society ASC`
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => {
      const prospects = Number(r.prospects || 0);
      const leads = Number(r.leads || 0);
      const signed = Number(r.signed || 0);
      return {
        society: String(r.society),
        prospects,
        touches: Number(r.touches || 0),
        leads,
        signedMandates: signed,
        doNotContact: Number(r.dnc || 0),
        prospectToLeadPct: prospects ? Math.round((leads / prospects) * 100) : 0,
        leadToMandatePct: leads ? Math.round((signed / leads) * 100) : 0,
      };
    });
  },
};
