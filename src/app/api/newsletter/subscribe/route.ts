import { checkRateLimit } from "@/lib/api/rateLimit";
import { isValidEmail } from "@/lib/api/validation";
import { newsletterRepository } from "@/lib/repositories/newsletterRepository";
import { NextResponse } from "next/server";

const CONSENT_TEXT =
  "Send me monthly Owner Notes from Ibhan. I can unsubscribe at any time.";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "newsletter-subscribe");
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many attempts right now. Please try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      fullName?: string;
      topicInterest?: string;
      consent?: boolean;
      sourcePage?: string;
      website?: string;
    };

    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json(
        {
          ok: true,
          status: "subscribed",
          email: "filtered@example.com",
          message: "You are subscribed to Owner Notes.",
        },
        { status: 201 }
      );
    }

    const email = String(body.email || "").trim();
    if (!email || !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (body.consent !== true) {
      return NextResponse.json(
        {
          ok: false,
          error: "Please tick the consent box so we can send monthly Owner Notes.",
        },
        { status: 400 }
      );
    }

    const result = newsletterRepository.subscribe({
      email,
      fullName: body.fullName,
      topicInterest: body.topicInterest,
      consentText: CONSENT_TEXT,
      sourcePage: body.sourcePage,
    });

    const httpStatus = result.status === "already-subscribed" ? 200 : 201;
    return NextResponse.json(result, { status: httpStatus });
  } catch (error) {
    console.error("Failed to subscribe to Owner Notes:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save your subscription right now." },
      { status: 500 }
    );
  }
}
