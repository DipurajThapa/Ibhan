import type { AppointmentRecord } from "@/lib/repositories/appointmentsRepository";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { appointmentsRepository } from "@/lib/repositories/appointmentsRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  const appointment = appointmentsRepository.getByManageToken(token);
  if (!appointment) {
    return NextResponse.json(
      { ok: false, error: "We could not find an appointment for this link." },
      { status: 404 }
    );
  }
  return summary(appointment);
}

function summary(appointment: AppointmentRecord) {
  return NextResponse.json({
    ok: true,
    appointment: {
      referenceId: appointment.referenceId,
      appointmentType: appointment.appointmentType,
      fullName: appointment.fullName,
      locality: appointment.locality,
      scheduledDate: appointment.scheduledDate,
      timeSlot: appointment.timeSlot,
      status: appointment.status,
    },
  });
}

export async function PATCH(request: Request) {
  const rate = checkRateLimit(request, "appointments-manage", 20);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as {
      token?: string;
      action?: "reschedule" | "cancel";
      scheduledDate?: string;
      timeSlot?: string;
    };
    const token = String(body.token || "").trim();
    if (!token) {
      return NextResponse.json({ ok: false, error: "Missing appointment token." }, { status: 400 });
    }

    if (body.action === "cancel") {
      const result = appointmentsRepository.cancelByToken(token);
      return result.ok ? summary(result.appointment) : NextResponse.json(result, { status: 400 });
    }

    if (body.action === "reschedule") {
      const result = appointmentsRepository.rescheduleByToken(
        token,
        String(body.scheduledDate || "").trim(),
        String(body.timeSlot || "").trim()
      );
      if (!result.ok) {
        return NextResponse.json(result, { status: result.conflict ? 409 : 400 });
      }
      return summary(result.appointment);
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not update your appointment right now." },
      { status: 500 }
    );
  }
}
