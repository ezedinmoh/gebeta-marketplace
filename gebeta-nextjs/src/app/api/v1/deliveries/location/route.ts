import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { DeliveryError, getLatestOrderLocation, recordLocationPing } from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const pingSchema = z.object({
  orderId: z.string().min(1),
  riderId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const orderId = new URL(request.url).searchParams.get("orderId");
    if (!orderId) return jsonError("MISSING_ORDER_ID", "orderId query parameter is required.", 400);
    const location = await getLatestOrderLocation(orderId);
    return jsonOk({ location });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!user.roles.some((r) => ["delivery", "manager", "super_admin"].includes(r))) {
      return jsonError("FORBIDDEN", "Only delivery partners or admins can record location pings.", 403);
    }
    const body = pingSchema.parse(await request.json());
    const ping = await recordLocationPing(body);
    return jsonOk({ ping }, 201);
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
