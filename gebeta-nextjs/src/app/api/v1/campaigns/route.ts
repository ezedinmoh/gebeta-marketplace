import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { CampaignError, createCampaign, listActiveCampaigns } from "@/server/growth/campaign-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const createSchema = z.object({
  slug: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(240).optional().nullable(),
  audience: z.enum(["all", "customers", "new_customers"]).optional(),
  status: z.enum(["draft", "active", "paused", "ended"]).optional(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

export async function GET() {
  try {
    const campaigns = await listActiveCampaigns();
    return jsonOk({ campaigns });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = createSchema.parse(await request.json());
    const campaign = await createCampaign({
      actorRoles: user.roles,
      slug: body.slug,
      title: body.title,
      subtitle: body.subtitle ?? null,
      audience: body.audience,
      status: body.status,
      startsAt: body.startsAt ? new Date(body.startsAt) : null,
      endsAt: body.endsAt ? new Date(body.endsAt) : null,
      sortOrder: body.sortOrder,
    });
    return jsonOk({ campaign }, 201);
  } catch (error) {
    if (error instanceof CampaignError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
