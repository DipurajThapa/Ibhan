import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { isValidEmail, isValidPhone, PHONE_ERROR, normalizePhone } from "@/lib/api/validation";
import { submissionRepository } from "@/lib/submissions";
import type {
  OwnerEnquiryPayload,
  OwnerLocation,
  PropertyStatus,
  PropertyType,
  ServiceScope,
} from "@/lib/submissions/types";
import { NextResponse } from "next/server";

const ALLOWED_STATUS = new Set<PropertyStatus>([
  "vacant",
  "occupied",
  "needs-tenant",
]);
const ALLOWED_TYPES = new Set<PropertyType>([
  "apartment",
  "independent-house",
  "gated-villa",
]);
const ALLOWED_SERVICES = new Set<ServiceScope>([
  "property-management",
  "rental-management",
  "maintenance",
]);
const ALLOWED_LOCATIONS = new Set<OwnerLocation>([
  "kolkata",
  "other-india",
  "nri",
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
        mode: "sqlite",
        receivedAt: new Date().toISOString(),
      });
    }

    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const email = String(body.email || "").trim();
    const locality = String(body.locality || "").trim();

    if (!fullName || !phone || !email || !locality) {
      return NextResponse.json(
        { ok: false, error: "Name, mobile number, email, and locality are required." },
        { status: 400 }
      );
    }

    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { ok: false, error: PHONE_ERROR },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const payload: OwnerEnquiryPayload = {
      propertyStatus: ALLOWED_STATUS.has(body.propertyStatus as PropertyStatus)
        ? (body.propertyStatus as PropertyStatus)
        : "vacant",
      propertyType: ALLOWED_TYPES.has(body.propertyType as PropertyType)
        ? (body.propertyType as PropertyType)
        : "apartment",
      serviceScope: ALLOWED_SERVICES.has(body.serviceScope as ServiceScope)
        ? (body.serviceScope as ServiceScope)
        : "property-management",
      locality: locality.slice(0, 160),
      configuration: String(body.configuration || "Unspecified").trim().slice(0, 120),
      ownerLocation: ALLOWED_LOCATIONS.has(body.ownerLocation as OwnerLocation)
        ? (body.ownerLocation as OwnerLocation)
        : "kolkata",
      notes: String(body.notes || "").trim().slice(0, 2000),
      fullName: fullName.slice(0, 120),
      phone,
      email: email.toLowerCase(),
      preferredContactTime: String(
        body.preferredContactTime || "Weekday daytime"
      )
        .trim()
        .slice(0, 140),
      whatsappConsent: Boolean(body.whatsappConsent),
      sourcePage: String(body.sourcePage || "contact").trim().slice(0, 80),
    };

    const result = await submissionRepository.saveOwnerEnquiry(payload);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to save owner enquiry:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save enquiry. Please try again." },
      { status: 500 }
    );
  }
}
