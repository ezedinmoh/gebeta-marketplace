import { getUserBySessionToken } from "@/server/auth/auth-service";
import { listRiderDeliveries, DeliveryError } from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const deliveries = await listRiderDeliveries({ actorId: user.id, actorRoles: user.roles });
    return jsonOk({ deliveries });
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
