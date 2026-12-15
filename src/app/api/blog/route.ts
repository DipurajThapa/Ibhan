import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || undefined;
  const query = searchParams.get("q") || undefined;

  const posts = blogRepository.listPublishedPosts({ category, query });
  return NextResponse.json({ posts });
}
