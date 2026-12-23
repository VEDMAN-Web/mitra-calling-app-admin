import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/quick-messages");
}

export async function POST(req: NextRequest) {
  return callBackend("/api/admin/quick-messages", { method: "POST", body: await req.text() });
}
