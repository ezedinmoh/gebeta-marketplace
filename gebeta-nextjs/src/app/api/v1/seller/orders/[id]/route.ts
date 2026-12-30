import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getSellerOrder, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!user.roles.some((r) => ["seller", "super_admin", "manager"].includes(r))) {
      return jsonError("FORBIDDEN", "Only sellers and Gebeta staff can access seller orders.", 403);
    }
    const order = await getSellerOrder({ orderId: id, actorId: user.id, actorRoles: user.roles });
    return jsonOk({ order });
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
