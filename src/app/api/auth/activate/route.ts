import { readJson } from "@/lib/api/readJson";
import { consumeActivationToken } from "@/lib/auth/activation";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await readJson(request)) as {
    token?: string;
    password?: string;
  };

  const token = String(body.token || "").trim();
  const password = String(body.password || "");
  if (!token || !password) {
    return NextResponse.json(
      { ok: false, error: "Activation token and password are required." },
      { status: 400 }
    );
  }

  const res = consumeActivationToken(token, password);
  if (!res.ok) {
    return NextResponse.json(res, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    email: res.email,
    role: res.role,
    redirectTo: res.role === "owner" ? "/owner" : "/tenant-support",
  });
}
