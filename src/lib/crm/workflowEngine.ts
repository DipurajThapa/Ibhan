import { buildWhatsAppUrl } from "@/config/site";
import {
  generateReferenceId,
  locationFromPhone,
  NOT_ASKED,
  phoneTail10,
  sqlPhoneTail10,
} from "@/lib/api/validation";
import {
  LEAD_STAGES,
  LEAD_TYPE_LABELS,
  type CrmFollowUpTask,
  type CrmLeadActivity,
  type CrmLeadDetail,
  type CrmLeadRecord,
  type CrmPipelineSummary,
  type LeadCreateInput,
  type LeadPersona,
  type LeadPriority,
  type LeadStage,
  type LeadType,
  type LeadWorkflowResult,
  type TaskStatus,
} from "@/lib/crm/types";
import { enqueueAutomationJob } from "@/lib/automation/jobRunner";
import { buildEnquiryAckEmail } from "@/lib/notifications/email";
import { agentsRepository } from "@/lib/repositories/agentsRepository";
import { getDb, inTransaction } from "@/lib/db/client";
import { syncFormsFromLead } from "@/lib/crm/statusSync";
import { addWorkingHoursIso } from "@/lib/crm/workingHours";
import { enqueueCrmSync } from "@/lib/integrations/crmOutbox";
import { BUSINESS_RULES } from "@/lib/rules/businessRules";
import { mirrorToWebhook } from "@/lib/submissions/webhook";

// Every page promises a reply in 2 working hours, so the score only sorts the queue.
const REPLY_HOURS = BUSINESS_RULES.sla.firstResponseWorkingHours;
const CLOSED_NEXT_ACTION = "Closed — no further action";

function parseJsonRecord(raw: unknown): Record<string, string> {
  try {
    const parsed = JSON.parse(String(raw || "{}"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).map(([k, v]) => [String(k), String(v ?? "")])
    );
  } catch {
    return {};
  }
}

function inferPersona(input: LeadCreateInput): LeadPersona {
  if (input.persona) return input.persona;
  if (input.leadType === "rental_enquiry" || input.leadType === "property_visit") {
    return "prospective_tenant";
  }
  if (input.ownerLocation === "nri") return "nri_owner";
  if (input.leadType === "rental_assessment") return "landlord";
  if (input.leadType === "maintenance_estimate") return "maintenance_owner";
  return "vacant_investor";
}

export function computeLeadScore(input: LeadCreateInput): {
  score: number;
  priority: LeadPriority;
  slaHours: number;
  persona: LeadPersona;
} {
  let score = 15;
  const loc = input.locality.toLowerCase();
  if (
    loc.includes("godrej") ||
    loc.includes("dtc") ||
    loc.includes("102")
  ) {
    score += 25;
  } else if (loc.includes("joka") || loc.includes("diamond park")) {
    score += 18;
  }

  if (
    input.leadType === "vacant_care_assessment" ||
    input.leadType === "rental_assessment" ||
    input.leadType === "nri_consultation" ||
    input.leadType === "owner_consultation" ||
    input.leadType === "property_visit" ||
    input.leadType === "owner_enquiry"
  ) {
    score += 30;
  } else if (input.leadType === "rental_enquiry") {
    score += 25;
  } else if (input.leadType === "maintenance_estimate") {
    score += input.urgency === "urgent" ? 40 : 25;
  } else if (input.leadType === "quick_callback") {
    score += 20;
  } else {
    score += 15;
  }

  if (input.ownerLocation === "nri") {
    score += 20;
  } else if (input.ownerLocation === "other-india") {
    score += 15;
  } else {
    score += 5;
  }

  if (input.email && input.email.includes("@")) score += 10;

  // Intent-based rental lead qualification signals
  const meta = input.metadata || {};
  if (input.leadType === "rental_enquiry" || input.leadType === "property_visit") {
    const budget = Number(meta.monthlyBudgetInr || 0);
    if (budget >= 8000) score += 15;
    const moveIn = String(meta.moveInWindow || "");
    if (moveIn === "immediate") score += 20;
    else if (moveIn === "within_30_days") score += 12;
    else if (moveIn === "1_to_2_months") score += 6;
    if (meta.furnishingPref) score += 5;
    if (input.leadType === "property_visit") score += 15;
  }

  score = Math.min(
    BUSINESS_RULES.scoring.maxScore,
    Math.max(BUSINESS_RULES.scoring.minScore, score)
  );

  const priority: LeadPriority =
    score >= BUSINESS_RULES.scoring.highPriorityThreshold
      ? "high"
      : score >= BUSINESS_RULES.scoring.mediumPriorityThreshold
        ? "medium"
        : "standard";

  return {
    score,
    priority,
    slaHours: REPLY_HOURS,
    persona: inferPersona(input),
  };
}

