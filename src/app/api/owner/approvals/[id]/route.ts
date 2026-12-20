import { getDb } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { verifySameOrigin } from "@/lib/security/csrf";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "owner" && user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Owner access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const approvalId = Number(id);
  const existing = operationsRepository.getApprovalById(approvalId);
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Approval request not found." }, { status: 404 });
  }

  // Strict object-level RBAC check: owner can only decide on their own linked properties
  const accessErr = assertPropertyAccess(user, existing.propertyId, "owner_approval");
  if (accessErr) return accessErr;

  try {
    const body = (await readJson(request)) as {
      decision?: "approved" | "rejected";
      notes?: string;
    };
    if (body.decision !== "approved" && body.decision !== "rejected") {
      return NextResponse.json({ ok: false, error: "Decision must be approved or rejected." }, { status: 400 });
    }
    if (user.role === "owner" && !getDb().prepare(
      `SELECT 1 FROM property_stakeholders WHERE property_id = ? AND user_id = ?
       AND active = 1 AND stakeholder_role IN ('primary_owner','co_owner','delegate') AND can_approve_expenses = 1`
    ).get(existing.propertyId, user.id)) {
      return NextResponse.json({ ok: false, error: "Expense approval permission required." }, { status: 403 });
    }
    const updated = operationsRepository.decideApproval(
      approvalId,
      user.email,
      body.decision,
      body.notes || ""
    );
    if (!updated) return NextResponse.json({ ok: false, error: "This quote has already been decided." }, { status: 409 });
    return NextResponse.json({ ok: true, approval: updated });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save your decision." }, { status: 500 });
  }
}
