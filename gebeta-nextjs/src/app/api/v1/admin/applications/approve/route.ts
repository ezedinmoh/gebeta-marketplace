import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { approveSellerApplication, CatalogError } from "@/server/catalog/catalog-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({ applicationId: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const result = await approveSellerApplication({
      applicationId: body.applicationId,
      actorId: user.id,
      actorRoles: user.roles,
    });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
