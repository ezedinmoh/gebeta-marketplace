import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { updateBusinessProfile, CatalogError } from "@/server/catalog/catalog-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  deliveryFee: z.number().int().min(0).optional(),
  deliveryMinutes: z.number().int().min(1).optional(),
  cover: z.string().max(500).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  status: z.enum(["pending", "active", "suspended"]).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const business = await updateBusinessProfile({ actorId: user.id, actorRoles: user.roles, businessId: id, ...body });
    return jsonOk({ business });
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
