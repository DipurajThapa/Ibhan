import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    ok: true,
    approvals: operationsRepository.listRecentApprovalsAdmin(),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      id?: number;
      expenseStatus?: "quoted" | "invoiced" | "paid";
      paidAmountInr?: number;
      completionNotes?: string;
    };
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0 || !body.expenseStatus) {
      return NextResponse.json(
        { ok: false, error: "Approval ID and expense status are required." },
        { status: 400 }
      );
    }
    const result = operationsRepository.updateExpenseLifecycle(id, auth.user.email, {
      expenseStatus: body.expenseStatus,
      paidAmountInr: body.paidAmountInr,
      completionNotes: body.completionNotes,
    });
    if (!result) {
      return NextResponse.json({ ok: false, error: "Approval not found." }, { status: 404 });
    }
    if ("error" in result) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 409 });
    }
    return NextResponse.json({ ok: true, approval: result.approval });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update expense state." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as {
      propertyId?: number;
      tenantRequestId?: number;
      title?: string;
      description?: string;
      quotedAmountInr?: number;
      vendorName?: string;
    };
    const propertyId = Number(body.propertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0 || !body.title?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Property ID and repair quote title are required." },
        { status: 400 }
      );
    }

    const approval = operationsRepository.createOwnerApproval({
      propertyId,
      tenantRequestId: body.tenantRequestId ? Number(body.tenantRequestId) : null,
      title: body.title,
      description: body.description,
      quotedAmountInr: Number(body.quotedAmountInr || 0),
      vendorName: body.vendorName,
    });
    return NextResponse.json({ ok: true, approval }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not create quote approval." }, { status: 500 });
  }
}
