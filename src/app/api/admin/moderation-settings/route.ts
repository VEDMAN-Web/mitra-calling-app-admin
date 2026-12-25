import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/moderation-settings");
}

export async function PUT(req: NextRequest) {
  return callBackend("/api/admin/moderation-settings", { method: "PUT", body: await req.text() });
}