export function routeLeadCoordinator(
  input: LeadCreateInput,
  priority: LeadPriority
): string {
  if (input.leadType === "maintenance_estimate") {
    return "Joka Repairs Team";
  }
  if (
    input.leadType === "rental_assessment" ||
    input.leadType === "rental_enquiry" ||
    input.leadType === "property_visit"
  ) {
    return "Joka Rentals Team";
  }
  if (
    input.leadType === "nri_consultation" ||
    input.ownerLocation === "nri" ||
    priority === "high"
  ) {
    return "Dipuraj Thapa — Senior Joka Coordinator";
  }
  return "Joka Home Care Team";
}

function recommendServicePlan(input: LeadCreateInput): string {
  switch (input.leadType) {
    case "rental_enquiry":
      return "Rental Shortlist & Guided Property Visits";
    case "property_visit":
      return "Scheduled Guided Property Visit";
    case "rental_assessment":
      return "Full Rental & Tenancy Management (Society NOC, KYC, Move-in Inventory)";
    case "maintenance_estimate":
      return input.urgency === "urgent"
        ? "Urgent Site Inspection & Pre-Approved Repair Execution"
        : "Scheduled Diagnostic Inspection & Written Quote";
    case "nri_consultation":
      return "Remote NRI / Outstation Stewardship Plan";
    case "blog_checklist_lead":
      return "Joka Owner Checklist & Property Walkthrough";
    default:
      return "Scheduled Vacant Flat & Preventive Upkeep Plan";
  }
}

function buildAutomatedTasks(
  input: LeadCreateInput,
  coordinator: string,
  slaHours: number,
  now: Date
): Array<{ title: string; taskType: string; dueAt: string }> {
  const ackDue = addWorkingHoursIso(now, slaHours);
  const nextDayDue = addWorkingHoursIso(now, 24);
  const twoDayDue = addWorkingHoursIso(now, 48);

  const label = LEAD_TYPE_LABELS[input.leadType] || "Owner Enquiry";
  const hasEmail = Boolean(input.email && input.email.includes("@"));
  const ackChannel = input.whatsappConsent
    ? { taskType: "whatsapp_ack", channelLabel: "WhatsApp" }
    : hasEmail
      ? { taskType: "email_ack", channelLabel: "email" }
      : { taskType: "callback_ack", channelLabel: "phone callback" };

  const tasks: Array<{ title: string; taskType: string; dueAt: string }> = [
    {
      title: `Send ${slaHours}-hr ${label} ${ackChannel.channelLabel} acknowledgement to ${input.fullName} (${input.locality})`,
      taskType: ackChannel.taskType,
      dueAt: ackDue,
    },
  ];

  if (
    input.leadType === "vacant_care_assessment" ||
    input.leadType === "nri_consultation" ||
    input.leadType === "owner_enquiry"
  ) {
    tasks.push({
      title: `Prepare baseline inspection schedule & society key authorisation note for ${input.locality}`,
      taskType: "inspection_prep",
      dueAt: nextDayDue,
    });
  } else if (input.leadType === "maintenance_estimate") {
    tasks.push({
      title:
        input.urgency === "urgent"
          ? `Dispatch Joka field supervisor for urgent fault photos at ${input.locality}`
          : `Schedule diagnostic visit & prepare itemised written quote for ${input.locality}`,
      taskType: "quote_prep",
      dueAt: input.urgency === "urgent" ? ackDue : nextDayDue,
    });
  } else if (input.leadType === "rental_assessment") {
    tasks.push({
      title: `Share local Joka rent range, KYC requirements & society NOC brief with ${input.fullName}`,
      taskType: "rental_brief",
      dueAt: nextDayDue,
    });
  } else if (input.leadType === "blog_checklist_lead") {
    tasks.push({
      title: `Send printable Joka homeowner checklist & offer optional walkthrough`,
      taskType: "checklist_delivery",
      dueAt: ackDue,
    });
  }

  tasks.push({
    title: `Confirm next step or consultation call with ${input.fullName} (${coordinator})`,
    taskType: "follow_up",
    dueAt: twoDayDue,
  });

  return tasks;
}

function mapLeadRow(row: Record<string, unknown>): CrmLeadRecord {
  return {
    id: Number(row.id),
    referenceId: String(row.reference_id),
    leadType: String(row.lead_type) as LeadType,
    persona: String(row.persona) as LeadPersona,
    sourcePage: String(row.source_page),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email || ""),
    locality: String(row.locality),
    propertyType: String(row.property_type || "apartment"),
    configuration: String(row.configuration || ""),
    ownerLocation: String(row.owner_location || "kolkata"),
    urgency: String(row.urgency || "routine"),
    metadata: parseJsonRecord(row.metadata_json),
    notes: String(row.notes || ""),
    whatsappConsent: Boolean(row.whatsapp_consent),
    leadScore: Number(row.lead_score || 50),
    priority: String(row.priority || "medium") as LeadPriority,
    stage: String(row.stage || "new") as LeadStage,
    assignedCoordinator: String(row.assigned_coordinator),
    nextAction: String(row.next_action || ""),
    nextFollowUpAt: String(row.next_follow_up_at),
    staffNotes: String(row.staff_notes || ""),
    webhookSynced: Boolean(row.webhook_synced),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at || row.created_at),
  };
}

