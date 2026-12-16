import { NextResponse } from "next/server";

/**
 * Defense-in-depth CSRF check for state-changing authenticated API endpoints.
 * Verifies Origin (or Referer when Origin is omitted) matches the request Host,
 * and rejects cross-site browser requests flagged by Sec-Fetch-Site.
 */
export function verifySameOrigin(request: Request): NextResponse | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json(
      { ok: false, error: "Cross-site request blocked." },
      { status: 403 }
    );
  }

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (!host) return null;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json(
          { ok: false, error: "Invalid request origin." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid request origin." },
        { status: 403 }
      );
    }
    return null;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      if (refererHost !== host) {
        return NextResponse.json(
          { ok: false, error: "Invalid request referer." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid request referer." },
        { status: 403 }
      );
    }
  }

  return null;
}
