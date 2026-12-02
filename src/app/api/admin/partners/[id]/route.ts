import { NextRequest } from "next/server";
import { backendUrl, callBackend, callBackendForm } from "@/lib/backend";

const GALLERY_MAX = 5;

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), { status, headers: { "Content-Type": "application/json" } });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/partners/${id}`);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formData = await req.formData();

  // The backend replaces her whole gallery when any gallery photo is sent. So the photos she keeps
  // (sent as "keepAssets", a list of paths) are copied from the backend and sent again with the new ones.
  const keep = formData.get("keepAssets");
  formData.delete("keepAssets");
  if (keep !== null) {
    let paths: unknown;
    try {
      paths = JSON.parse(String(keep));
    } catch {
      return fail(400, "keepAssets must be a list.");
    }
    if (!Array.isArray(paths) || paths.some((p) => typeof p !== "string" || !p.startsWith("/uploads/") || p.includes(".."))) {
      return fail(400, "keepAssets has a path that is not allowed.");
    }
    const fresh = formData.getAll("assets");
    if (paths.length + fresh.length > GALLERY_MAX) return fail(400, `The gallery can have at most ${GALLERY_MAX} photos.`);

    formData.delete("assets");
    try {
      for (const path of paths as string[]) {
        const res = await fetch(`${backendUrl()}${path}`, { cache: "no-store" });
        if (!res.ok) throw new Error(path);
        formData.append("assets", await res.blob(), path.split("/").pop());
      }
    } catch {
      return fail(502, "Could not copy her current gallery photos. Nothing was changed.");
    }
    fresh.forEach((file) => formData.append("assets", file));
  }

  return callBackendForm(`/api/admin/partners/${id}`, { method: "PATCH", body: formData });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/partners/${id}`, { method: "DELETE" });
}