function mapActivityRow(row: Record<string, unknown>): CrmLeadActivity {
  return {
    id: Number(row.id),
    leadId: Number(row.lead_id),
    actor: String(row.actor),
    activityType: String(row.activity_type),
    summary: String(row.summary),
    details: parseJsonRecord(row.details_json),
    createdAt: String(row.created_at),
  };
}

function mapTaskRow(row: Record<string, unknown>): CrmFollowUpTask {
  return {
    id: Number(row.id),
    leadId: Number(row.lead_id),
    leadReferenceId: row.lead_reference_id
      ? String(row.lead_reference_id)
      : undefined,
    leadFullName: row.lead_full_name ? String(row.lead_full_name) : undefined,
    leadLocality: row.lead_locality ? String(row.lead_locality) : undefined,
    title: String(row.title),
    taskType: String(row.task_type),
    assignedTo: String(row.assigned_to),
    dueAt: String(row.due_at),
    status: String(row.status) as TaskStatus,
    completedAt: String(row.completed_at || ""),
    createdAt: String(row.created_at),
  };
}

/**
 * Saves a lead with its history and follow-up tasks. `source` is the form record
 * the lead came from, stored with it so an enquiry is never half saved.
 */
export function captureAndAutomateLead(
  enquiry: LeadCreateInput,
  source?: { referenceId?: string; save: () => void; link?: (referenceId: string) => void }
): LeadWorkflowResult {
  const input = {
    ...enquiry,
    propertyType: enquiry.propertyType || NOT_ASKED,
    ownerLocation: enquiry.ownerLocation || locationFromPhone(enquiry.phone),
  };
  const { result, mirror } = inTransaction(() => {
    // When source has its own referenceId (owner_enquiries / callback_requests), defer save()
    // until after duplicate check so merged duplicates never create orphaned legacy rows.
    const deferSourceSave = Boolean(source?.referenceId);
    if (!deferSourceSave) {
      source?.save();
    }
    const saved = saveLead(
      input,
      source?.referenceId ?? generateReferenceId("IBH-LD"),
      deferSourceSave ? source?.save : undefined
    );
    source?.link?.(saved.result.referenceId);
    return saved;
  });
  mirror();
  return result;
}

