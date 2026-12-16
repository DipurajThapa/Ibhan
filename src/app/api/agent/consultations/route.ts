import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { agentsRepository } from "@/lib/repositories/agentsRepository";
import { verifySameOrigin } from "@/lib/security/csrf";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "agent" && user.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Coordinator or administrator access required." },
      { status: 403 }
    );
  }

  try {
    const body = (await readJson(request)) as {
      leadId?: number;
      appointmentId?: number;
      outcome?: string;
      requirements?: string;
      objections?: string;
      quotedPackage?: string;
      nextAction?: string;
      followUpDate?: string;
    };

    const leadId = Number(body.leadId);
    const outcome = String(body.outcome || "").trim();
    if (!Number.isInteger(leadId) || leadId <= 0 || !outcome) {
      return NextResponse.json(
        { ok: false, error: "Select a lead and record the consultation outcome." },
        { status: 400 }
      );
    }

    const consultation = agentsRepository.recordConsultation({
      leadId,
      appointmentId: body.appointmentId ? Number(body.appointmentId) : null,
      agentUserId: user.id,
      agentEmail: user.email,
      outcome,
      requirements: body.requirements,
      objections: body.objections,
      quotedPackage: body.quotedPackage,
      nextAction: body.nextAction,
      followUpDate: body.followUpDate,
    });

    return NextResponse.json({ ok: true, consultation }, { status: 201 });
  } catch (error) {
    console.error("Failed to record consultation:", error);
    return NextResponse.json(
      { ok: false, error: "Could not save consultation notes." },
      { status: 500 }
    );
  }
}
