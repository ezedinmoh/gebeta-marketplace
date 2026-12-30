import { listAvailableProducts } from "@/server/catalog/catalog-service";
import { handleApiError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const businessId = url.searchParams.get("businessId") ?? undefined;
    const categoryId = url.searchParams.get("categoryId") ?? undefined;
    const products = await listAvailableProducts({ businessId, categoryId });
    return jsonOk({ products });
  } catch (error) {
    return handleApiError(error);
  }
}
