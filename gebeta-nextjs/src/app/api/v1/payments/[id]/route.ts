import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getPaymentById, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const payment = await getPaymentById({ paymentId: id, actorId: user.id, actorRoles: user.roles });
    return jsonOk({ payment });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
