import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse, type NextRequest } from "next/server";

// The article page streams its shell with a 200 before it can look the article
// up, so missing articles are caught here to give browsers and search engines a
// real 404. The target path matches no route, which renders the site's 404 page.
const MISSING_ARTICLE_PATH = "/article-not-found";

export function proxy(request: NextRequest) {
  const rawSlug = request.nextUrl.pathname.split("/")[2] ?? "";
  if (blogRepository.getPublishedPostBySlug(rawSlug)) {
    return NextResponse.next();
  }
  return NextResponse.rewrite(new URL(MISSING_ARTICLE_PATH, request.url));
}

export const config = { matcher: "/blog/:slug" };
