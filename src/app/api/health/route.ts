import { crmWorkflowRepo } from "@/lib/crm/workflowEngine";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { guidesRepository } from "@/lib/repositories/guidesRepository";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const guidesCount = guidesRepository.countGuides();
    const postsCount = blogRepository.countPublishedPosts();
    const pipeline = crmWorkflowRepo.getPipelineSummary();
    return NextResponse.json({
      ok: true,
      database: "sqlite",
      guidesCount,
      postsCount,
      leadsCount: pipeline.totalLeads,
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
