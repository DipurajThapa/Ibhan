import { appointmentsRepository } from "@/lib/repositories/appointmentsRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date")?.trim() || "";
  if (!date) {
    return NextResponse.json(
      { ok: false, error: "Please provide a date (YYYY-MM-DD)." },
      { status: 400 }
    );
  }
  const slots = appointmentsRepository.getSlotsForDate(date);
  return NextResponse.json({ ok: true, date, slots });
}
