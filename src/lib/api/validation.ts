export const ALLOWED_ATTACHMENT_MIMES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/** Stored for details the enquiry forms do not ask about. */
export const NOT_ASKED = "not asked";

export const PHONE_ERROR =
  "Please enter a 10-digit Indian mobile number. For a number outside India, start with + and the country code.";

export function normalizePhone(phone: string): string {
  return phone.trim().replace(/\s+/g, " ").replace(/^00/, "+");
}

/**
 * Accepts 10-digit Indian mobile numbers (with optional +91 / 0 / spaces / hyphens)
 * or international numbers starting with + (8 to 15 digits total).
 */
export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    if (trimmed.startsWith("+91")) {
      return digits.length === 12 && /^[6-9]/.test(digits.slice(2));
    }
    return digits.length >= 8 && digits.length <= 15;
  }
  if (digits.length === 10) {
    return /^[6-9]\d{9}$/.test(digits);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return /^[6-9]\d{9}$/.test(digits.slice(1));
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return /^[6-9]\d{9}$/.test(digits.slice(2));
  }
  return false;
}

/** Owners are not asked where they live; a number from outside India tells us they are abroad. */
export function locationFromPhone(phone: string): string {
  return /^\+(?!91)/.test(phone.trim()) ? "nri" : NOT_ASKED;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
  return base.slice(0, 100) || "attachment";
}

/** Last 10 digits of a phone number for reliable duplicate contact matching. */
export function phoneTail10(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * SQL expression returning the normalized last 10 digits of a phone column,
 * stripping spaces, hyphens, pluses, parentheses, dots, and slashes.
 */
export function sqlPhoneTail10(columnExpr: string): string {
  return `SUBSTR(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(${columnExpr}, ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), '.', ''), '/', ''), -10)`;
}

/** Current YYYY-MM-DD calendar date in Asia/Kolkata (IST). */
export function kolkataTodayStr(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
}

/** Verifies magic bytes of uploaded files so spoofed MIME types are rejected. */
export function verifyFileSignature(bytes: Buffer, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  switch (mimeType) {
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case "image/webp":
      return (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return bytes.subarray(0, 4).toString("ascii") === "%PDF";
    case "image/heic":
    case "image/heif":
      return (
        bytes.length >= 12 &&
        bytes.subarray(4, 8).toString("ascii") === "ftyp"
      );
    default:
      return false;
  }
}

export function generateReferenceId(
  prefix:
    | "IBH-OWN"
    | "IBH-TNT"
    | "IBH-CBK"
    | "IBH-LD"
    | "IBH-APT"
    | "IBH-AGR"
    | "IBH-PAY"
    | "IBH-APP"
): string {
  const now = new Date();
  const yymmdd = [
    String(now.getUTCFullYear()).slice(-2),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${yymmdd}-${rand}`;
}
