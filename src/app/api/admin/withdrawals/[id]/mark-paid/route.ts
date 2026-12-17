import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/withdrawals/${id}/mark-paid`, { method: "POST", body: await req.text() });
}
