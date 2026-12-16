import { requireAdminMutationApi } from "@/lib/auth/session";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { retryWebhookDelivery } from "@/lib/submissions/webhook";
import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const deliveryId = Number(id);
  if (!Number.isInteger(deliveryId) || deliveryId <= 0) {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook delivery ID." },
      { status: 400 }
    );
  }

  const result = await retryWebhookDelivery(deliveryId);
  recordSecurityEvent({
    eventType: "admin_mutation",
    actor: auth.user.email,
    target: `webhook_delivery:${deliveryId}`,
    details: `Manual retry result: ${result.status}${result.error ? ` (${result.error})` : ""}`,
  });

  if (result.status === "not_found") {
    return NextResponse.json(result, { status: 404 });
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
