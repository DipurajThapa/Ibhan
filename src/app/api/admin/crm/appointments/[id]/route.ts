import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import {
  appointmentsRepository,
  type AppointmentStatus,
  type ReminderStatus,
} from "@/lib/repositories/appointmentsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const appointmentId = Number(id);
  if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid appointment ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      status?: AppointmentStatus;
      reminderStatus?: ReminderStatus;
    };
    const updated = appointmentsRepository.updateStatus(appointmentId, body);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Appointment not found." }, { status: 404 });
    }

    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: auth.user.email,
      target: `appointment:${updated.referenceId}`,
      details: `Updated status=${updated.status}, reminder=${updated.reminderStatus}`,
    });

    return NextResponse.json({ ok: true, appointment: updated });
  } catch (error) {
    console.error("Failed to update appointment:", error);
    return NextResponse.json(
      { ok: false, error: "Could not update appointment." },
      { status: 500 }
    );
  }
}
