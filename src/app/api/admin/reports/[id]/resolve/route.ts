import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The body says what to do to the reported account: {"action":"none" | "delete_partner" | "delete_user"}.
  const body = await req.text();
  return callBackend(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, { method: "POST", ...(body && { body }) });
}
