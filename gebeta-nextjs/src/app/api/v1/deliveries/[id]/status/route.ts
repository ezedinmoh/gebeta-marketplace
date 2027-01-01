import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { DeliveryError, updateDeliveryStatus } from "@/server/delivery/delivery-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const bodySchema = z.object({
  status: z.enum([
    "assigned",
    "accepted",
    "picked_up",
    "in_transit",
    "arriving",
    "delivered",
    "failed",
    "returned",
    "cancelled",
  ]),
  reason: z.string().max(300).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = bodySchema.parse(await request.json());
    const assignment = await updateDeliveryStatus({
      assignmentId: id,
      nextStatus: body.status,
      actorId: user.id,
      actorRoles: user.roles,
      reason: body.reason ?? null,
    });
    return jsonOk({ assignment });
  } catch (error) {
    if (error instanceof DeliveryError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
