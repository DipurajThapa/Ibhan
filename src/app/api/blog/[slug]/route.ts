import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const post = blogRepository.getPublishedPostBySlug(slug);
  if (!post) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }
  const related = blogRepository.listRelatedPublishedPosts(slug, 2);
  return NextResponse.json({ post, related });
}
