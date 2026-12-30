import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getFeeConfig, updateFeeConfig, FeeError } from "@/server/payments/fee-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({ serviceFee: z.number().int().min(0) });

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!user.roles.some((r) => ["super_admin", "manager"].includes(r))) {
      return jsonError("FORBIDDEN", "Only Gebeta staff can view fee configuration.", 403);
    }
    const config = await getFeeConfig();
    return jsonOk({ config });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const config = await updateFeeConfig({ actorId: user.id, actorRoles: user.roles, serviceFee: body.serviceFee });
    return jsonOk({ config });
  } catch (error) {
    if (error instanceof FeeError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
