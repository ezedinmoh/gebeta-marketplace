import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { CampaignError, createBanner, listActiveBanners } from "@/server/growth/campaign-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const createSchema = z.object({
  campaignId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(240).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaHref: z.string().trim().max(200).optional().nullable(),
  placement: z.enum(["home_hero", "home_strip", "deals"]).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET(request: Request) {
  try {
    const placement = new URL(request.url).searchParams.get("placement") ?? undefined;
    const banners = await listActiveBanners(placement);
    return jsonOk({ banners });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = createSchema.parse(await request.json());
    const banner = await createBanner({
      actorRoles: user.roles,
      ...body,
    });
    return jsonOk({ banner }, 201);
  } catch (error) {
    if (error instanceof CampaignError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
