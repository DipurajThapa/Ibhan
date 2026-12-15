import { guidesRepository } from "@/lib/repositories/guidesRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || undefined;
  const query = searchParams.get("q") || undefined;
  const featuredOnly = searchParams.get("featured") === "1";

  const guides = guidesRepository.listGuides({
    category,
    query,
    featuredOnly,
  });

  return NextResponse.json({
    ok: true,
    count: guides.length,
    guides,
  });
}
