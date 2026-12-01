import { NextRequest, NextResponse } from "next/server";
import { ADMIN_KEY_COOKIE, backendUrl } from "@/lib/backend";

export async function POST(req: NextRequest) {
  const { email, password } = (await req.json()) as { email?: string; password?: string };
  if (!email || !password) {
    return NextResponse.json({ message: "Email and password are required" }, { status: 400 });
  }

  const loginRes = await fetch(`${backendUrl()}/api/auth/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!loginRes.ok) {
    return NextResponse.json({ message: "Invalid email or password" }, { status: 401 });
  }

  const data = await loginRes.json();
  const token = data.token ?? data.accessToken ?? data.jwt;
  if (!token) {
    return NextResponse.json({ message: "Unexpected response from server" }, { status: 502 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_KEY_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
