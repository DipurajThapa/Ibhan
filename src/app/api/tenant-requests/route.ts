import { checkRateLimit } from "@/lib/api/rateLimit";
import { readJson } from "@/lib/api/readJson";
import {
  ALLOWED_ATTACHMENT_MIMES,
  isValidPhone,
  normalizePhone,
  PHONE_ERROR,
  verifyFileSignature,
} from "@/lib/api/validation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { operationsRepository } from "@/lib/repositories/operationsRepository";
import { recordSecurityEvent } from "@/lib/security/auditLog";
import { verifySameOrigin } from "@/lib/security/csrf";
import { sqliteSubmissionRepo } from "@/lib/submissions/sqliteSubmissionRepository";
import type {
  IssueCategory,
  RequestUrgency,
  TenantAttachment,
  TenantRequestPayload,
} from "@/lib/submissions/types";
import { NextResponse } from "next/server";

const ALLOWED_CATEGORIES = new Set<IssueCategory>([
  "plumbing",
  "electrical",
  "appliance",
  "carpentry-locks",
  "seepage-painting",
  "society-common",
  "other",
]);
const ALLOWED_URGENCY = new Set<RequestUrgency>(["routine", "urgent"]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

// A 5 MB photo grows by a third when sent as text; a little more is read so the
// visitor gets the "photo is too large" message.
const MAX_BODY_BYTES = 12 * 1024 * 1024;

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Please sign in to view your service requests." },
      { status: 401 }
    );
  }

  const requests = sqliteSubmissionRepo.listTenantRequestsByUser(user.id);
  return NextResponse.json({ ok: true, requests });
}

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Please sign in to send a resident service request." },
      { status: 401 }
    );
  }

  const rate = checkRateLimit(request, "tenant-requests");
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many requests right now. Please message our WhatsApp desk for help.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request, MAX_BODY_BYTES)) as Partial<TenantRequestPayload> & {
      website?: string;
    };

    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        referenceId: "IBH-TNT-FILTERED",
        receivedAt: new Date().toISOString(),
      });
    }

    if (user.role === "tenant" && operationsRepository.hasEndedTenancyOnly(user.id)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Your tenancy has ended. Contact the Ibhan Joka desk if you need historical records.",
        },
        { status: 403 }
      );
    }

    const activeTenancy = operationsRepository.getActiveTenancyForResident(user.id);
    const tenantName = String(body.tenantName || user.fullName).trim();
    const phone = normalizePhone(String(body.phone || user.phone));
    // Prefer verified active tenancy label; fall back to account reference for legacy resident fixtures
    const propertyReference = String(
      activeTenancy?.propertyLabel || user.propertyReference || body.propertyReference || ""
    ).trim();
    const description = String(body.description || "").trim();

    if (!tenantName || !phone || !propertyReference || !description) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Your name, mobile number, flat number, and what needs attention are required.",
        },
        { status: 400 }
      );
    }

    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { ok: false, error: PHONE_ERROR },
        { status: 400 }
      );
    }

    let attachment: TenantAttachment | undefined;
    if (body.attachment && typeof body.attachment === "object") {
      // Measure the file itself; the size the browser reports can be wrong.
      const base64Content = String(body.attachment.base64Content || "");
      const sizeBytes = Buffer.byteLength(base64Content, "base64");
      const mimeType = String(body.attachment.mimeType || "image/jpeg").slice(0, 80);

      if (sizeBytes > MAX_ATTACHMENT_BYTES) {
        return NextResponse.json(
          { ok: false, error: "Attachment exceeds the 5 MB size limit." },
          { status: 400 }
        );
      }

      if (mimeType && !ALLOWED_ATTACHMENT_MIMES.has(mimeType)) {
        return NextResponse.json(
          { ok: false, error: "Please upload a JPEG, PNG, WebP or HEIC photo, or a PDF." },
          { status: 400 }
        );
      }

      if (base64Content && body.attachment.fileName) {
        const rawBytes = Buffer.from(base64Content, "base64");
        if (!verifyFileSignature(rawBytes, mimeType)) {
          recordSecurityEvent({
            eventType: "upload_rejected",
            actor: user.email,
            target: "/api/tenant-requests",
            details: `File signature did not match declared MIME type ${mimeType}`,
          });
          return NextResponse.json(
            { ok: false, error: "File contents did not match the declared photo or PDF format." },
            { status: 400 }
          );
        }
        attachment = {
          fileName: String(body.attachment.fileName).slice(0, 140),
          mimeType,
          sizeBytes,
          base64Content,
        };
      }
    }

    const payload: TenantRequestPayload = {
      userId: user.id,
      propertyId: activeTenancy?.propertyId ?? null,
      tenancyId: activeTenancy?.id ?? null,
      tenantName: tenantName.slice(0, 120),
      phone,
      propertyReference: propertyReference.slice(0, 160),
      issueCategory: ALLOWED_CATEGORIES.has(body.issueCategory as IssueCategory)
        ? (body.issueCategory as IssueCategory)
        : "other",
      urgency: ALLOWED_URGENCY.has(body.urgency as RequestUrgency)
        ? (body.urgency as RequestUrgency)
        : "routine",
      preferredWindow: String(
        body.preferredWindow || "Weekday afternoon"
      )
        .trim()
        .slice(0, 140),
      description: description.slice(0, 2500),
      attachment,
    };

    const result = await sqliteSubmissionRepo.saveTenantRequest(payload);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to save tenant request:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not record your request. Please try again.",
      },
      { status: 500 }
    );
  }
}
