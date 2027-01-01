import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { prisma } from "@/server/db/prisma";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const createSchema = z.object({
  paymentMethod: z.enum(["Direct Bank Transfer", "Telebirr", "CBE Birr"]).default("Direct Bank Transfer"),
  provider: z.string().trim().min(2).max(40),
  bankName: z.string().trim().min(2).max(100),
  accountHolder: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().min(4).max(60),
  branch: z.string().trim().max(100).nullable().optional(),
  instructions: z.string().trim().max(500).nullable().optional(),
  currency: z.string().trim().min(3).max(6).default("ETB"),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

function isAdmin(roles: readonly string[]) {
  return roles.includes("super_admin") || roles.includes("manager");
}

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!isAdmin(user.roles)) return jsonError("FORBIDDEN", "Admin access required.", 403);
    const accounts = await prisma.paymentAccount.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return jsonOk({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    if (!isAdmin(user.roles)) return jsonError("FORBIDDEN", "Admin access required.", 403);
    const body = createSchema.parse(await request.json());
    const account = await prisma.$transaction(async (tx) => {
      const created = await tx.paymentAccount.create({
        data: {
          paymentMethod: body.paymentMethod,
          provider: body.provider,
          bankName: body.bankName,
          accountHolder: body.accountHolder,
          accountNumber: body.accountNumber,
          branch: body.branch ?? null,
          instructions: body.instructions ?? null,
          currency: body.currency,
          active: body.active,
          sortOrder: body.sortOrder,
          createdById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "payment_account.created",
          resource: "payment_account",
          resourceId: created.id,
          metadata: JSON.stringify({ provider: created.provider, bankName: created.bankName }),
        },
      });
      return created;
    });
    return jsonOk({ account }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
