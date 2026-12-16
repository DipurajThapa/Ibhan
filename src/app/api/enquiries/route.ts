import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import {
  isValidEmail,
  isValidPhone,
  locationFromPhone,
  normalizePhone,
  NOT_ASKED,
  PHONE_ERROR,
} from "@/lib/api/validation";
import { sqliteSubmissionRepo } from "@/lib/submissions/sqliteSubmissionRepository";
import type { OwnerEnquiryPayload, ServiceScope } from "@/lib/submissions/types";
import { NextResponse } from "next/server";

const ALLOWED_SERVICES = new Set<ServiceScope>([
  "property-management",
  "rental-management",
  "maintenance",
]);

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "enquiries");
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many requests right now. Please wait a few minutes or message us on WhatsApp.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as Partial<OwnerEnquiryPayload> & {
      website?: string;
    };

    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        referenceId: "IBH-OWN-FILTERED",
        receivedAt: new Date().toISOString(),
      });
    }

    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const email = String(body.email || "").trim();
    const locality = String(body.locality || "").trim();

    if (!fullName || !phone || !locality) {
      return NextResponse.json(
        { ok: false, error: "Name, mobile number and locality are required." },
        { status: 400 }
      );
    }

    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { ok: false, error: PHONE_ERROR },
        { status: 400 }
      );
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const serviceProvided = ALLOWED_SERVICES.has(body.serviceScope as ServiceScope);
    const incomingMeta =
      body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {};

    const payload: OwnerEnquiryPayload = {
      // The form stays short; staff ask the rest on the first call.
      propertyStatus: NOT_ASKED,
      propertyType: NOT_ASKED,
      serviceScope: serviceProvided
        ? (body.serviceScope as ServiceScope)
        : "property-management",
      locality: locality.slice(0, 160),
      configuration: NOT_ASKED,
      ownerLocation: locationFromPhone(phone),
      notes: String(body.notes || "").trim().slice(0, 4000),
      fullName: fullName.slice(0, 120),
      phone,
      email: email.toLowerCase(),
      preferredContactTime: NOT_ASKED,
      whatsappConsent: Boolean(body.whatsappConsent),
      sourcePage: String(body.sourcePage || "contact").trim().slice(0, 80),
      metadata: {
        ...incomingMeta,
        ...(serviceProvided ? {} : { needsServiceTriage: true }),
      },
    };

    const result = sqliteSubmissionRepo.saveOwnerEnquiry(payload);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to save owner enquiry:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save enquiry. Please try again." },
      { status: 500 }
    );
  }
}
