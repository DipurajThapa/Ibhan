import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import {
  isValidEmail,
  isValidPhone,
  normalizePhone,
  PHONE_ERROR,
} from "@/lib/api/validation";
import {
  APPOINTMENT_TYPES,
  appointmentsRepository,
  type AppointmentType,
} from "@/lib/repositories/appointmentsRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "appointments", 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many booking requests right now. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true, filtered: true }, { status: 201 });
    }

    const appointmentType = String(body.appointmentType || "").trim() as AppointmentType;
    if (!APPOINTMENT_TYPES.includes(appointmentType)) {
      return NextResponse.json(
        { ok: false, error: "Unsupported appointment type." },
        { status: 400 }
      );
    }

    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const email = String(body.email || "").trim();
    const locality = String(body.locality || "").trim();
    const scheduledDate = String(body.scheduledDate || "").trim();
    const timeSlot = String(body.timeSlot || "").trim();

    if (fullName.length < 2) {
      return NextResponse.json({ ok: false, error: "Please enter your name." }, { status: 400 });
    }
    if (!isValidPhone(phone)) {
      return NextResponse.json({ ok: false, error: PHONE_ERROR }, { status: 400 });
    }
    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (!locality) {
      return NextResponse.json(
        { ok: false, error: "Please select your Joka society or area." },
        { status: 400 }
      );
    }

    const outcome = appointmentsRepository.bookAppointment({
      appointmentType,
      listingSlug: String(body.listingSlug || "").trim(),
      leadReferenceId: String(body.leadReferenceId || "").trim(),
      fullName,
      phone,
      email,
      locality,
      scheduledDate,
      timeSlot,
      notes: String(body.notes || "").trim(),
      sourcePage: String(body.sourcePage || "appointment_booking").trim(),
      attribution:
        body.attribution && typeof body.attribution === "object" && !Array.isArray(body.attribution)
          ? (body.attribution as Record<string, string>)
          : undefined,
    });

    if (!outcome.ok) {
      return NextResponse.json(
        { ok: false, error: outcome.error },
        { status: outcome.conflict ? 409 : 400 }
      );
    }

    return NextResponse.json(outcome, { status: 201 });
  } catch (error) {
    console.error("Failed to book appointment:", error);
    return NextResponse.json(
      { ok: false, error: "Could not complete your booking right now." },
      { status: 500 }
    );
  }
}
