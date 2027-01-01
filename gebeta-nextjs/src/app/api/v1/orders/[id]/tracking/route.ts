import { getUserBySessionToken } from "@/server/auth/auth-service";
import { DeliveryError, getCheckoutTrackingSnapshot } from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const tracking = await getCheckoutTrackingSnapshot({
      reference: id,
      actorId: user.id,
      actorRoles: user.roles,
    });
    return jsonOk({ tracking });
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
