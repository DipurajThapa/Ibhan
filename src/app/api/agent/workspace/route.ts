import { getAuthenticatedUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { agentsRepository } from "@/lib/repositories/agentsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "agent" && user.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Coordinator or administrator access required." },
      { status: 403 }
    );
  }

  const db = getDb();
  const isAdmin = user.role === "admin";

  const leads = isAdmin
    ? db
        .prepare(
          `SELECT id, reference_id, full_name, phone, locality, lead_type, stage, priority, next_action
           FROM crm_leads
           WHERE stage NOT IN ('lost')
           ORDER BY id DESC LIMIT 40`
        )
        .all()
    : db
        .prepare(
          `SELECT id, reference_id, full_name, phone, locality, lead_type, stage, priority, next_action
           FROM crm_leads
           WHERE assigned_agent_id = ? AND stage NOT IN ('lost')
           ORDER BY id DESC LIMIT 40`
        )
        .all(user.id);

  const appointments = isAdmin
    ? db
        .prepare(
          `SELECT id, reference_id, lead_id, appointment_type, full_name, phone, locality, scheduled_date, time_slot, status
           FROM appointments
           ORDER BY status IN ('scheduled','confirmed') DESC, scheduled_date ASC, time_slot ASC LIMIT 40`
        )
        .all()
    : db
        .prepare(
          `SELECT id, reference_id, lead_id, appointment_type, full_name, phone, locality, scheduled_date, time_slot, status
           FROM appointments
           WHERE agent_id = ?
           ORDER BY status IN ('scheduled','confirmed') DESC, scheduled_date ASC, time_slot ASC LIMIT 40`
        )
        .all(user.id);

  const properties = db.prepare(`
    SELECT id, code, society FROM properties p WHERE ? = 'admin' OR EXISTS (
      SELECT 1 FROM property_stakeholders WHERE property_id = p.id
        AND user_id = ? AND stakeholder_role = 'assigned_agent' AND active = 1
    ) ORDER BY society, code
  `).all(user.role, user.id);

  const consultations = agentsRepository.listConsultationsForAgent(user.id, isAdmin);

  return NextResponse.json({ ok: true, leads, appointments, consultations, properties });
}
