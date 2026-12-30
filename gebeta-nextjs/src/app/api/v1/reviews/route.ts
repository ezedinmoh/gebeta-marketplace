import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { GrowthError, listApprovedReviews, submitReview } from "@/server/growth/review-promo-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const reviewSchema = z.object({
  targetType: z.enum(["product", "business", "rider"]),
  targetId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(5).max(500),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const targetType = url.searchParams.get("targetType") as "product" | "business" | "rider" | null;
    const targetId = url.searchParams.get("targetId");
    if (!targetType || !targetId) {
      return jsonError("MISSING_PARAMS", "targetType and targetId are required.", 400);
    }
    const reviews = await listApprovedReviews(targetType, targetId);
    return jsonOk({ reviews });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = reviewSchema.parse(await request.json());
    const review = await submitReview({ authorId: user.id, ...body });
    return jsonOk({ review }, 201);
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
