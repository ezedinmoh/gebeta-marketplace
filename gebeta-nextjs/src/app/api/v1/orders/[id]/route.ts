import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getCheckoutDetail, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const result = await getCheckoutDetail({ reference: id, actorId: user.id, actorRoles: user.roles });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
