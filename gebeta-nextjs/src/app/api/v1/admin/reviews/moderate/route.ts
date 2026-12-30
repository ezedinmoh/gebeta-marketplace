import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { GrowthError, moderateReview } from "@/server/growth/review-promo-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  reviewId: z.string().min(1),
  status: z.enum(["approved", "hidden", "removed"]),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const review = await moderateReview({ ...body, actorRoles: user.roles });
    return jsonOk({ review });
  } catch (error) {
    if (error instanceof GrowthError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
