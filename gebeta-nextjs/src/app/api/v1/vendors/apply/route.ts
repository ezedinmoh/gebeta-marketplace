import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { submitSellerApplication, CatalogError } from "@/server/catalog/catalog-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  businessName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const application = await submitSellerApplication({
      applicantId: user.id,
      businessName: body.businessName,
      description: body.description ?? null,
    });
    return jsonOk({ application }, 201);
  } catch (error) {
    if (error instanceof CatalogError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
