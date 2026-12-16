import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import { isValidEmail } from "@/lib/api/validation";
import { newsletterRepository } from "@/lib/repositories/newsletterRepository";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "unsubscribe");
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests right now. Please try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as {
      token?: string;
      email?: string;
    };

    const token = String(body.token || "").trim();
    if (token) {
      const result = newsletterRepository.unsubscribeByToken(token);
      return NextResponse.json(result, { status: result.ok ? 200 : 404 });
    }

    const email = String(body.email || "").trim();
    if (!email || !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const result = newsletterRepository.unsubscribeByEmail(email);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Failed to unsubscribe from Owner Notes:", error);
    return NextResponse.json(
      { ok: false, error: "Could not process your unsubscribe request." },
      { status: 500 }
    );
  }
}
