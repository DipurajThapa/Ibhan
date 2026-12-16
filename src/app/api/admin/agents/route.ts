import { readJson } from "@/lib/api/readJson";
import { isValidEmail, isValidPhone, normalizePhone, PHONE_ERROR } from "@/lib/api/validation";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { agentsRepository } from "@/lib/repositories/agentsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    agents: agentsRepository.listActiveCoordinators(),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
    };
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const password = String(body.password || "");

    if (fullName.length < 2 || !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid coordinator name and email address." },
        { status: 400 }
      );
    }
    if (!isValidPhone(phone)) {
      return NextResponse.json({ ok: false, error: PHONE_ERROR }, { status: 400 });
    }
    if (password.length < 10) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 10 characters long." },
        { status: 400 }
      );
    }

    const agent = agentsRepository.createAgentAccount({ fullName, email, phone, password });
    recordSecurityEvent({
      eventType: "admin_mutation",
      actor: auth.user.email,
      target: `agent:${agent.email}`,
      details: "Created coordinator account",
    });

    return NextResponse.json({ ok: true, agent }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not create coordinator." },
      { status: 400 }
    );
  }
}
