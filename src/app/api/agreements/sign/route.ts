import { checkRateLimit, clientAddress } from "@/lib/api/rateLimit";
import { inTransaction } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { agreementsRepository } from "@/lib/repositories/agreementsRepository";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  const agreement = agreementsRepository.getBySignToken(token);
  if (!agreement) {
    return NextResponse.json(
      { ok: false, error: "We could not find an agreement for this link." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    ok: true,
    agreement: {
      referenceId: agreement.referenceId,
      templateType: agreement.templateType,
      templateVersion: agreement.templateVersion,
      customerName: agreement.customerName,
      propertySummary: agreement.propertySummary,
      monthlyFee: agreement.monthlyFee,
      renderedBody: agreement.renderedBody,
      documentHash: agreement.documentHash,
      status: agreement.status,
      signedByName: agreement.signedByName,
      signedAt: agreement.signedAt,
    },
  });
}

export async function POST(request: Request) {
  const rate = checkRateLimit(request, "agreement-sign", 15);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await readJson(request)) as {
      token?: string;
      signerName?: string;
      consent?: boolean;
    };
    if (body.consent !== true) {
      return NextResponse.json(
        { ok: false, error: "Please tick the acceptance box before signing." },
        { status: 400 }
      );
    }

    const result = inTransaction(() => agreementsRepository.signByToken(
      String(body.token || ""),
      String(body.signerName || ""),
      clientAddress(request)
    ));
    if (!result.ok) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(
      {
        ok: true,
        agreement: {
          referenceId: result.agreement.referenceId,
          status: result.agreement.status,
          signedByName: result.agreement.signedByName,
          signedAt: result.agreement.signedAt,
          documentHash: result.agreement.documentHash,
        },
        paymentToken: result.payment?.paymentToken || null,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not record your signature right now." },
      { status: 500 }
    );
  }
}
