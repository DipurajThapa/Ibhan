import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, trade, phone, corridors, verified, active, notes, created_at, updated_at
       FROM vendors
       ORDER BY active DESC, id DESC`
    )
    .all();

  return NextResponse.json({
    ok: true,
    vendors: rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      trade: String(r.trade),
      phone: String(r.phone),
      corridors: String(r.corridors),
      verified: Boolean(r.verified),
      active: Boolean(r.active),
      notes: String(r.notes || ""),
      createdAt: String(r.created_at),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    trade?: string;
    phone?: string;
    corridors?: string;
    notes?: string;
  } | null;

  const name = String(body?.name || "").trim();
  const trade = String(body?.trade || "").trim();
  const phone = String(body?.phone || "").trim();
  if (name.length < 2 || trade.length < 2 || phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json(
      { ok: false, error: "Vendor name, trade, and 10-digit phone are required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO vendors (name, trade, phone, corridors, verified, active, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 1, ?, ?, ?)`
    )
    .run(
      name.slice(0, 120),
      trade.slice(0, 80),
      phone.slice(0, 40),
      String(body?.corridors || "Godrej Se7en, DTC Southern Heights, PS The 102").slice(0, 200),
      String(body?.notes || "").slice(0, 400),
      nowIso,
      nowIso
    );

  return NextResponse.json(
    { ok: true, id: Number(info.lastInsertRowid) },
    { status: 201 }
  );
}
