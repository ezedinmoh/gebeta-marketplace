import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { transitionOrderStatus, OrderError, type OrderStatus } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  status: z.enum(["accepted", "ready", "picked_up", "delivered", "cancelled"]),
  note: z.string().trim().max(300).optional(),
  reason: z.string().trim().max(300).optional(),
  scope: z.enum(["single", "checkout"]).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const order = await transitionOrderStatus({
      orderId: id,
      nextStatus: body.status as OrderStatus,
      actorId: user.id,
      actorRoles: user.roles,
      note: body.note,
      reason: body.reason,
      scope: body.scope,
    });
    return jsonOk({ order });
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
