import { getAuthenticatedUser } from "@/lib/auth/session";
import { verifySameOrigin } from "@/lib/security/csrf";
import { assertPropertyAccess } from "@/lib/security/propertyAccess";
import {
  createDocumentDownloadToken,
  DOCUMENT_CATEGORIES,
  listPropertyDocuments,
  storeVaultDocument,
  type DocumentCategory,
} from "@/lib/storage/documentVault";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const propertyId = Number(searchParams.get("propertyId") || 0);
  const denied = assertPropertyAccess(user, propertyId, "documents_list");
  if (denied) return denied;

  const docs = listPropertyDocuments(propertyId).map((doc) => {
    const signed = createDocumentDownloadToken(doc.id, user.id);
    return {
      ...doc,
      downloadUrl: `/api/documents/${doc.id}/download?token=${encodeURIComponent(signed.token)}`,
      tokenExpiresAt: new Date(signed.expiresAt).toISOString(),
    };
  });

  return NextResponse.json({ ok: true, documents: docs });
}

export async function POST(request: Request) {
  const csrf = verifySameOrigin(request);
  if (csrf) return csrf;

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    propertyId?: number;
    tenancyId?: number;
    category?: string;
    displayName?: string;
    rawIdRef?: string;
    mimeType?: string;
    contentBase64?: string;
  } | null;

  const propertyId = Number(body?.propertyId || 0);
  const denied = assertPropertyAccess(user, propertyId, "documents_upload");
  if (denied) return denied;

  const category = String(body?.category || "") as DocumentCategory;
  if (!DOCUMENT_CATEGORIES.includes(category)) {
    return NextResponse.json({ ok: false, error: "Invalid document category." }, { status: 400 });
  }

  const displayName = String(body?.displayName || "").trim();
  const mimeType = String(body?.mimeType || "").trim();
  const contentBase64 = String(body?.contentBase64 || "").trim();
  if (!displayName || !mimeType || !contentBase64) {
    return NextResponse.json(
      { ok: false, error: "displayName, mimeType, and contentBase64 are required." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(contentBase64, "base64");
  const saved = storeVaultDocument({
    propertyId,
    tenancyId: body?.tenancyId ? Number(body.tenancyId) : null,
    category,
    displayName,
    rawIdRef: typeof body?.rawIdRef === "string" ? body.rawIdRef : undefined,
    mimeType,
    buffer,
    uploadedBy: user.email,
  });

  if (!saved.ok) {
    return NextResponse.json({ ok: false, error: saved.error }, { status: 400 });
  }

  const signed = createDocumentDownloadToken(saved.document.id, user.id);
  return NextResponse.json(
    {
      ok: true,
      document: saved.document,
      downloadUrl: `/api/documents/${saved.document.id}/download?token=${encodeURIComponent(signed.token)}`,
    },
    { status: 201 }
  );
}
