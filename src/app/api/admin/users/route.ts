import { NextRequest } from "next/server";
import { callBackend, callBackendForm } from "@/lib/backend";

export async function GET(req: NextRequest) {
  return callBackend(`/api/admin/users${req.nextUrl.search}`);
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  return callBackendForm("/api/admin/users", { method: "POST", body: formData });
}
