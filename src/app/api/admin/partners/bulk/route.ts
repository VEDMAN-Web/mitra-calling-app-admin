import { NextRequest } from "next/server";
import { forwardUpload } from "@/lib/backend";

// The backend downloads every picture and video named in the file, so a big CSV can take several minutes.
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  return forwardUpload(req, "/api/admin/partners/bulk");
}
