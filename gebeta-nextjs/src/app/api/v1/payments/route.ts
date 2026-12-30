import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getPaymentForCheckout, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const checkoutId = new URL(request.url).searchParams.get("checkoutId");
    if (!checkoutId) return jsonError("MISSING_CHECKOUT_ID", "checkoutId query parameter is required.", 400);
    const payment = await getPaymentForCheckout({ checkoutId, actorId: user.id, actorRoles: user.roles });
    return jsonOk({ payment });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
