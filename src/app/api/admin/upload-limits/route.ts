import { NextRequest } from "next/server";
import { callBackend } from "@/lib/backend";

export async function GET() {
  return callBackend("/api/admin/upload-limits");
}

// Body: any of profilePhotoMaxMb, galleryImageMaxMb, previewVideoMaxMb, profileVideoMaxMb, reelMaxMb (numbers)
export async function PATCH(req: NextRequest) {
  return callBackend("/api/admin/upload-limits", { method: "PATCH", body: await req.text() });
}
