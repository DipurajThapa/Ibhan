import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { isValidPhone, PHONE_ERROR, normalizePhone } from "@/lib/api/validation";
import { callbacksRepository } from "@/lib/repositories/callbacksRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "callbacks");
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many callback requests right now. Please try WhatsApp directly.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as {
      fullName?: string;
      phone?: string;
      locality?: string;
      whatsappConsent?: boolean;
      sourcePage?: string;
      metadata?: Record<string, unknown>;
      website?: string;
    };

    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        referenceId: "IBH-CBK-FILTERED",
        receivedAt: new Date().toISOString(),
      });
    }

    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const locality = String(body.locality || "").trim();

    if (!fullName) {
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
        { ok: false, error: "Please enter your flat locality in Joka." },
        { status: 400 }
      );
    }

    const result = callbacksRepository.saveCallbackRequest({
      fullName: fullName.slice(0, 120),
      phone,
      locality: locality.slice(0, 140),
      whatsappConsent: Boolean(body.whatsappConsent),
      sourcePage: String(body.sourcePage || "home").trim().slice(0, 80),
      metadata:
        body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
          ? body.metadata
          : undefined,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to save callback request:", error);
    return NextResponse.json(
      { ok: false, error: "Could not record your callback request. Please try again." },
      { status: 500 }
    );
  }
}
