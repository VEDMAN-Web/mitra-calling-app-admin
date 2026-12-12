import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/chats/${encodeURIComponent(id)}/messages${req.nextUrl.search}`);
}
