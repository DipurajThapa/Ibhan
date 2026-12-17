import { handleChatTurn } from "@/lib/ai/chatAgent";
import { checkRateLimit } from "@/lib/api/rateLimit";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "chat", 25, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many messages. Please wait a moment before sending another." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    sessionId?: string;
    message?: string;
    visitorName?: string;
    visitorPhone?: string;
  } | null;

  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json(
      { ok: false, error: "Please enter a message." },
      { status: 400 }
    );
  }

  const result = await handleChatTurn({
    sessionId: typeof body?.sessionId === "string" ? body.sessionId : undefined,
    channel: "web",
    message,
    visitorName: typeof body?.visitorName === "string" ? body.visitorName : undefined,
    visitorPhone: typeof body?.visitorPhone === "string" ? body.visitorPhone : undefined,
  });

  return NextResponse.json(result);
}
