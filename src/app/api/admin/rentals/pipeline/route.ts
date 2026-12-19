import { requireAdminApi } from "@/lib/auth/session";
import { listRecentAutomationJobs } from "@/lib/automation/jobRunner";
import { getDb } from "@/lib/db/client";
import { RENTAL_PIPELINE_STAGES } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const db = getDb();

  const stageCounts = Object.fromEntries(
    RENTAL_PIPELINE_STAGES.map((stage) => [stage, 0])
  ) as Record<string, number>;

  for (const row of db
    .prepare(
      "SELECT rental_stage, COUNT(*) AS total FROM crm_leads WHERE rental_stage != '' GROUP BY rental_stage"
    )
    .all()) {
    const key = String(row.rental_stage);
    if (key in stageCounts) stageCounts[key] = Number(row.total || 0);
  }

  // Always include all open applications alongside the latest 40 closed ones so older active deals stay visible.
  const applications = db
    .prepare(
      `SELECT a.id, a.reference_id, a.listing_id, a.lead_id, a.applicant_name, a.applicant_email, a.applicant_phone,
              a.status, a.verification_status, a.desired_move_in, l.title AS listing_title, l.society
       FROM rental_applications a
       JOIN rental_listings l ON l.id = a.listing_id
       WHERE a.status NOT IN ('rejected', 'withdrawn', 'onboarded')
       UNION ALL
       SELECT * FROM (
         SELECT a.id, a.reference_id, a.listing_id, a.lead_id, a.applicant_name, a.applicant_email, a.applicant_phone,
                a.status, a.verification_status, a.desired_move_in, l.title AS listing_title, l.society
         FROM rental_applications a
         JOIN rental_listings l ON l.id = a.listing_id
         WHERE a.status IN ('rejected', 'withdrawn', 'onboarded')
         ORDER BY a.id DESC LIMIT 40
       )
       ORDER BY id DESC`
    )
    .all();

  const reservations = db
    .prepare(
      `SELECT r.id, r.listing_id, r.application_id, r.lead_id, r.expires_at, r.status,
              l.title AS listing_title
       FROM property_reservations r
       JOIN rental_listings l ON l.id = r.listing_id
       ORDER BY r.id DESC LIMIT 40`
    )
    .all();

  const handovers = db
    .prepare(
      `SELECT h.id, h.tenancy_id, h.property_id, h.inspection_done, h.inventory_recorded,
              h.keys_handed_over, h.meter_reading, h.documents_verified, h.tenant_acknowledged,
              h.completed_at, p.code AS property_code, p.society, p.locality
       FROM handover_checklists h
       JOIN properties p ON p.id = h.property_id
       ORDER BY h.id DESC LIMIT 30`
    )
    .all();

  const offers = db
    .prepare(
      `SELECT o.id, o.listing_id, o.lead_id, o.offered_by, o.proposed_rent, o.proposed_deposit,
              o.proposed_move_in AS move_in_date, o.conditions, o.status, o.created_at,
              l.title AS listing_title, l.society, cr.full_name AS lead_name
       FROM rental_offers o
       JOIN rental_listings l ON l.id = o.listing_id
       LEFT JOIN crm_leads cr ON cr.id = o.lead_id
       ORDER BY o.id DESC LIMIT 40`
    )
    .all();

  const ownerLeads = db
    .prepare(
      `SELECT id, reference_id, full_name, email, phone, locality, lead_type, stage, converted_property_id
       FROM crm_leads
       WHERE lead_type IN ('owner_enquiry', 'vacant_care_assessment', 'nri_consultation', 'rental_assessment', 'quick_callback')
         AND stage NOT IN ('lost')
       ORDER BY id DESC LIMIT 40`
    )
    .all();

  const properties = db
    .prepare(
      `SELECT id, code, society, locality, unit_number, configuration, service_package, status
       FROM properties
       ORDER BY id DESC LIMIT 60`
    )
    .all();

  const onboardingTasks = db
    .prepare(
      `SELECT ot.id, ot.property_id, ot.title, ot.status, ot.required_evidence, ot.evidence_category, p.code AS property_code, p.society
       FROM onboarding_tasks ot
       JOIN properties p ON p.id = ot.property_id
       ORDER BY ot.status = 'pending' DESC, ot.id DESC LIMIT 50`
    )
    .all();

  const automationJobs = listRecentAutomationJobs(30);

  return NextResponse.json({
    ok: true,
    stageCounts,
    applications,
    reservations,
    handovers,
    offers,
    ownerLeads,
    properties,
    onboardingTasks,
    automationJobs,
  });
}
