import { consentRepository } from "@/lib/repositories/consentRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      visitorId?: string;
      analyticsAccepted?: boolean;
      policyVersion?: string;
    };

    const visitorId = String(body.visitorId || "").trim();
    if (!visitorId) {
      return NextResponse.json(
        { ok: false, error: "Visitor ID is required." },
        { status: 400 }
      );
    }

    const result = consentRepository.logConsent({
      visitorId,
      analyticsAccepted: Boolean(body.analyticsAccepted),
      policyVersion: String(body.policyVersion || "2026-04"),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to record cookie consent:", error);
    return NextResponse.json(
      { ok: false, error: "Could not record cookie consent." },
      { status: 500 }
    );
  }
}
