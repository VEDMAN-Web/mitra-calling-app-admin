import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  return callBackend(`/api/admin/partners/${encodeURIComponent(id)}/videos/reorder`, {
    method: "PUT",
    body,
  });
}
