import { getUserBySessionToken } from "@/server/auth/auth-service";
import { listAdminCheckouts, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const url = new URL(request.url);
    const checkouts = await listAdminCheckouts({
      actorId: user.id,
      actorRoles: user.roles,
      paymentStatus: url.searchParams.get("paymentStatus") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
    });
    return jsonOk({ checkouts });
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
