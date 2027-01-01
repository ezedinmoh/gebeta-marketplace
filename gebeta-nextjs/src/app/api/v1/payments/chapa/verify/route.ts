import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";
import { verifyCheckoutChapaPayment } from "@/server/payments/chapa-service";
import { PaymentError } from "@/server/payments/payment-service";

const schema = z.object({
  txRef: z.string().min(1).optional().nullable(),
  checkoutId: z.string().min(1).optional().nullable(),
});

/**
 * POST /api/v1/payments/chapa/verify
 * Authoritatively verifies a Chapa transaction against Chapa API.
 * Shared by Flutter, Next.js storefront, and Admin dashboard.
 */
export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);

    const body = schema.parse(await request.json());
    const result = await verifyCheckoutChapaPayment({
      txRef: body.txRef ?? null,
      checkoutId: body.checkoutId ?? null,
      actorId: user.id,
      actorRoles: user.roles,
      requireOwnership: true,
    });

    return jsonOk(result);
  } catch (error) {
    if (error instanceof PaymentError) {
      return jsonError(error.code, error.message, error.status);
    }
    return handleApiError(error);
  }
}
