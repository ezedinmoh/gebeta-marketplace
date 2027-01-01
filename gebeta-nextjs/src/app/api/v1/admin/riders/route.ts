import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const isStaff = user.roles.includes("super_admin") || user.roles.includes("manager");
    if (!isStaff) return jsonError("FORBIDDEN", "Only Gebeta staff can list riders.", 403);

    const rows = await prisma.rider.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        userId: true,
        name: true,
        email: true,
        active: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    const riders = rows.map((r) => ({
      id: r.id,
      accountId: r.userId ?? "",
      name: r.name,
      email: r.email,
      active: r.active,
      online: r.active,
      zone: "Addis Ababa",
      createdAt: r.createdAt.toISOString(),
    }));
    return jsonOk({ riders });
  } catch (error) {
    return handleApiError(error);
  }
}
