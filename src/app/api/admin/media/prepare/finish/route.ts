import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function POST(req: NextRequest) {
  const body = await req.text();
  return callBackend("/api/admin/media/prepare/finish", { method: "POST", body });
}
