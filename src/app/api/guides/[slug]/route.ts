import { guidesRepository } from "@/lib/repositories/guidesRepository";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const guide = guidesRepository.getGuideBySlug(slug);

  if (!guide) {
    return NextResponse.json(
      { ok: false, error: "Owner guide not found." },
      { status: 404 }
    );
  }

  const related = guidesRepository.getRelatedGuides(slug, 2);
  return NextResponse.json({
    ok: true,
    guide,
    related,
  });
}
