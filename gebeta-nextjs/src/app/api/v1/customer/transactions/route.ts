import { getUserBySessionToken } from "@/server/auth/auth-service";
import { listCustomerTransactions } from "@/server/customer/transactions-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const limitParam = Number(new URL(request.url).searchParams.get("limit") ?? 50);
    const transactions = await listCustomerTransactions(
      user.id,
      Number.isFinite(limitParam) ? limitParam : 50,
    );
    return jsonOk({ transactions });
  } catch (error) {
    return handleApiError(error);
  }
}
