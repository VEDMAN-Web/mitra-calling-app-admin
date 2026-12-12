import { NextRequest } from "next/server";
import { badIndex, callBackend, isIndex } from "@/lib/backend";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; index: string }> }) {
  const { id, index } = await params;
  if (!isIndex(index)) return badIndex();
  return callBackend(`/api/admin/partners/${encodeURIComponent(id)}/assets/${index}`, { method: "DELETE" });
}
