import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const unreadCount = await prisma.notification.count({ where: { userId: user.id, read: false } });
    return jsonOk({ unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}
