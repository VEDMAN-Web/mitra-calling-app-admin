import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_KEY_COOKIE, backendUrl } from "@/lib/backend";

export async function POST(req: NextRequest) {
  const adminKey = (await cookies()).get(ADMIN_KEY_COOKIE)?.value;
  if (!adminKey) {
    return new Response(JSON.stringify({ message: "Not signed in" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const jobId = req.nextUrl.searchParams.get("jobId") ?? "";
  const index = req.nextUrl.searchParams.get("index") ?? "";
  if (!/^[a-f0-9]{16,64}$/i.test(jobId) || !/^\d+$/.test(index)) {
    return new Response(JSON.stringify({ message: "Invalid jobId or index" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const buf = await req.arrayBuffer();
  const res = await fetch(
    `${backendUrl()}/api/admin/media/prepare/chunk?jobId=${encodeURIComponent(jobId)}&index=${encodeURIComponent(index)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminKey}`,
        "Content-Type": "application/octet-stream",
        "Content-Length": String(buf.byteLength),
      },
      body: buf,
      cache: "no-store",
    }
  );

  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
