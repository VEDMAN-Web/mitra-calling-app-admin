import { NextRequest } from "next/server";
import { callBackendForm } from "@/lib/backend";

export async function POST(req: NextRequest) {
  const headers: Record<string, string> = {};
  const contentType = req.headers.get("content-type");
  const contentLength = req.headers.get("content-length");
  if (contentType) headers["Content-Type"] = contentType;
  if (contentLength) headers["Content-Length"] = contentLength;

  try {
    const init: RequestInit & { duplex?: "half" } = {
      method: "POST",
      body: req.body,
      headers,
      duplex: "half",
    };
    return await callBackendForm("/api/admin/media/prepare", init);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy error while preparing video";
    return new Response(JSON.stringify({ message }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
