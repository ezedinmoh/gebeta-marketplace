import { getUserBySessionToken } from "@/server/auth/auth-service";
import { getCustomerSummary } from "@/server/customer/summary-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const summary = await getCustomerSummary(user.id);
    return jsonOk({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}
