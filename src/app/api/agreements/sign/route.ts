import { checkRateLimit, clientAddress } from "@/lib/api/rateLimit";
import { inTransaction } from "@/lib/db/client";
import { readJson } from "@/lib/api/readJson";
import { agreementsRepository } from "@/lib/repositories/agreementsRepository";
import { NextResponse } from "next/server";

/**
 * Each signing link shows the agreement from its signer's point of view: a
 * co-owner sees their own name and whether they have signed, plus how many
 * signatures the agreement still needs.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  const resolved = agreementsRepository.resolveSignToken(token);
  if (!resolved) {
    return NextResponse.json(
      { ok: false, error: "We could not find an agreement for this link." },
      { status: 404 }
    );
  }
  const { agreement, signerId } = resolved;
  const signers = agreementsRepository.listSigners(agreement.id);
  const me = signerId === null ? null : signers.find((s) => s.id === signerId) ?? null;
  const mySignedAt = me ? me.signedAt : agreement.signedAt;
  const waitingFor =
    (agreement.signedAt ? 0 : 1) + signers.filter((s) => !s.signedAt).length;
  const viewerStatus =
    agreement.status === "voided" ? "voided" : mySignedAt ? "signed" : "issued";
  return NextResponse.json({
    ok: true,
    agreement: {
      referenceId: agreement.referenceId,
      templateType: agreement.templateType,
      templateVersion: agreement.templateVersion,
      customerName: me ? me.fullName : agreement.customerName,
      propertySummary: agreement.propertySummary,
      monthlyFee: agreement.monthlyFee,
      renderedBody: agreement.renderedBody,
      documentHash: agreement.documentHash,
      status: viewerStatus,
      agreementStatus: agreement.status,
      waitingForSignatures: agreement.status === "voided" ? 0 : waitingFor,
      signedByName: me ? me.fullName : agreement.signedByName,
      signedAt: mySignedAt,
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
