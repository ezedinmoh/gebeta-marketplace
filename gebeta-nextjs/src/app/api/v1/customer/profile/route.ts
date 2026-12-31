import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional().nullable(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);

    const body = updateSchema.parse(await request.json());
    const data: { name?: string; phone?: string | null } = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.phone !== undefined) {
      const normalized = body.phone?.trim() || null;
      if (normalized) {
        const conflict = await prisma.user.findFirst({
          where: { phone: normalized, id: { not: user.id } },
          select: { id: true },
        });
        if (conflict) {
          return jsonError("PHONE_TAKEN", "Another account already uses this phone number.", 409);
        }
      }
      data.phone = normalized;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      include: { roles: { include: { role: true } } },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "user.profile_update",
        resource: "user",
        resourceId: user.id,
      },
    });

    return jsonOk({
      user: {
        id: updated.id,
        email: updated.email,
        phone: updated.phone,
        name: updated.name,
        verified: updated.verified,
        status: updated.status,
        roles: updated.roles.map((r) => r.role.name),
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const POST = PATCH;
