import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { cancelCheckout, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({ reason: z.string().trim().min(3).max(300) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const checkout = await cancelCheckout({ checkoutId: id, actorId: user.id, actorRoles: user.roles, reason: body.reason });
    return jsonOk({ checkout });
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
