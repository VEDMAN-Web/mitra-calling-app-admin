import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/app-links");
}

export async function PUT(req: NextRequest) {
  return callBackend("/api/admin/app-links", { method: "PUT", body: await req.text() });
}
