import { SITE_CONFIG } from "@/config/site";
import { csvCell } from "@/lib/api/csv";
import { requireAdminApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { newsletterRepository } from "@/lib/repositories/newsletterRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const subscribers = crmRepository.listSubscribers();

  if (searchParams.get("format") === "csv") {
    const header = ["Email", "Full Name", "Topic Interest", "Status", "Source", "Subscribed At", "Unsubscribe Link"];
    const links = newsletterRepository.unsubscribePathsById();
    const lines = [
      header.map(csvCell).join(","),
      ...subscribers.map((s) =>
        [
          s.email,
          s.fullName,
          s.topicInterest,
          s.status,
          s.sourcePage,
          s.subscribedAt,
          `${SITE_CONFIG.siteUrl}${links.get(s.id) ?? "/newsletter/unsubscribe"}`,
        ]
          .map((v) => csvCell(String(v || "")))
          .join(",")
      ),
    ];

    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ibhan-newsletter-subscribers.csv"',
      },
    });
  }

  return NextResponse.json({ subscribers });
}
