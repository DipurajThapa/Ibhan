import { readFile } from "node:fs/promises";
import path from "node:path";
import { ALLOWED_ATTACHMENT_MIMES, sanitizeFileName } from "@/lib/api/validation";
import { requireAdminApi } from "@/lib/auth/session";
import { uploadsDirectory } from "@/lib/db/client";
import { crmRepository } from "@/lib/repositories/crmRepository";
import { NextResponse } from "next/server";

const INLINE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (auth.errorResponse) return auth.errorResponse;

  const notFound = () =>
    NextResponse.json({ error: "Photo not found." }, { status: 404 });

  const { id } = await context.params;
  const photo = crmRepository.getTenantRequestPhoto(Number(id));
  if (!photo || !ALLOWED_ATTACHMENT_MIMES.has(photo.mimeType)) return notFound();

  const filePath = path.join(uploadsDirectory(), path.basename(photo.storedPath));

  try {
    const bytes = await readFile(filePath);
    const disposition = INLINE_MIMES.has(photo.mimeType) ? "inline" : "attachment";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": photo.mimeType,
        "Content-Disposition": `${disposition}; filename="${sanitizeFileName(photo.fileName)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}
