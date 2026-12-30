import { listActiveBusinesses } from "@/server/catalog/catalog-service";
import { handleApiError, jsonOk } from "@/server/api/http";

export async function GET() {
  try {
    const vendors = await listActiveBusinesses();
    return jsonOk({ vendors });
  } catch (error) {
    return handleApiError(error);
  }
}
