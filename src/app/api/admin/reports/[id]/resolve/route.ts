import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/reports/${id}/resolve`, { method: "POST" });
}
