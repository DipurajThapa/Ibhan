import { DUPLICATE_TITLE_ERROR, findPublishProblem } from "@/lib/blog/publishRules";
import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { cleanSections } from "@/lib/blog/sections";
import type { BlogPostInput, BlogPostStatus } from "@/lib/blog/types";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

function parseId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const postId = parseId(id);
  if (!postId) {
    return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    const patch: Partial<BlogPostInput> = {};

    if (body.title !== undefined) patch.title = String(body.title);
    if (body.slug !== undefined) patch.slug = String(body.slug);
    if (body.summary !== undefined) patch.summary = String(body.summary);
    if (body.category !== undefined) patch.category = String(body.category);
    if (body.featured !== undefined) patch.featured = Boolean(body.featured);
    if (body.coverImage !== undefined) patch.coverImage = String(body.coverImage);
    if (body.coverAlt !== undefined) patch.coverAlt = String(body.coverAlt);
    if (body.authorName !== undefined) patch.authorName = String(body.authorName);

    if (body.status === "draft" || body.status === "published") {
      patch.status = body.status as BlogPostStatus;
    }

    if (Array.isArray(body.bodySections)) {
      patch.bodySections = cleanSections(body.bodySections);
    }

    if (
      (patch.title !== undefined && patch.title.trim().length < 4) ||
      (patch.summary !== undefined && patch.summary.trim().length < 12) ||
      patch.bodySections?.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Title (4+ chars), summary (12+ chars), and at least one article section are required.",
        },
        { status: 400 }
      );
    }

    const existing = blogRepository.getPostByIdAdmin(postId);
    const next = existing && { ...existing, ...patch };
    const newSlug = patch.slug?.trim();
    if (existing?.status === "published" && newSlug && newSlug !== existing.slug) {
      return NextResponse.json(
        {
          error:
            "This article is already public, so its web address has to stay the same. Changing it would break links that people have saved.",
        },
        { status: 400 }
      );
    }
    const goesPublicOrRenamed =
      existing?.status !== "published" || next?.title !== existing.title;
    const problem =
      next?.status === "published"
        ? findPublishProblem(next) ||
          (goesPublicOrRenamed &&
            blogRepository.hasPublishedTitle(next.title, postId) &&
            DUPLICATE_TITLE_ERROR)
        : null;
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    const updated = blogRepository.updatePostAdmin(postId, patch);
    if (!updated) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json({ post: updated });
  } catch (error) {
    console.error("Failed to update blog post:", error);
    return NextResponse.json(
      { error: "Unable to update blog post." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const postId = parseId(id);
  if (!postId) {
    return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
  }

  const deleted = blogRepository.deletePostAdmin(postId);
  if (!deleted) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
