import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_KEY_COOKIE, backendUrl, callBackend } from "@/lib/backend";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{16,64}$/i.test(token)) {
    return new Response(JSON.stringify({ message: "Invalid token" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const adminKey = (await cookies()).get(ADMIN_KEY_COOKIE)?.value;
  if (!adminKey) {
    return new Response(JSON.stringify({ message: "Not signed in" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${adminKey}` };
  const range = req.headers.get("range");
  if (range) headers.Range = range;

  const res = await fetch(`${backendUrl()}/api/admin/media/staged/${encodeURIComponent(token)}`, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  const outHeaders = new Headers();
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "cache-control"]) {
    const val = res.headers.get(h);
    if (val) outHeaders.set(h, val);
  }
  return new Response(res.body, { status: res.status, headers: outHeaders });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{16,64}$/i.test(token)) {
    return new Response(JSON.stringify({ message: "Invalid token" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return callBackend(`/api/admin/media/staged/${encodeURIComponent(token)}`, { method: "DELETE" });
}
