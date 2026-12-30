import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { createPromotion, listPromotions, GrowthError } from "@/server/growth/review-promo-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const createSchema = z.object({
  code: z.string().trim().min(3).max(40),
  title: z.string().trim().min(2).max(120),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.number().int().min(0),
  businessId: z.string().optional().nullable(),
  minSubtotal: z.number().int().min(0).optional(),
  maxUses: z.number().int().min(1).optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    const url = new URL(request.url);
    const includeInactive = url.searchParams.get("includeInactive") === "true";
    const promotions = await listPromotions({
      actorRoles: user?.roles ?? [],
      includeInactive,
    });
    return jsonOk({ promotions });
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = createSchema.parse(await request.json());
    const promotion = await createPromotion({ actorId: user.id, actorRoles: user.roles, ...body });
    return jsonOk({ promotion }, 201);
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
