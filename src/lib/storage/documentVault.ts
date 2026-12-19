import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDb, uploadsDirectory } from "@/lib/db/client";

export const DOCUMENT_CATEGORIES = [
  "tenant_kyc",
  "society_noc",
  "police_verification",
  "signed_agreement",
  "inspection_photo",
  "vendor_invoice",
  "ownership_proof",
  "owner_id",
  "bank_mandate",
  "power_of_attorney",
  "society_authorisation",
  "key_custody_receipt",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_DOC_BYTES = 5 * 1024 * 1024;

export interface PropertyDocumentRecord {
  id: number;
  propertyId: number;
  tenancyId: number | null;
  category: DocumentCategory;
  displayName: string;
  maskedIdRef: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

/** Masks Aadhaar (12 digits) or PAN to keep only the last 4 characters per UIDAI/DPDP rules. */
export function maskSensitiveId(raw: string): string {
  const clean = raw.replace(/[\s-]+/g, "").trim();
  if (!clean) return "";
  if (clean.length <= 4) return "XXXX";
  return `${"X".repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

function validateMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 4) return false;
  if (mime === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === "image/webp") {
    return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

function vaultDir(): string {
  const dir = path.join(path.dirname(uploadsDirectory()), "vault");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function signingSecret(): string {
  return (
    process.env.VAULT_SIGNING_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    "ibhan-local-vault-signing-key"
  );
}

/** Generates a 5-minute expiring HMAC-signed download token for private vault files. */
export function createDocumentDownloadToken(documentId: number, userId: number): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Date.now() + 5 * 60 * 1000;
  const payload = `${documentId}:${userId}:${expiresAt}`;
  const sig = createHmac("sha256", signingSecret()).update(payload).digest("hex");
  return { token: `${payload}:${sig}`, expiresAt };
}

export function verifyDocumentDownloadToken(
  token: string,
  expectedDocumentId: number
): { ok: boolean; userId?: number } {
  const parts = token.split(":");
  if (parts.length !== 4) return { ok: false };
  const [docIdStr, userIdStr, expStr, sig] = parts;
  const docId = Number(docIdStr);
  const userId = Number(userIdStr);
  const expiresAt = Number(expStr);
  if (docId !== expectedDocumentId || !Number.isInteger(userId) || Date.now() > expiresAt) {
    return { ok: false };
  }
  const expected = createHmac("sha256", signingSecret())
    .update(`${docIdStr}:${userIdStr}:${expStr}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false };
  return { ok: true, userId };
}

export function storeVaultDocument(input: {
  propertyId: number;
  tenancyId?: number | null;
  category: DocumentCategory;
  displayName: string;
  rawIdRef?: string;
  mimeType: string;
  buffer: Buffer;
  uploadedBy: string;
}): { ok: true; document: PropertyDocumentRecord } | { ok: false; error: string } {
  if (!DOCUMENT_CATEGORIES.includes(input.category)) {
    return { ok: false, error: "Unsupported document category." };
  }
  if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
    return { ok: false, error: "Only PDF, JPEG, PNG, and WebP documents are allowed." };
  }
  if (input.buffer.length === 0 || input.buffer.length > MAX_DOC_BYTES) {
    return { ok: false, error: "Document size must be between 1 byte and 5 MB." };
  }
  if (!validateMagicBytes(input.buffer, input.mimeType)) {
    return { ok: false, error: "File content does not match the declared MIME type." };
  }

  const ext =
    input.mimeType === "application/pdf"
      ? "pdf"
      : input.mimeType === "image/png"
        ? "png"
        : input.mimeType === "image/webp"
          ? "webp"
          : "jpg";
  const storageKey = `prop_${input.propertyId}_${Date.now()}_${randomBytes(8).toString("hex")}.${ext}`;
  const fullPath = path.join(vaultDir(), storageKey);
  writeFileSync(fullPath, input.buffer, { mode: 0o600 });

  const db = getDb();
  const nowIso = new Date().toISOString();
  const masked = maskSensitiveId(input.rawIdRef || "");

  const info = db
    .prepare(
      `INSERT INTO property_documents (
         property_id, tenancy_id, category, display_name, masked_id_ref,
         storage_key, mime_type, size_bytes, uploaded_by, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.propertyId,
      input.tenancyId ?? null,
      input.category,
      input.displayName.trim().slice(0, 140),
      masked,
      storageKey,
      input.mimeType,
      input.buffer.length,
      input.uploadedBy.slice(0, 120),
      nowIso
    );

  return {
    ok: true,
    document: {
      id: Number(info.lastInsertRowid),
      propertyId: input.propertyId,
      tenancyId: input.tenancyId ?? null,
      category: input.category,
      displayName: input.displayName.trim().slice(0, 140),
      maskedIdRef: masked,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
      uploadedBy: input.uploadedBy,
      createdAt: nowIso,
    },
  };
}

export function listPropertyDocuments(propertyId: number): PropertyDocumentRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, property_id, tenancy_id, category, display_name, masked_id_ref,
              mime_type, size_bytes, uploaded_by, created_at
       FROM property_documents
       WHERE property_id = ?
       ORDER BY id DESC`
    )
    .all(propertyId);

  return rows.map((r) => ({
    id: Number(r.id),
    propertyId: Number(r.property_id),
    tenancyId: r.tenancy_id ? Number(r.tenancy_id) : null,
    category: String(r.category) as DocumentCategory,
    displayName: String(r.display_name),
    maskedIdRef: String(r.masked_id_ref || ""),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    uploadedBy: String(r.uploaded_by),
    createdAt: String(r.created_at),
  }));
}

export function readVaultDocument(documentId: number): {
  record: PropertyDocumentRecord & { storageKey: string };
  buffer: Buffer;
} | null {
  const db = getDb();
  const r = db
    .prepare(
      `SELECT id, property_id, tenancy_id, category, display_name, masked_id_ref,
              storage_key, mime_type, size_bytes, uploaded_by, created_at
       FROM property_documents
       WHERE id = ? LIMIT 1`
    )
    .get(documentId);
  if (!r) return null;

  const storageKey = String(r.storage_key);
  const fullPath = path.join(vaultDir(), path.basename(storageKey));
  const buffer = readFileSync(fullPath);

  return {
    record: {
      id: Number(r.id),
      propertyId: Number(r.property_id),
      tenancyId: r.tenancy_id ? Number(r.tenancy_id) : null,
      category: String(r.category) as DocumentCategory,
      displayName: String(r.display_name),
      maskedIdRef: String(r.masked_id_ref || ""),
      storageKey,
      mimeType: String(r.mime_type),
      sizeBytes: Number(r.size_bytes),
      uploadedBy: String(r.uploaded_by),
      createdAt: String(r.created_at),
    },
    buffer,
  };
}
