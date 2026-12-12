import { NextRequest } from "next/server";
import { callBackend, callBackendForm } from "@/lib/backend";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/partners/${id}`);
}

// Only her basic details and profile photo. Gallery, videos and reels have their own routes (assets, preview-video, videos, reels).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formData = await req.formData();
  return callBackendForm(`/api/admin/partners/${id}`, { method: "PATCH", body: formData });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/partners/${id}`, { method: "DELETE" });
}
