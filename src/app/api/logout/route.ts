import { NextResponse } from "next/server";
import { ADMIN_KEY_COOKIE } from "@/lib/backend";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_KEY_COOKIE);
  return res;
}
