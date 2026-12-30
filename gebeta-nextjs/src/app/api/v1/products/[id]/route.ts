import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { updateProductForBusiness, deleteProductForBusiness, CatalogError } from "@/server/catalog/catalog-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  price: z.number().int().min(0).optional(),
  originalPrice: z.number().int().min(0).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  image: z.string().max(500).optional().nullable(),
  amharicName: z.string().max(120).optional().nullable(),
  family: z.string().max(80).optional().nullable(),
  sizePrices: z.record(z.string(), z.number().int().min(0)).optional().nullable(),
  stock: z.number().int().min(0).optional().nullable(),
  available: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = updateSchema.parse(await request.json());
    const product = await updateProductForBusiness({ actorId: user.id, actorRoles: user.roles, productId: id, ...body });
    return jsonOk({ product });
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const result = await deleteProductForBusiness({ actorId: user.id, actorRoles: user.roles, productId: id });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
