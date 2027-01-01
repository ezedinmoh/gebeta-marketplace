import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { PaymentError, reviewBankTransfer } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const verifySchema = z.object({
  paymentId: z.string().min(1),
  approve: z.boolean(),
  reason: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = verifySchema.parse(await request.json());
    const payment = await reviewBankTransfer({
      paymentId: body.paymentId,
      actorId: user.id,
      actorRoles: user.roles,
      approve: body.approve,
      reason: body.reason ?? null,
    });
    return jsonOk({ payment });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
