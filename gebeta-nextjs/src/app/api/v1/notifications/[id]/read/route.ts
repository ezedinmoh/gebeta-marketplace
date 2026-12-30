import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);

    const { id } = await context.params;
    const updated = await prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { read: true, readAt: new Date() },
    });
    if (updated.count === 0) {
      return jsonError("NOT_FOUND", "Notification not found.", 404);
    }
    return jsonOk({ read: true });
  } catch (error) {
    return handleApiError(error);
  }
}
