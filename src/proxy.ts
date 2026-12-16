import { blogRepository } from "@/lib/repositories/blogRepository";
import { rentalListingsRepository } from "@/lib/repositories/rentalListingsRepository";
import { NextResponse, type NextRequest } from "next/server";

// Dynamic PPR pages stream their shell with a 200 before they can look records up,
// so missing or unpublished blog articles and rental listings are caught here to
// give browsers and search engines a real 404.
const MISSING_ROUTE_PATH = "/article-not-found";

export function proxy(request: NextRequest) {
  const [, section, rawSlug = ""] = request.nextUrl.pathname.split("/");
  if (section === "blog" && blogRepository.getPublishedPostBySlug(rawSlug)) {
    return NextResponse.next();
  }
  if (
    section === "rentals" &&
    rentalListingsRepository.getPublishedBySlug(rawSlug)
  ) {
    return NextResponse.next();
  }
  return NextResponse.rewrite(new URL(MISSING_ROUTE_PATH, request.url));
}

export const config = { matcher: ["/blog/:slug", "/rentals/:slug"] };
