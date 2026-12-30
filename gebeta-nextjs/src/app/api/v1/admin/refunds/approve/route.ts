import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { approveRefund, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({ refundId: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const refund = await approveRefund({
      refundId: body.refundId,
      actorId: user.id,
      actorRoles: user.roles,
    });
    return jsonOk({ refund });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
