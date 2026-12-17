import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/payout-settings");
}

export async function PUT(req: NextRequest) {
  return callBackend("/api/admin/payout-settings", { method: "PUT", body: await req.text() });
}
