import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  if (!/^[a-f0-9]{16,64}$/i.test(jobId)) {
    return new Response(JSON.stringify({ message: "Invalid jobId" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return callBackend(`/api/admin/media/prepare/status/${encodeURIComponent(jobId)}`, { method: "GET" });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  if (!/^[a-f0-9]{16,64}$/i.test(jobId)) {
    return new Response(JSON.stringify({ message: "Invalid jobId" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return callBackend(`/api/admin/media/prepare/status/${encodeURIComponent(jobId)}`, { method: "DELETE" });
}
