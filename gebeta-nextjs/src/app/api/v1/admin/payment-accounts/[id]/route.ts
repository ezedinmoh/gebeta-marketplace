import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const updateSchema = z.object({
  paymentMethod: z.enum(["Direct Bank Transfer", "Telebirr", "CBE Birr"]).optional(),
  provider: z.string().trim().min(2).max(40).optional(),
  bankName: z.string().trim().min(2).max(100).optional(),
  accountHolder: z.string().trim().min(2).max(120).optional(),
  accountNumber: z.string().trim().min(4).max(60).optional(),
  branch: z.string().trim().max(100).nullable().optional(),
  instructions: z.string().trim().max(500).nullable().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

function isAdmin(roles: readonly string[]) {
  return roles.includes("super_admin") || roles.includes("manager");
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!isAdmin(user.roles)) return jsonError("FORBIDDEN", "Admin access required.", 403);
    const body = updateSchema.parse(await request.json());
    const existing = await prisma.paymentAccount.findUnique({ where: { id } });
    if (!existing) return jsonError("NOT_FOUND", "Payment account not found.", 404);
    const account = await prisma.$transaction(async (tx) => {
      const updated = await tx.paymentAccount.update({
        where: { id },
        data: {
          ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod } : {}),
          ...(body.provider !== undefined ? { provider: body.provider } : {}),
          ...(body.bankName !== undefined ? { bankName: body.bankName } : {}),
          ...(body.accountHolder !== undefined ? { accountHolder: body.accountHolder } : {}),
          ...(body.accountNumber !== undefined ? { accountNumber: body.accountNumber } : {}),
          ...(body.branch !== undefined ? { branch: body.branch } : {}),
          ...(body.instructions !== undefined ? { instructions: body.instructions } : {}),
          ...(body.active !== undefined ? { active: body.active } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "payment_account.updated",
          resource: "payment_account",
          resourceId: id,
          metadata: JSON.stringify({ active: updated.active, provider: updated.provider }),
        },
      });
      return updated;
    });
    return jsonOk({ account });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!isAdmin(user.roles)) return jsonError("FORBIDDEN", "Admin access required.", 403);
    const existing = await prisma.paymentAccount.findUnique({ where: { id } });
    if (!existing) return jsonError("NOT_FOUND", "Payment account not found.", 404);
    await prisma.$transaction(async (tx) => {
      await tx.paymentAccount.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "payment_account.deleted",
          resource: "payment_account",
          resourceId: id,
          metadata: JSON.stringify({ provider: existing.provider }),
        },
      });
    });
    return jsonOk({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
