import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { assignRiderToOrder, DeliveryError } from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  orderId: z.string().min(1),
  riderId: z.string().min(1),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  accuracy: z.number().min(0).max(500_000).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const assignment = await assignRiderToOrder({
      orderId: body.orderId,
      riderId: body.riderId,
      actorRoles: user.roles,
      lat: body.lat ?? null,
      lng: body.lng ?? null,
      accuracy: body.accuracy ?? null,
    });
    return jsonOk({ assignment }, 201);
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
