import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const postsCount = blogRepository.countPublishedPosts();
    return NextResponse.json({
      ok: true,
      database: "sqlite",
      postsCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    return NextResponse.json(
      { ok: false, error: "Database health check failed." },
      { status: 500 }
    );
  }
}
