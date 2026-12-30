import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { GrowthError, redeemPromotion } from "@/server/growth/review-promo-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const redeemSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.number().int().min(0),
  orderId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = redeemSchema.parse(await request.json());
    const result = await redeemPromotion({ userId: user.id, ...body });
    return jsonOk(result, 201);
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
