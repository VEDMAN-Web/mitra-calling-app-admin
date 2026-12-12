import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/call-rates");
}

// Body: {"ratePerMinute": number}
export async function PUT(req: NextRequest) {
  return callBackend("/api/admin/call-rates", { method: "PUT", body: await req.text() });
}
