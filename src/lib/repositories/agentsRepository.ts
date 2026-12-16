import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";

export interface AgentSummary {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  active: boolean;
  openLeads: number;
  upcomingAppointments: number;
}

export interface ConsultationRecord {
  id: number;
  leadId: number;
  appointmentId: number | null;
  agentUserId: number;
  agentName: string;
  outcome: string;
  requirements: string;
  objections: string;
  quotedPackage: string;
  nextAction: string;
  followUpDate: string;
  createdAt: string;
}

export const agentsRepository = {
  listActiveCoordinators(): AgentSummary[] {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.active,
                (SELECT COUNT(*) FROM crm_leads l WHERE l.assigned_agent_id = u.id AND l.stage NOT IN ('won', 'lost')) AS open_leads,
                (SELECT COUNT(*) FROM appointments a WHERE a.agent_id = u.id AND a.status IN ('scheduled', 'confirmed')) AS upcoming_appointments
         FROM users u
         WHERE u.role IN ('agent', 'admin') AND u.active = 1
         ORDER BY CASE WHEN u.role = 'agent' THEN 0 ELSE 1 END, open_leads ASC, u.id ASC`
      )
      .all();

    return rows.map((row) => ({
      id: Number(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      phone: String(row.phone),
      role: String(row.role),
      active: Number(row.active) === 1,
      openLeads: Number(row.open_leads || 0),
      upcomingAppointments: Number(row.upcoming_appointments || 0),
    }));
  },

  /**
   * Rule-based agent selection: checks active routing rules matching locality/service,
   * then picks the lowest-workload active coordinator.
   */
  selectAgentForLead(
    locality: string,
    serviceType = "all"
  ): { id: number; fullName: string; email: string; matchedRule: boolean } | null {
    const db = getDb();
    const loc = locality.toLowerCase();

    const rules = db
      .prepare(
        `SELECT r.locality_pattern, r.service_type, u.id, u.full_name, u.email
         FROM agent_routing_rules r
         JOIN users u ON u.id = r.agent_user_id
         WHERE r.active = 1 AND u.active = 1
         ORDER BY r.priority_order ASC, r.id ASC`
      )
      .all();

    for (const rule of rules) {
      const pattern = String(rule.locality_pattern || "").toLowerCase();
      const ruleService = String(rule.service_type || "all");
      const localityMatches = !pattern || pattern === "*" || loc.includes(pattern);
      const serviceMatches = ruleService === "all" || ruleService === serviceType;
      if (localityMatches && serviceMatches) {
        return {
          id: Number(rule.id),
          fullName: String(rule.full_name),
          email: String(rule.email),
          matchedRule: true,
        };
      }
    }

    const coordinators = this.listActiveCoordinators();
    const chosen = coordinators[0];
    return chosen
      ? {
          id: chosen.id,
          fullName: chosen.fullName,
          email: chosen.email,
          matchedRule: chosen.role === "agent",
        }
      : null;
  },

  createAgentAccount(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): AgentSummary {
    const db = getDb();
    const normalizedEmail = input.email.trim().toLowerCase();
    const exists = db
      .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
      .get(normalizedEmail);
    if (exists) {
      throw new Error("An account with this email already exists.");
    }
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO users (
           email, phone, full_name, role, property_reference, password_hash, active, created_at
         ) VALUES (?, ?, ?, 'agent', 'Ibhan Joka Operations Team', ?, 1, ?)`
      )
      .run(
        normalizedEmail,
        input.phone.trim(),
        input.fullName.trim(),
        hashPassword(input.password),
        nowIso
      );

    return {
      id: Number(info.lastInsertRowid),
      email: normalizedEmail,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      role: "agent",
      active: true,
      openLeads: 0,
      upcomingAppointments: 0,
    };
  },

  recordConsultation(input: {
    leadId: number;
    appointmentId?: number | null;
    agentUserId: number;
    agentEmail: string;
    outcome: string;
    requirements?: string;
    objections?: string;
    quotedPackage?: string;
    nextAction?: string;
    followUpDate?: string;
  }): ConsultationRecord {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO consultations (
           lead_id, appointment_id, agent_user_id, outcome, requirements,
           objections, quoted_package, next_action, follow_up_date, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.leadId,
        input.appointmentId || null,
        input.agentUserId,
        input.outcome.trim().slice(0, 120),
        (input.requirements || "").trim().slice(0, 1000),
        (input.objections || "").trim().slice(0, 1000),
        (input.quotedPackage || "").trim().slice(0, 160),
        (input.nextAction || "").trim().slice(0, 300),
        (input.followUpDate || "").trim().slice(0, 40),
        nowIso
      );

    db.prepare(
      `INSERT INTO crm_lead_activities (lead_id, actor, activity_type, summary, details_json, created_at)
       VALUES (?, ?, 'consultation_logged', ?, ?, ?)`
    ).run(
      input.leadId,
      input.agentEmail,
      `Consultation recorded: ${input.outcome.trim()}${input.quotedPackage ? ` (${input.quotedPackage.trim()})` : ""}`,
      JSON.stringify({ nextAction: input.nextAction || "", followUpDate: input.followUpDate || "" }),
      nowIso
    );

    if (input.nextAction?.trim()) {
      const dueAt = input.followUpDate?.trim()
        ? `${input.followUpDate.trim()}T06:00:00.000Z`
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        `INSERT INTO crm_follow_up_tasks (
           lead_id, title, task_type, assigned_to, due_at, status, completed_at, created_at
         ) VALUES (?, ?, 'consultation_follow_up', ?, ?, 'pending', '', ?)`
      ).run(input.leadId, input.nextAction.trim().slice(0, 240), input.agentEmail, dueAt, nowIso);

      db.prepare(
        "UPDATE crm_leads SET next_action = ?, next_follow_up_at = ?, updated_at = ? WHERE id = ?"
      ).run(input.nextAction.trim().slice(0, 240), dueAt, nowIso, input.leadId);
    }

    if (input.appointmentId) {
      db.prepare(
        "UPDATE appointments SET status = 'completed', updated_at = ? WHERE id = ?"
      ).run(nowIso, input.appointmentId);
    }

    const row = db
      .prepare(
        `SELECT c.*, u.full_name AS agent_name
         FROM consultations c
         JOIN users u ON u.id = c.agent_user_id
         WHERE c.id = ? LIMIT 1`
      )
      .get(Number(info.lastInsertRowid));

    return {
      id: Number(row!.id),
      leadId: Number(row!.lead_id),
      appointmentId: row!.appointment_id ? Number(row!.appointment_id) : null,
      agentUserId: Number(row!.agent_user_id),
      agentName: String(row!.agent_name),
      outcome: String(row!.outcome),
      requirements: String(row!.requirements || ""),
      objections: String(row!.objections || ""),
      quotedPackage: String(row!.quoted_package || ""),
      nextAction: String(row!.next_action || ""),
      followUpDate: String(row!.follow_up_date || ""),
      createdAt: String(row!.created_at),
    };
  },

  listConsultationsForAgent(agentUserId: number, isAdmin: boolean): ConsultationRecord[] {
    const db = getDb();
    const rows = isAdmin
      ? db
          .prepare(
            `SELECT c.*, u.full_name AS agent_name
             FROM consultations c
             JOIN users u ON u.id = c.agent_user_id
             ORDER BY c.id DESC LIMIT 40`
          )
          .all()
      : db
          .prepare(
            `SELECT c.*, u.full_name AS agent_name
             FROM consultations c
             JOIN users u ON u.id = c.agent_user_id
             WHERE c.agent_user_id = ?
             ORDER BY c.id DESC LIMIT 40`
          )
          .all(agentUserId);

    return rows.map((row) => ({
      id: Number(row.id),
      leadId: Number(row.lead_id),
      appointmentId: row.appointment_id ? Number(row.appointment_id) : null,
      agentUserId: Number(row.agent_user_id),
      agentName: String(row.agent_name),
      outcome: String(row.outcome),
      requirements: String(row.requirements || ""),
      objections: String(row.objections || ""),
      quotedPackage: String(row.quoted_package || ""),
      nextAction: String(row.next_action || ""),
      followUpDate: String(row.follow_up_date || ""),
      createdAt: String(row.created_at),
    }));
  },
};
