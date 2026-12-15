import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type {
  OwnerEnquiryPayload,
  SubmissionRepository,
  SubmissionResult,
  TenantRequestPayload,
} from "./types";

function generateReferenceId(prefix: "IBH-OWN" | "IBH-TNT"): string {
  const now = new Date();
  const yymmdd = [
    String(now.getUTCFullYear()).slice(-2),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${yymmdd}-${rand}`;
}

export class SheetsDriveAdapter implements SubmissionRepository {
  private readonly webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  private readonly webhookSecret = process.env.SUBMISSION_WEBHOOK_SECRET?.trim() || "";

  async saveOwnerEnquiry(payload: OwnerEnquiryPayload): Promise<SubmissionResult> {
    const referenceId = generateReferenceId("IBH-OWN");
    const receivedAt = new Date().toISOString();
    return this.dispatch({
      kind: "owner_enquiry",
      referenceId,
      receivedAt,
      payload,
    });
  }

  async saveTenantRequest(payload: TenantRequestPayload): Promise<SubmissionResult> {
    const referenceId = generateReferenceId("IBH-TNT");
    const receivedAt = new Date().toISOString();
    return this.dispatch({
      kind: "tenant_request",
      referenceId,
      receivedAt,
      payload,
    });
  }

  private async dispatch(record: {
    kind: "owner_enquiry" | "tenant_request";
    referenceId: string;
    receivedAt: string;
    payload: OwnerEnquiryPayload | TenantRequestPayload;
  }): Promise<SubmissionResult> {
    if (this.webhookUrl) {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: this.webhookSecret,
          ...record,
        }),
        cache: "no-store",
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new Error(
          `Sheets webhook responded with ${response.status}: ${text.slice(0, 200)}`
        );
      }

      return {
        ok: true,
        referenceId: record.referenceId,
        mode: "webhook",
        receivedAt: record.receivedAt,
      };
    }

    // Local development / CI fallback: persist cleanly without requiring Google credentials.
    const dataDir = path.join(process.cwd(), "data");
    await mkdir(dataDir, { recursive: true });
    const logPath = path.join(dataDir, "local-submissions.ndjson");

    // Avoid bloating local log with large base64 payloads; store metadata summary instead.
    const safePayload =
      record.kind === "tenant_request" &&
      "attachment" in record.payload &&
      record.payload.attachment
        ? {
            ...record.payload,
            attachment: {
              fileName: record.payload.attachment.fileName,
              mimeType: record.payload.attachment.mimeType,
              sizeBytes: record.payload.attachment.sizeBytes,
              stored: "omitted-in-local-ndjson",
            },
          }
        : record.payload;

    await appendFile(
      logPath,
      `${JSON.stringify({
        kind: record.kind,
        referenceId: record.referenceId,
        receivedAt: record.receivedAt,
        payload: safePayload,
      })}\n`,
      "utf8"
    );

    return {
      ok: true,
      referenceId: record.referenceId,
      mode: "local-dev",
      receivedAt: record.receivedAt,
    };
  }
}
