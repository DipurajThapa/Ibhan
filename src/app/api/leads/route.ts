import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { isValidEmail, isValidPhone, PHONE_ERROR, normalizePhone } from "@/lib/api/validation";
import {
  LEAD_PERSONAS,
  LEAD_TYPES,
  type LeadPersona,
  type LeadType,
} from "@/lib/crm/types";
import { captureAndAutomateLead } from "@/lib/crm/workflowEngine";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "enquiries");
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Too many requests right now. Please wait a few minutes or message us on WhatsApp.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as Record<string, unknown>;

    // Silent honeypot filter
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        referenceId: "IBH-LD-FILTERED",
        leadId: 0,
        leadScore: 0,
        priority: "standard",
        stage: "new",
        assignedCoordinator: "Joka Home Care Team",
        slaSummary: "Received",
        nextStep: "A coordinator will review your enquiry.",
        recommendedPlan: "Property Stewardship",
        whatsappUrl: "https://wa.me/919611987667",
        automatedTasksCount: 0,
        receivedAt: new Date().toISOString(),
      });
    }

    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const email = String(body.email || "").trim();
    const locality = String(body.locality || "").trim();
    const rawLeadType = String(body.leadType || "").trim() as LeadType;

    if (!LEAD_TYPES.includes(rawLeadType)) {
      return NextResponse.json(
        { ok: false, error: "Unsupported lead form category." },
        { status: 400 }
      );
    }

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please enter your name." },
        { status: 400 }
      );
    }

    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { ok: false, error: PHONE_ERROR },
        { status: 400 }
      );
    }

    if (!locality) {
      return NextResponse.json(
        { ok: false, error: "Please choose or enter your Joka locality." },
        { status: 400 }
      );
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const rawPersona = String(body.persona || "").trim() as LeadPersona;
    const persona = LEAD_PERSONAS.includes(rawPersona) ? rawPersona : undefined;
    const urgency = body.urgency === "urgent" ? "urgent" : "routine";

    const metadataRaw =
      body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {};
    const metadata: Record<string, string> = Object.fromEntries(
      Object.entries(metadataRaw)
        .slice(0, 20)
        .map(([k, v]) => [k.slice(0, 40), String(v ?? "").trim().slice(0, 160)])
        .filter(([, v]) => Boolean(v))
    );

    const result = await captureAndAutomateLead({
      leadType: rawLeadType,
      persona,
      sourcePage: String(body.sourcePage || "website").trim().slice(0, 100),
      fullName: fullName.slice(0, 120),
      phone,
      email: email.slice(0, 160),
      locality: locality.slice(0, 160),
      propertyType: String(body.propertyType || "apartment").trim().slice(0, 60),
      configuration: String(body.configuration || "").trim().slice(0, 80),
      ownerLocation: String(body.ownerLocation || "kolkata").trim().slice(0, 40),
      urgency,
      whatsappConsent: Boolean(body.whatsappConsent),
      notes: String(body.notes || "").trim().slice(0, 1000),
      metadata,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to process lead intake:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to submit your request right now." },
      { status: 500 }
    );
  }
}
