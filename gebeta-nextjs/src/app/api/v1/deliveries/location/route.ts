import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import {
  DeliveryError,
  getAuthorizedOrderLocation,
  recordSecureLocationPing,
} from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const pingSchema = z
  .object({
    assignmentId: z.string().min(1).optional(),
    orderId: z.string().min(1).optional(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(10_000).nullable().optional(),
    heading: z.number().min(0).max(360).nullable().optional(),
    speed: z.number().min(0).max(100).nullable().optional(),
    recordedAt: z.string().nullable().optional(),
  })
  .refine((data) => Boolean(data.assignmentId || data.orderId), {
    message: "assignmentId or orderId is required.",
  });

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const orderId = new URL(request.url).searchParams.get("orderId");
    if (!orderId) return jsonError("MISSING_ORDER_ID", "orderId query parameter is required.", 400);
    const result = await getAuthorizedOrderLocation({
      orderId,
      actorId: user.id,
      actorRoles: user.roles,
    });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = pingSchema.parse(await request.json());
    // Rider identity is derived strictly from the authenticated user on the server;
    // any client-supplied riderId is intentionally ignored.
    const ping = await recordSecureLocationPing({
      actorId: user.id,
      actorRoles: user.roles,
      assignmentId: body.assignmentId ?? null,
      orderId: body.orderId ?? null,
      lat: body.lat,
      lng: body.lng,
      accuracy: body.accuracy ?? null,
      heading: body.heading ?? null,
      speed: body.speed ?? null,
      recordedAt: body.recordedAt ?? null,
    });
    return jsonOk({ ping }, 201);
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
