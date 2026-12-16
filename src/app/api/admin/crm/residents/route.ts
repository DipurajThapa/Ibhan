import { readJson } from "@/lib/api/readJson";
import { isValidEmail, isValidPhone, normalizePhone } from "@/lib/api/validation";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const residents = crmRepository.listResidentAccounts();
  return NextResponse.json({ residents });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = normalizePhone(String(body.phone || ""));
    const propertyReference = String(body.propertyReference || "").trim();
    const password = String(body.password || "");

    if (
      fullName.length < 2 ||
      !isValidEmail(email) ||
      !isValidPhone(phone) ||
      propertyReference.length < 4 ||
      password.length < 8
    ) {
      return NextResponse.json(
        {
          error:
            "Full name, valid email, phone, property reference, and password (8+ chars) are required.",
        },
        { status: 400 }
      );
    }

    const resident = crmRepository.createResidentAccount({
      fullName,
      email,
      phone,
      propertyReference,
      password,
    });

    return NextResponse.json({ resident }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create resident account.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
