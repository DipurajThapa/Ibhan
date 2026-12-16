import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "@/lib/db/client";
import { blogRepository } from "@/lib/repositories/blogRepository";
import { NextResponse } from "next/server";

export async function GET() {
  const requestId = randomUUID();
  try {
    const db = getDb();
    const postsCount = blogRepository.countPublishedPosts();
    const jobStats = db
      .prepare(
        `SELECT
           SUM(CASE WHEN status IN ('pending', 'retrying') THEN 1 ELSE 0 END) AS pending_count,
           SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
           SUM(CASE WHEN status = 'simulated' THEN 1 ELSE 0 END) AS simulated_count,
           MIN(CASE WHEN status IN ('pending', 'retrying') THEN scheduled_for ELSE NULL END) AS oldest_pending
         FROM automation_jobs`
      )
      .get() as
      | {
          pending_count?: number;
          failed_count?: number;
          simulated_count?: number;
          oldest_pending?: string | null;
        }
      | undefined;

    const dbPath = path.resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH?.trim() || "data/ibhan.db");
    const manifestPath = path.join(/*turbopackIgnore: true*/ path.dirname(dbPath), "backups", "latest-backup.json");
    let lastBackupAt: string | null = null;
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
          createdAt?: string;
        };
        if (manifest.createdAt) lastBackupAt = manifest.createdAt;
      } catch {
        lastBackupAt = null;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        database: "sqlite",
        postsCount,
        queue: {
          pendingJobsCount: Number(jobStats?.pending_count || 0),
          failedJobsCount: Number(jobStats?.failed_count || 0),
          simulatedJobsCount: Number(jobStats?.simulated_count || 0),
          oldestPendingJobAt: jobStats?.oldest_pending || null,
        },
        lastBackupAt,
        emailProviderConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
        timestamp: new Date().toISOString(),
      },
      { headers: { "X-Request-Id": requestId } }
    );
  } catch (error) {
    console.error("Database health check failed:", error);
    return NextResponse.json(
      { ok: false, error: "Database health check failed." },
      { status: 500, headers: { "X-Request-Id": requestId } }
    );
  }
}
