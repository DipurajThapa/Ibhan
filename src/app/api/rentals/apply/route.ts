import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { isValidEmail, isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { rentalApplicationsRepository } from "@/lib/repositories/rentalApplicationsRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "rental-apply", 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many applications right now. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true, filtered: true }, { status: 201 });
    }

    const listingSlug = String(body.listingSlug || "").trim();
    const applicantName = String(body.applicantName || "").trim();
    const applicantPhone = normalizePhone(String(body.applicantPhone || ""));
    const applicantEmail = String(body.applicantEmail || "").trim();

    if (!listingSlug || applicantName.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Enter your full name and select a verified listing." },
        { status: 400 }
      );
    }
    if (!isValidPhone(applicantPhone)) {
      return NextResponse.json({ ok: false, error: PHONE_ERROR }, { status: 400 });
    }
    if (applicantEmail && !isValidEmail(applicantEmail)) {
      return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
    }

    const attribution =
      body.attribution && typeof body.attribution === "object" && !Array.isArray(body.attribution)
        ? (body.attribution as Record<string, string>)
        : {};

    const result = rentalApplicationsRepository.submitApplication({
      listingSlug,
      applicantName,
      applicantEmail,
      applicantPhone,
      occupantCount: Number(body.occupantCount || 1),
      occupation: String(body.occupation || ""),
      desiredMoveIn: String(body.desiredMoveIn || ""),
      notes: String(body.notes || ""),
      attribution,
    });

    if (!result.ok) {
      return NextResponse.json(result, { status: 409 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not submit your rental application right now." },
      { status: 500 }
    );
  }
}
