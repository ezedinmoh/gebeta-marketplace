import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";
import { initializeCheckoutChapaPayment } from "@/server/payments/chapa-service";
import { PaymentError } from "@/server/payments/payment-service";

const schema = z.object({
  checkoutId: z.string().min(1),
  returnUrl: z.string().url().optional().nullable(),
});

/**
 * POST /api/v1/payments/chapa/initialize
 * Shared backend endpoint for both Flutter and Next.js customers.
 */
export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);

    const body = schema.parse(await request.json());
    const result = await initializeCheckoutChapaPayment({
      checkoutId: body.checkoutId,
      actorId: user.id,
      actorEmail: user.email,
      actorRoles: user.roles,
      returnUrl: body.returnUrl ?? null,
    });

    return jsonOk(result);
  } catch (error) {
    if (error instanceof PaymentError) {
      return jsonError(error.code, error.message, error.status);
    }
    return handleApiError(error);
  }
}
