import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return callBackend(`/api/admin/quick-messages/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: await req.text(),
  });
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return callBackend(`/api/admin/quick-messages/${encodeURIComponent(id)}`, { method: "DELETE" });
}
