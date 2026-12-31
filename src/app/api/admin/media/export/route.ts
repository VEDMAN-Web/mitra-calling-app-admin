import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_KEY_COOKIE, backendUrl } from "@/lib/backend";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("mode") === "category" ? "category" : "partner";
  const adminKey = (await cookies()).get(ADMIN_KEY_COOKIE)?.value;
  if (!adminKey) {
    return new Response(JSON.stringify({ message: "Not signed in" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const res = await fetch(`${backendUrl()}/api/admin/media/export?mode=${mode}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${adminKey}` },
    cache: "no-store",
  });

  const outHeaders = new Headers();
  for (const h of ["content-type", "content-disposition", "cache-control"]) {
    const val = res.headers.get(h);
    if (val) outHeaders.set(h, val);
  }
  return new Response(res.body, { status: res.status, headers: outHeaders });
}
