import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

const WRONG_PASSWORD = "Current password is incorrect";

// Body: {"currentPassword": string, "newPassword": string}
export async function POST(req: NextRequest) {
  const res = await callBackend("/api/auth/admin/change-password", { method: "POST", body: await req.text() });
  if (res.status !== 401) return res;

  // The screen logs the admin out on every 401 (expired login). A wrong current password is not that,
  // so send it back as a normal error and keep the admin signed in.
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  if (body?.message === WRONG_PASSWORD) {
    return new Response(JSON.stringify({ message: WRONG_PASSWORD }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify(body ?? { message: "Not signed in" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}