function saveLead(
  input: LeadCreateInput,
  referenceId: string,
  onNonDuplicateSave?: () => void
): { result: LeadWorkflowResult; mirror: () => void } {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();

  const { score, priority, slaHours, persona } = computeLeadScore(input);
  const matchedAgent = agentsRepository.selectAgentForLead(
    input.locality,
    input.leadType
  );
  const coordinator = matchedAgent?.matchedRule
    ? matchedAgent.fullName
    : routeLeadCoordinator(input, priority);
  const tasks = buildAutomatedTasks(input, coordinator, slaHours, now);
  const nextFollowUpAt = tasks[0]?.dueAt || addWorkingHoursIso(now, slaHours);
  const nextAction = tasks[0]?.title || `Follow up with ${input.fullName}`;
  const recommendedPlan = recommendServicePlan(input);

  // Detect returning lead across full CRM history by normalized phone tail or email
  const cleanPhone = input.phone.trim();
  const cleanEmail = (input.email || "").trim().toLowerCase();
  const phoneTail = phoneTail10(cleanPhone);

  // Duplicate submission prevention (configurable window for identical phone + type + locality + page)
  const fiveMinutesAgoIso = new Date(
    now.getTime() - BUSINESS_RULES.scoring.dedupWindowMinutes * 60 * 1000
  ).toISOString();
  const recentDuplicate = phoneTail
    ? (db
        .prepare(
          `SELECT id, reference_id, notes, metadata_json, assigned_coordinator, lead_score, priority, next_follow_up_at, created_at
           FROM crm_leads
           WHERE ${sqlPhoneTail10("phone")} = ?
             AND lead_type = ?
             AND LOWER(TRIM(locality)) = LOWER(TRIM(?))
             AND source_page = ?
             AND created_at >= ?
           ORDER BY id DESC LIMIT 1`
        )
        .get(
          phoneTail,
          input.leadType,
          input.locality.trim(),
          input.sourcePage.trim() || "website",
          fiveMinutesAgoIso
        ) as
        | {
            id: number;
            reference_id: string;
            notes: string;
            metadata_json: string;
            assigned_coordinator: string;
            lead_score: number;
            priority: LeadPriority;
            next_follow_up_at: string;
            created_at: string;
          }
        | undefined)
    : undefined;

  if (recentDuplicate) {
    const incomingNotes = (input.notes || "").trim();
    const mergedNotes =
      incomingNotes && !recentDuplicate.notes.includes(incomingNotes)
        ? `${recentDuplicate.notes}\n${incomingNotes}`.trim().slice(0, 4000)
        : recentDuplicate.notes;
    let existingMeta: Record<string, unknown> = {};
    try {
      existingMeta = JSON.parse(recentDuplicate.metadata_json || "{}") as Record<string, unknown>;
    } catch {
      existingMeta = {};
    }
    const mergedMeta = { ...existingMeta, ...(input.metadata || {}) };
    db.prepare(
      "UPDATE crm_leads SET notes = ?, metadata_json = ?, updated_at = ? WHERE id = ?"
    ).run(mergedNotes, JSON.stringify(mergedMeta), nowIso, recentDuplicate.id);
    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, 'system:dedup', 'duplicate_submission_merged', ?, '{}', ?)`
    ).run(
      recentDuplicate.id,
      `Duplicate submission merged into ${recentDuplicate.reference_id} (no duplicate tasks created)`,
      nowIso
    );
    const whatsappUrl = buildWhatsAppUrl(
      `Hello Ibhan Property Management. Following up on my request (${recentDuplicate.reference_id}) for ${input.locality.trim()}.`
    );
    return {
      result: {
        ok: true,
        referenceId: recentDuplicate.reference_id,
        assignedCoordinator: recentDuplicate.assigned_coordinator,
        slaSummary: `We reply within ${slaHours} working hours (Monday to Saturday).`,
        whatsappUrl,
      },
      mirror: () => undefined,
    };
  }

  // Confirmed non-duplicate: persist legacy enquiry/callback row in same transaction
  onNonDuplicateSave?.();

  const existingPrior = db
    .prepare(
      `SELECT reference_id, phone, email
       FROM crm_leads
       WHERE (? != '' AND LOWER(TRIM(email)) = ?)
          OR (? != '' AND ${sqlPhoneTail10("phone")} = ?)
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(cleanEmail, cleanEmail, phoneTail, phoneTail) as
    | { reference_id?: string }
    | undefined;

  // Upsert master contact record (1 contact -> many distinct opportunities)
  const meta = input.metadata || {};
  const utmSource = String(meta.utm_source || meta.first_utm_source || "").slice(0, 80);
  const utmCampaign = String(meta.utm_campaign || meta.first_utm_campaign || "").slice(0, 80);
  const firstSource = String(meta.first_utm_source || utmSource).slice(0, 80);
  const firstCampaign = String(meta.first_utm_campaign || utmCampaign).slice(0, 80);
  const journeyId = String(meta.journey_id || "").slice(0, 80);
  const budgetInr = Math.max(0, Math.round(Number(meta.monthlyBudgetInr || 0)));
  const moveInWindow = String(meta.moveInWindow || "").slice(0, 40);

  const existingContact = db
    .prepare(
      `SELECT id
       FROM crm_contacts
       WHERE (? != '' AND phone_tail = ?) OR (? != '' AND LOWER(email) = ?)
       ORDER BY id ASC LIMIT 1`
    )
    .get(phoneTail, phoneTail, cleanEmail, cleanEmail) as { id?: number } | undefined;

  let contactId: number;
  if (existingContact?.id) {
    contactId = Number(existingContact.id);
    db.prepare(
      `UPDATE crm_contacts
       SET full_name = CASE WHEN ? != '' THEN ? ELSE full_name END,
           email = CASE WHEN ? != '' THEN ? ELSE email END,
           preferred_locality = CASE WHEN ? != '' THEN ? ELSE preferred_locality END,
           budget_inr = CASE WHEN ? > 0 THEN ? ELSE budget_inr END,
           move_in_window = CASE WHEN ? != '' THEN ? ELSE move_in_window END,
           first_utm_source = CASE WHEN first_utm_source = '' THEN ? ELSE first_utm_source END,
           first_utm_campaign = CASE WHEN first_utm_campaign = '' THEN ? ELSE first_utm_campaign END,
           last_utm_source = CASE WHEN ? != '' THEN ? ELSE last_utm_source END,
           last_utm_campaign = CASE WHEN ? != '' THEN ? ELSE last_utm_campaign END,
           journey_id = CASE WHEN journey_id = '' THEN ? ELSE journey_id END,
           interaction_count = interaction_count + 1,
           updated_at = ?
       WHERE id = ?`
    ).run(
      input.fullName.trim(),
      input.fullName.trim().slice(0, 120),
      cleanEmail,
      cleanEmail,
      input.locality.trim(),
      input.locality.trim().slice(0, 160),
      budgetInr,
      budgetInr,
      moveInWindow,
      moveInWindow,
      firstSource,
      firstCampaign,
      utmSource,
      utmSource,
      utmCampaign,
      utmCampaign,
      journeyId,
      nowIso,
      contactId
    );
  } else {
    const cInfo = db
      .prepare(
        `INSERT INTO crm_contacts (
           phone_tail, phone, email, full_name, preferred_locality,
           budget_inr, move_in_window, first_utm_source, first_utm_campaign,
           last_utm_source, last_utm_campaign, journey_id, interaction_count,
           created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(
        phoneTail,
        cleanPhone,
        cleanEmail,
        input.fullName.trim().slice(0, 120),
        input.locality.trim().slice(0, 160),
        budgetInr,
        moveInWindow,
        firstSource,
        firstCampaign,
        utmSource,
        utmCampaign,
        journeyId,
        nowIso,
        nowIso
      );
    contactId = Number(cInfo.lastInsertRowid);
  }

  // Automatic verified property matching for rental seekers
  const matchedListings: Array<{ slug: string; title: string; monthlyRent: number; society: string }> = [];
  if (input.leadType === "rental_enquiry") {
    const published = db
      .prepare(
        `SELECT slug, title, society, locality, configuration, monthly_rent
         FROM rental_listings
         WHERE status = 'published' AND verified = 1
         ORDER BY monthly_rent ASC`
      )
      .all() as Array<{
      slug: string;
      title: string;
      society: string;
      locality: string;
      configuration: string;
      monthly_rent: number;
    }>;
    const wantedConfig = String(input.configuration || meta.configuration || "").toLowerCase();
    const wantedLoc = input.locality.trim().toLowerCase();
    for (const item of published) {
      const budgetOk = budgetInr <= 0 || Number(item.monthly_rent) <= budgetInr;
      const configOk =
        !wantedConfig ||
        wantedConfig.includes("not") ||
        item.configuration.toLowerCase().includes(wantedConfig.replace(" flat", "").trim()) ||
        wantedConfig.includes(item.configuration.toLowerCase());
      const locOk =
        !wantedLoc ||
        wantedLoc.includes("joka") ||
        item.locality.toLowerCase().includes(wantedLoc) ||
        wantedLoc.includes(item.society.toLowerCase());
      if (budgetOk && configOk && locOk) {
        matchedListings.push({
          slug: item.slug,
          title: item.title,
          monthlyRent: Number(item.monthly_rent),
          society: item.society,
        });
      }
      if (matchedListings.length >= 3) break;
    }
  }

  const finalMetadata =
    matchedListings.length > 0
      ? { ...(input.metadata || {}), matchedListings }
      : input.metadata || {};

  const info = db
    .prepare(
      `
      INSERT INTO crm_leads (
        reference_id, lead_type, persona, source_page, full_name, phone, email,
        locality, property_type, configuration, owner_location, urgency,
        metadata_json, notes, whatsapp_consent, lead_score, priority, stage,
        assigned_coordinator, assigned_agent_id, contact_id, next_action, next_follow_up_at, sla_due_at, staff_notes,
        webhook_synced, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, '', 0, ?, ?)
    `
    )
    .run(
      referenceId,
      input.leadType,
      persona,
      input.sourcePage.trim() || "website",
      input.fullName.trim(),
      cleanPhone,
      cleanEmail,
      input.locality.trim(),
      (input.propertyType || "").trim(),
      (input.configuration || "").trim(),
      (input.ownerLocation || "").trim(),
      input.urgency || "routine",
      JSON.stringify(finalMetadata),
      (input.notes || "").trim().slice(0, 4000),
      input.whatsappConsent ? 1 : 0,
      score,
      priority,
      coordinator,
      matchedAgent?.id ?? null,
      contactId,
      nextAction,
      nextFollowUpAt,
      nextFollowUpAt,
      nowIso,
      nowIso
    );

  const leadId = Number(info.lastInsertRowid);

  // Atomically enqueue durable Frappe CRM sync inside the same SQLite transaction
  enqueueCrmSync({
    idempotencyKey: `lead-create:${referenceId}`,
    entityType: "crm_lead",
    entityRef: referenceId,
    operation: "upsert",
    payload: {
      referenceId,
      leadType: input.leadType,
      persona,
      sourcePage: input.sourcePage.trim() || "website",
      fullName: input.fullName.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      locality: input.locality.trim(),
      leadScore: score,
      priority,
      whatsappConsent: Boolean(input.whatsappConsent),
      doNotContact: false,
      slaDueAt: nextFollowUpAt,
      utmSource,
      utmCampaign,
      assignedCoordinator: coordinator,
    },
  });

  // Sync Stage 03/04 rental pipeline state & listing link automatically
  if (input.leadType === "rental_enquiry" || input.leadType === "property_visit") {
    const initialRentalStage =
      input.leadType === "property_visit" ? "visit_scheduled" : "new_enquiry";
    const listingSlug = String(input.metadata?.listingSlug || "").trim();
    const matchedListing = listingSlug
      ? db
          .prepare("SELECT id FROM rental_listings WHERE slug = ? LIMIT 1")
          .get(listingSlug)
      : undefined;
    db.prepare(
      "UPDATE crm_leads SET rental_stage = ?, listing_id = COALESCE(?, listing_id) WHERE id = ?"
    ).run(
      initialRentalStage,
      matchedListing?.id ? Number(matchedListing.id) : null,
      leadId
    );
  }

  const insertActivity = db.prepare(
    `
    INSERT INTO crm_lead_activities (
      lead_id, actor, activity_type, summary, details_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `
  );

  insertActivity.run(
    leadId,
    "system:workflow",
    "lead_captured",
    `Captured ${LEAD_TYPE_LABELS[input.leadType]} from ${input.sourcePage}`,
    JSON.stringify({ referenceId, locality: input.locality }),
    nowIso
  );

  if (existingPrior?.reference_id) {
    insertActivity.run(
      leadId,
      "system:workflow",
      "returning_contact_matched",
      `Matched returning owner contact (prior reference: ${String(existingPrior.reference_id)})`,
      JSON.stringify({ priorReference: String(existingPrior.reference_id) }),
      nowIso
    );
  }

  insertActivity.run(
    leadId,
    "system:workflow",
    "auto_scored_and_routed",
    `Scored ${score}/100 (${priority.toUpperCase()} priority · ${slaHours}-hr SLA) and routed to ${coordinator}`,
    JSON.stringify({ score: String(score), priority, coordinator }),
    nowIso
  );

  const insertTask = db.prepare(
    `
    INSERT INTO crm_follow_up_tasks (
      lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, 'pending', '', ?)
  `
  );

  for (const t of tasks) {
    insertTask.run(leadId, t.title, t.taskType, coordinator, t.dueAt, nowIso);
  }

  insertActivity.run(
    leadId,
    "system:workflow",
    "auto_tasks_created",
    `Created ${tasks.length} automated follow-up tasks`,
    JSON.stringify({ count: String(tasks.length) }),
    nowIso
  );

  if (cleanEmail) {
    const ackEmail = buildEnquiryAckEmail({
      fullName: input.fullName.trim(),
      referenceId,
      locality: input.locality.trim(),
      coordinatorName: coordinator,
    });
    enqueueAutomationJob({
      idempotencyKey: `lead-ack:${referenceId}`,
      eventType: "enquiry_received",
      entityId: referenceId,
      channel: "email",
      recipient: cleanEmail,
      payload: ackEmail,
    });
  }

  // Mirror to the external CRM or Google Sheet if configured
  const mirror = () => mirrorToWebhook(
    process.env.CRM_WEBHOOK_URL?.trim() ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL,
    {
      kind: "crm_lead",
      referenceId,
      receivedAt: nowIso,
      score,
      priority,
      coordinator,
      recommendedPlan,
      input,
    },
    () => {
      db.prepare("UPDATE crm_leads SET webhook_synced = 1 WHERE id = ?").run(
        leadId
      );
      insertActivity.run(
        leadId,
        "system:webhook",
        "webhook_dispatched",
        "Synced lead payload to external CRM webhook",
        "{}",
        new Date().toISOString()
      );
    }
  );

  const slaSummary = `We reply within ${slaHours} working hours, Monday to Saturday`;

  const whatsappUrl = buildWhatsAppUrl(
    `Hello Ibhan Property Management. I am ${input.fullName} and I sent you a request from the website (${input.locality}). My reference is ${referenceId}.`
  );

  return {
    result: {
      ok: true,
      referenceId,
      assignedCoordinator: coordinator,
      slaSummary,
      whatsappUrl,
    },
    mirror,
  };
}

export const crmWorkflowRepo = {
  getPipelineSummary(): CrmPipelineSummary {
    const db = getDb();
    const totalLeads = Number(
      db.prepare("SELECT COUNT(*) AS total FROM crm_leads").get()?.total || 0
    );
    const highPriorityLeads = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS total FROM crm_leads WHERE priority = 'high' AND stage NOT IN ('won', 'lost')"
        )
        .get()?.total || 0
    );
    const pendingTasks = Number(
      db
        .prepare(
          "SELECT COUNT(*) AS total FROM crm_follow_up_tasks WHERE status = 'pending'"
        )
        .get()?.total || 0
    );

    const byStage = Object.fromEntries(
      LEAD_STAGES.map((s) => [s, 0])
    ) as Record<LeadStage, number>;
    const stageRows = db
      .prepare("SELECT stage, COUNT(*) AS total FROM crm_leads GROUP BY stage")
      .all();
    for (const row of stageRows) {
      const s = String(row.stage) as LeadStage;
      if (s in byStage) {
        byStage[s] = Number(row.total || 0);
      }
    }

    return {
      totalLeads,
      highPriorityLeads,
      pendingTasks,
      byStage,
    };
  },

  listLeads(): CrmLeadDetail[] {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM crm_leads ORDER BY created_at DESC, id DESC")
      .all();

    const allActivities = db
      .prepare("SELECT * FROM crm_lead_activities ORDER BY created_at DESC, id DESC")
      .all()
      .map(mapActivityRow);
    const allTasks = db
      .prepare("SELECT * FROM crm_follow_up_tasks ORDER BY due_at ASC, id ASC")
      .all()
      .map(mapTaskRow);

    return rows.map((row) => {
      const lead = mapLeadRow(row);
      return {
        ...lead,
        activities: allActivities.filter((a) => a.leadId === lead.id),
        tasks: allTasks.filter((t) => t.leadId === lead.id),
      };
    });
  },

  getLeadDetail(id: number): CrmLeadDetail | null {
    const db = getDb();
    const row = db.prepare("SELECT * FROM crm_leads WHERE id = ? LIMIT 1").get(id);
    if (!row) return null;
    const lead = mapLeadRow(row);
    const activities = db
      .prepare(
        "SELECT * FROM crm_lead_activities WHERE lead_id = ? ORDER BY created_at DESC, id DESC"
      )
      .all(id)
      .map(mapActivityRow);
    const tasks = db
      .prepare(
        "SELECT * FROM crm_follow_up_tasks WHERE lead_id = ? ORDER BY due_at ASC, id ASC"
      )
      .all(id)
      .map(mapTaskRow);
    return { ...lead, activities, tasks };
  },

  updateLeadWithAutomation(
    id: number,
    patch: {
      stage?: LeadStage;
      assignedCoordinator?: string;
      staffNotes?: string;
      nextAction?: string;
    },
    actorEmail: string
  ): CrmLeadDetail | null {
    const db = getDb();
    const existing = this.getLeadDetail(id);
    if (!existing) return null;

    const now = new Date();
    const nowIso = now.toISOString();
    const nextStage = patch.stage || existing.stage;
    const nextCoord =
      patch.assignedCoordinator !== undefined
        ? patch.assignedCoordinator.trim() || existing.assignedCoordinator
        : existing.assignedCoordinator;
    const nextStaffNotes =
      patch.staffNotes !== undefined
        ? patch.staffNotes.trim()
        : existing.staffNotes;
    const isClosing = nextStage === "lost" && existing.stage !== "lost";
    const isReopening = nextStage !== "lost" && existing.stage === "lost";
    const nextAction = isClosing
      ? CLOSED_NEXT_ACTION
      : patch.nextAction !== undefined
        ? patch.nextAction.trim()
        : isReopening
          ? `Follow up with ${existing.fullName}`
          : existing.nextAction;

    db.prepare(
      `
      UPDATE crm_leads
      SET stage = ?, assigned_coordinator = ?, staff_notes = ?, next_action = ?, updated_at = ?
      WHERE id = ?
    `
    ).run(nextStage, nextCoord, nextStaffNotes, nextAction, nowIso, id);

    syncFormsFromLead(
      existing.referenceId,
      {
        stage: nextStage !== existing.stage ? nextStage : undefined,
        staffNotes:
          nextStaffNotes !== existing.staffNotes ? nextStaffNotes : undefined,
      },
      nowIso
    );

    if (isClosing) {
      db.prepare(
        "UPDATE crm_follow_up_tasks SET status = 'skipped' WHERE lead_id = ? AND status = 'pending'"
      ).run(id);
      db.prepare(
        `UPDATE automation_jobs SET status = 'cancelled', updated_at = ?
         WHERE entity_id = ? AND status IN ('pending', 'retrying')`
      ).run(nowIso, existing.referenceId);
    }

    if (nextStage !== existing.stage || nextCoord !== existing.assignedCoordinator) {
      const agentUser = db
        .prepare("SELECT email FROM users WHERE LOWER(full_name) = LOWER(?) AND active = 1 LIMIT 1")
        .get(nextCoord) as { email?: string } | undefined;
      enqueueCrmSync({
        idempotencyKey: `lead-update:${existing.referenceId}:${nextStage}:${now.getTime()}`,
        entityType: "crm_lead",
        entityRef: existing.referenceId,
        operation: "update",
        payload: {
          referenceId: existing.referenceId,
          partialUpdate: true,
          stage: nextStage,
          assignedCoordinator: nextCoord,
          ...(agentUser?.email ? { assignedCoordinatorEmail: agentUser.email } : {}),
        },
      });
    }

    const insertActivity = db.prepare(
      `
      INSERT INTO crm_lead_activities (
        lead_id, actor, activity_type, summary, details_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `
    );

    if (nextStage !== existing.stage) {
      insertActivity.run(
        id,
        actorEmail,
        "stage_changed",
        `Stage moved from ${existing.stage} to ${nextStage}`,
        JSON.stringify({ from: existing.stage, to: nextStage }),
        nowIso
      );

      // Automated workflow follow-up task generation on stage transition
      const stageTaskMap: Partial<
        Record<LeadStage, { title: string; taskType: string; hours: number }>
      > = {
        inspection_scheduled: {
          title: `Complete site walkthrough & upload timestamped inspection photos for ${existing.locality}`,
          taskType: "site_walkthrough",
          hours: 48,
        },
        proposal_sent: {
          title: `Conduct 48-hour care proposal follow-up with ${existing.fullName}`,
          taskType: "proposal_follow_up",
          hours: 48,
        },
        won: {
          title: `Initiate key custody receipt, society intimation & Resident Portal onboarding for ${existing.fullName}`,
          taskType: "owner_onboarding",
          hours: 24,
        },
      };

      const triggered = stageTaskMap[nextStage];
      const alreadyPending = existing.tasks.some(
        (task) => task.status === "pending" && task.taskType === triggered?.taskType
      );
      if (triggered && !alreadyPending) {
        const dueAt = addWorkingHoursIso(now, triggered.hours);
        db.prepare(
          `
          INSERT INTO crm_follow_up_tasks (
            lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
          ) VALUES (?, ?, ?, ?, ?, 'pending', '', ?)
        `
        ).run(
          id,
          triggered.title,
          triggered.taskType,
          nextCoord,
          dueAt,
          nowIso
        );
        db.prepare("UPDATE crm_leads SET next_action = ?, next_follow_up_at = ? WHERE id = ?").run(
          triggered.title,
          dueAt,
          id
        );
        insertActivity.run(
          id,
          "system:workflow",
          "auto_stage_task_created",
          `Stage automation spawned task: ${triggered.title}`,
          "{}",
          nowIso
        );
      }
    } else if (
      patch.staffNotes !== undefined &&
      nextStaffNotes !== existing.staffNotes
    ) {
      insertActivity.run(
        id,
        actorEmail,
        "note_updated",
        `Coordinator updated notes: ${nextStaffNotes || "(cleared)"}`,
        "{}",
        nowIso
      );
    }

    return this.getLeadDetail(id);
  },

  listTasks(): CrmFollowUpTask[] {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT t.*, l.reference_id AS lead_reference_id, l.full_name AS lead_full_name, l.locality AS lead_locality
        FROM crm_follow_up_tasks t
        JOIN crm_leads l ON l.id = t.lead_id
        ORDER BY CASE WHEN t.status = 'pending' THEN 0 ELSE 1 END, t.due_at ASC, t.id DESC
      `
      )
      .all();
    return rows.map(mapTaskRow);
  },

  updateTaskStatus(
    taskId: number,
    status: TaskStatus,
    actorEmail: string
  ): CrmFollowUpTask | null {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM crm_follow_up_tasks WHERE id = ? LIMIT 1")
      .get(taskId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const completedAt = status === "completed" ? nowIso : "";

    db.prepare(
      "UPDATE crm_follow_up_tasks SET status = ?, completed_at = ? WHERE id = ?"
    ).run(status, completedAt, taskId);

    if (BUSINESS_RULES.automation.recomputeNextActionOnTaskComplete) {
      const nextTask = db
        .prepare(
          `SELECT title, due_at FROM crm_follow_up_tasks
           WHERE lead_id = ? AND status = 'pending'
           ORDER BY due_at ASC, id ASC LIMIT 1`
        )
        .get(Number(existing.lead_id)) as { title?: string; due_at?: string } | undefined;

      db.prepare(
        `UPDATE crm_leads
         SET next_action = ?, next_follow_up_at = CASE WHEN ? != '' THEN ? ELSE next_follow_up_at END, updated_at = ?
         WHERE id = ? AND stage NOT IN ('won', 'lost')`
      ).run(
        nextTask?.title || "All scheduled tasks completed — awaiting next milestone",
        nextTask?.due_at || "",
        nextTask?.due_at || "",
        nowIso,
        Number(existing.lead_id)
      );
    }

    db.prepare(
      `
      INSERT INTO crm_lead_activities (
        lead_id, actor, activity_type, summary, details_json, created_at
      ) VALUES (?, ?, 'task_updated', ?, ?, ?)
    `
    ).run(
      Number(existing.lead_id),
      actorEmail,
      `Task "${String(existing.title)}" marked ${status}`,
      JSON.stringify({ status }),
      nowIso
    );

    const updated = db
      .prepare(
        `
        SELECT t.*, l.reference_id AS lead_reference_id, l.full_name AS lead_full_name, l.locality AS lead_locality
        FROM crm_follow_up_tasks t
        JOIN crm_leads l ON l.id = t.lead_id
        WHERE t.id = ?
        LIMIT 1
      `
      )
      .get(taskId);
    return updated ? mapTaskRow(updated) : null;
  },
};
