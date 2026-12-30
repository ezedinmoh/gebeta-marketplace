import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { updatePromotion, GrowthError } from "@/server/growth/review-promo-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  promotionId: z.string().min(1),
  title: z.string().trim().min(2).max(120).optional(),
  discountValue: z.number().int().min(0).optional(),
  minSubtotal: z.number().int().min(0).optional(),
  maxUses: z.number().int().min(1).optional().nullable(),
  active: z.boolean().optional(),
  expiresAt: z.string().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const promotion = await updatePromotion({ actorId: user.id, actorRoles: user.roles, ...body });
    return jsonOk({ promotion });
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
