import { callBackend } from "@/lib/backend";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  return callBackend(`/api/admin/partners/${id}/reject`, { method: "POST", body });
}
