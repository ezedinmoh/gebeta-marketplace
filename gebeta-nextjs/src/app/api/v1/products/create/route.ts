import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { CatalogError, createProductForBusiness } from "@/server/catalog/catalog-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  businessId: z.string().min(1),
  categoryId: z.string().optional().nullable(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  price: z.number().int().min(0),
  available: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const product = await createProductForBusiness({
      actorId: user.id,
      actorRoles: user.roles,
      ...body,
    });
    return jsonOk({ product }, 201);
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
