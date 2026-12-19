import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { ownerProspectsRepository } from "@/lib/repositories/ownerProspectsRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;
  const params = new URL(request.url).searchParams;
  const prospects = ownerProspectsRepository.list({
    society: params.get("society") || undefined,
    status: params.get("status") || undefined,
  });
  return NextResponse.json({ ok: true, prospects });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = (await readJson(request)) as Record<string, unknown>;
  const result = ownerProspectsRepository.create(
    {
      fullName: String(body.fullName || ""),
      phone: String(body.phone || ""),
      email: body.email ? String(body.email) : undefined,
      society: String(body.society || ""),
      tower: body.tower ? String(body.tower) : undefined,
      unitsEstimate: body.unitsEstimate === undefined ? 1 : Number(body.unitsEstimate),
      source: String(body.source || ""),
      assignedTo: body.assignedTo ? String(body.assignedTo) : undefined,
      notes: body.notes ? String(body.notes) : undefined,
    },
    auth.user.email
  );
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, prospect: result.prospect }, { status: 201 });
}
