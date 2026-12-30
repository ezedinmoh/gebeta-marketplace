import { getUserBySessionToken } from "@/server/auth/auth-service";
import { trackCheckoutByCode, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    if (!code || code.trim().length < 4) {
      return jsonError("MISSING_CODE", "Provide an order code to track.", 400);
    }
    const user = await getUserBySessionToken(extractSessionToken(request));
    const tracked = await trackCheckoutByCode({ code: code.trim(), actorId: user?.id ?? null });
    if (!tracked) return jsonError("ORDER_NOT_FOUND", "Order not found.", 404);
    return jsonOk({ tracked });
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
