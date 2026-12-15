import { requireAdminApi } from "@/lib/auth/session";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const subscribers = crmRepository.listSubscribers();

  if (searchParams.get("format") === "csv") {
    const header = ["Email", "Full Name", "Topic Interest", "Status", "Source", "Subscribed At"];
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
