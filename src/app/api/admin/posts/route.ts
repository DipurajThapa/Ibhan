import { readJson } from "@/lib/api/readJson";
import { requireAdminApi, requireAdminMutationApi } from "@/lib/auth/session";
import { DUPLICATE_TITLE_ERROR, findPublishProblem } from "@/lib/blog/publishRules";
import { cleanSections } from "@/lib/blog/sections";
import type { BlogPostStatus } from "@/lib/blog/types";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const posts = blogRepository.listAllPostsAdmin();
  return NextResponse.json({ posts });
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    const title = String(body.title || "").trim();
    const summary = String(body.summary || "").trim();
    const category = String(body.category || "").trim();
    const coverImage = String(body.coverImage || "").trim();

    if (title.length < 4 || summary.length < 12 || !category || !coverImage) {
      return NextResponse.json(
        {
          error:
            "Title (4+ chars), summary (12+ chars), category, and cover image are required.",
        },
        { status: 400 }
      );
    }

    const bodySections = cleanSections(body.bodySections);

    if (bodySections.length === 0) {
      return NextResponse.json(
        { error: "At least one article section with text is required." },
        { status: 400 }
      );
    }

    const status: BlogPostStatus =
      body.status === "draft" ? "draft" : "published";

    const slug = body.slug ? String(body.slug) : undefined;
    const coverAlt = String(body.coverAlt || "");
    const problem =
      status === "published"
        ? findPublishProblem({ title, slug, summary, coverAlt }) ||
          (blogRepository.hasPublishedTitle(title) && DUPLICATE_TITLE_ERROR)
        : null;
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    const post = blogRepository.createPostAdmin({
      title,
      slug,
      summary,
      category,
      featured: Boolean(body.featured),
      status,
      coverImage,
      coverAlt,
      authorName: body.authorName
        ? String(body.authorName)
        : "Ibhan Property Management",
      bodySections,
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    console.error("Failed to create blog post:", error);
    return NextResponse.json(
      { error: "Unable to create blog post." },
      { status: 400 }
    );
  }
}
