import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { NextResponse } from "next/server";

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
