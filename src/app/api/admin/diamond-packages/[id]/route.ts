import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

// Only editing is used. Adding and deleting packs are switched off in the admin panel for now.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/diamond-packages/${id}`, { method: "PATCH", body: await req.text() });
}
