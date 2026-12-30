import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);

    const result = await prisma.notification.updateMany({
      where: { userId: user.id, read: false },
      data: { read: true, readAt: new Date() },
    });
    return jsonOk({ updatedCount: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}
