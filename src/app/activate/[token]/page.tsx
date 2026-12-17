import { connection } from "next/server";
import { Suspense } from "react";
import { getActivationTokenInfo } from "@/lib/auth/activation";
import { ActivateAccountClient } from "./ActivateAccountClient";

async function ActivateTokenBody({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const info = getActivationTokenInfo(token);

  return (
    <ActivateAccountClient
      token={token}
      email={info.email}
      fullName={info.fullName}
      role={info.role}
      error={info.valid ? undefined : info.error}
    />
  );
}

export default function ActivateAccountPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <Suspense fallback={<div className="mx-auto max-w-md rounded-xl border border-[#DDD9D0] bg-white p-6 text-sm text-[#5C635A]">Loading activation details…</div>}>
        <ActivateTokenBody params={params} />
      </Suspense>
    </div>
  );
}
