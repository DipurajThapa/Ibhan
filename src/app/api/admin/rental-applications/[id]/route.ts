import { readJson } from "@/lib/api/readJson";
import { requireAdminMutationApi } from "@/lib/auth/session";
import { rentalApplicationsRepository } from "@/lib/repositories/rentalApplicationsRepository";
import { rentalWorkflowRepository } from "@/lib/repositories/rentalWorkflowRepository";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminMutationApi(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const appId = Number(id);
  if (!Number.isInteger(appId) || appId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid application ID." }, { status: 400 });
  }

  try {
    const body = (await readJson(request)) as {
      action?: "approve" | "reject" | "onboard" | "verify";
      verificationStatus?: "verified" | "failed";
      verificationNotes?: string;
      startDate?: string;
      endDate?: string;
      overrideReason?: string;
    };

    if (body.action === "verify") {
      const status = body.verificationStatus === "failed" ? "failed" : "verified";
      const ok = rentalWorkflowRepository.recordApplicationVerification(
        appId,
        status,
        body.verificationNotes || "",
        auth.user.email
      );
      return NextResponse.json({ ok, verificationStatus: status }, { status: ok ? 200 : 404 });
    }

    if (body.action === "approve") {
      const res = rentalApplicationsRepository.approveApplication(appId, auth.user.email);
      return NextResponse.json(res, { status: res.ok ? 200 : 404 });
    }

    if (body.action === "reject") {
      const app = rentalApplicationsRepository.rejectApplication(appId, auth.user.email);
      if (!app) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
      return NextResponse.json({ ok: true, application: app });
    }

    if (body.action === "onboard") {
      const res = rentalApplicationsRepository.onboardApprovedTenant(appId, auth.user.email, {
        startDate: body.startDate,
        endDate: body.endDate,
        overrideReason: body.overrideReason,
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not update application." }, { status: 500 });
  }
}
