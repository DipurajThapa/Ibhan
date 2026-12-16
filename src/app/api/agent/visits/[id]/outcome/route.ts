import { getDb } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { verifySameOrigin } from "@/lib/security/csrf";
import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  if (user.role !== "agent" && user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Coordinator access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const appointmentId = Number(id);
  if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid appointment ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      attended?: boolean;
      interestLevel?: "high" | "medium" | "low" | "not_interested";
      feedback?: string;
      objections?: string;
      alternativeRequirements?: string;
      expectedDecisionDate?: string;
      nextAction?: string;
      followUpDate?: string;
    };

    if (user.role === "agent" && !getDb().prepare(
      "SELECT 1 FROM appointments WHERE id = ? AND agent_id = ?"
    ).get(appointmentId, user.id)) {
      return NextResponse.json({ ok: false, error: "Select an assigned visit." }, { status: 403 });
    }

    const result = rentalWorkflowRepository.recordVisitOutcome({
      appointmentId,
      attended: Boolean(body.attended),
      interestLevel: body.interestLevel || "medium",
      feedback: String(body.feedback || ""),
      objections: body.objections,
      alternativeRequirements: body.alternativeRequirements,
      expectedDecisionDate: body.expectedDecisionDate,
      nextAction: String(body.nextAction || "Follow up with prospect"),
      followUpDate: body.followUpDate,
      actorEmail: user.email,
    });

    if (!result.ok) return NextResponse.json(result, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save visit outcome." }, { status: 500 });
  }
}
