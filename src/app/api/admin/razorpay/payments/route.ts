import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET(req: NextRequest) {
  return callBackend(`/api/admin/razorpay/payments${req.nextUrl.search}`);
}
