import { NextRequest, NextResponse } from "next/server";
import { ADMIN_KEY_COOKIE, backendUrl } from "@/lib/backend";

const page = (status: number, head: string, text: string) =>
  new NextResponse(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">${head}<title>Crush Call admin</title><body style="font:16px/1.5 system-ui;padding:24px">${text}`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );

/** Signs in with a one-time ticket from a form, without a password. The backend checks the ticket. */
export async function POST(req: NextRequest) {
  const ticket = (await req.formData().catch(() => null))?.get("ticket");
  const entered = await fetch(`${backendUrl().replace(/\/$/, "")}/api/auth/admin/enter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticket }),
    cache: "no-store",
  }).catch(() => null);
  const token = entered?.ok && (await entered.json()).token;
  if (!token) {
    return page(401, "", 'This link has expired. Close this tab and click the button again, or <a href="/login">log in with your password</a>.');
  }

  const res = page(200, '<meta http-equiv="refresh" content="0;url=/">', "Opening…");
  res.cookies.set(ADMIN_KEY_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
