import { getAuthenticatedUser } from "@/lib/auth/session";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import {
  readVaultDocument,
  verifyDocumentDownloadToken,
} from "@/lib/storage/documentVault";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const docId = Number(id);
  if (!Number.isInteger(docId) || docId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid document ID." }, { status: 400 });
  }

  const loaded = readVaultDocument(docId);
  if (!loaded) {
    return NextResponse.json({ ok: false, error: "Document not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";

  if (token) {
    const check = verifyDocumentDownloadToken(token, docId);
    if (!check.ok) {
      return NextResponse.json({ ok: false, error: "Invalid or expired download link." }, { status: 403 });
    }
  } else {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const denied = assertPropertyAccess(user, loaded.record.propertyId, "documents_download");
    if (denied) return denied;
  }

  return new NextResponse(new Uint8Array(loaded.buffer), {
    status: 200,
    headers: {
      "Content-Type": loaded.record.mimeType,
      "Content-Disposition": `inline; filename="${loaded.record.displayName.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
