import { requireStaffApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { RENTAL_PIPELINE_STAGES } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireStaffApi();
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

  const applications = db
    .prepare(
      `SELECT a.id, a.reference_id, a.listing_id, a.lead_id, a.applicant_name, a.applicant_phone,
              a.status, a.verification_status, a.desired_move_in, l.title AS listing_title, l.society
       FROM rental_applications a
       JOIN rental_listings l ON l.id = a.listing_id
       ORDER BY a.id DESC LIMIT 40`
    )
    .all();

  const reservations = db
    .prepare(
      `SELECT r.id, r.listing_id, r.application_id, r.lead_id, r.expires_at, r.status,
              l.title AS listing_title
       FROM property_reservations r
       JOIN rental_listings l ON l.id = r.listing_id
       ORDER BY r.id DESC LIMIT 30`
    )
    .all();

  const handovers = db
    .prepare(
      `SELECT h.id, h.tenancy_id, h.property_id, h.inspection_done, h.keys_handed_over,
              h.tenant_acknowledged, h.completed_at, p.locality
       FROM handover_checklists h
       JOIN properties p ON p.id = h.property_id
       ORDER BY h.id DESC LIMIT 30`
    )
    .all();

  return NextResponse.json({
    ok: true,
    stageCounts,
    applications,
    reservations,
    handovers,
  });
}
