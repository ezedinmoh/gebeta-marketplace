import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const token = extractSessionToken(request);
    const user = await getUserBySessionToken(token);
    if (!user) {
      return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    }
    return jsonOk({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
