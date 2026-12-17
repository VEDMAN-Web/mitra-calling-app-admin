import { callBackend } from "@/lib/backend";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return callBackend(`/api/admin/withdrawals/${id}/pay-razorpay`, { method: "POST" });
}
