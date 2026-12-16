import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { verifySameOrigin } from "@/lib/security/csrf";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "agent" && user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Coordinator access required." }, { status: 403 });
  }

  try {
    const body = (await readJson(request)) as {
      propertyId?: number;
      visitDate?: string;
      meterReading?: string;
      checklist?: Record<string, boolean>;
      summary?: string;
    };
    const propertyId = Number(body.propertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0 || !body.visitDate?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Property ID and visit date are required." },
        { status: 400 }
      );
    }

    const accessErr = assertPropertyAccess(user, propertyId, "agent_inspection");
    if (accessErr) return accessErr;

    const inspection = operationsRepository.createAndPublishInspection({
      propertyId,
      agentUserId: user.id,
      visitDate: body.visitDate,
      meterReading: body.meterReading,
      checklist: body.checklist || {},
      summary: body.summary || "Routine scheduled property check completed.",
    });
    return NextResponse.json({ ok: true, inspection }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save inspection." }, { status: 500 });
  }
}
