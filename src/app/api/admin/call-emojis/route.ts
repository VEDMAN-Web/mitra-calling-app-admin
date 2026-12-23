import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/call-emojis");
}

export async function POST(req: NextRequest) {
  return callBackend("/api/admin/call-emojis", { method: "POST", body: await req.text() });
}
