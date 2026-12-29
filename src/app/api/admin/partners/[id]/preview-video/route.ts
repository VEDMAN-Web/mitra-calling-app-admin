import { NextRequest } from "next/server";
import { callBackend, forwardUpload } from "@/lib/backend";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardUpload(req, `/api/admin/partners/${encodeURIComponent(id)}/preview-video`);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/partners/${encodeURIComponent(id)}/preview-video`, { method: "DELETE" });
}
