import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { listRefunds, rejectRefund, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({ refundId: z.string().min(1), reason: z.string().trim().max(300).optional() });

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const refunds = await listRefunds({ actorId: user.id, actorRoles: user.roles });
    return jsonOk({ refunds });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    const body = schema.parse(await request.json());
    if (action === "reject") {
      const refund = await rejectRefund({ refundId: body.refundId, actorId: user.id, actorRoles: user.roles, reason: body.reason });
      return jsonOk({ refund });
    }
    return jsonError("UNKNOWN_ACTION", "Use ?action=reject or POST /admin/refunds/approve.", 400);
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
