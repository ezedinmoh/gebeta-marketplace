import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { requestRefund, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  checkoutId: z.string().min(1),
  amount: z.number().int().min(1),
  reason: z.string().trim().min(3).max(300),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const refund = await requestRefund({ checkoutId: body.checkoutId, actorId: user.id, amount: body.amount, reason: body.reason });
    return jsonOk({ refund }, 201);
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
