import { NextRequest } from "next/server";
import { forwardUpload } from "@/lib/backend";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardUpload(req, `/api/admin/partners/${encodeURIComponent(id)}/preview-video`);
}
