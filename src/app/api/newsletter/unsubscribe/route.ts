import { isValidEmail } from "@/lib/api/validation";
import { newsletterRepository } from "@/lib/repositories/newsletterRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim();

  if (!token) {
    return NextResponse.json(
      { ok: false, error: "An unsubscribe token is required." },
      { status: 400 }
    );
  }

  const result = newsletterRepository.unsubscribeByToken(token);
  return NextResponse.json(result, { status: result.ok ? 200 : 404 });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      token?: string;
      email?: string;
    };

    if (body.token && body.token.trim().length > 0) {
      const result = newsletterRepository.unsubscribeByToken(body.token);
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
