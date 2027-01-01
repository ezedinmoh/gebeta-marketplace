import { prisma } from "@/server/db/prisma";
import { handleApiError, jsonOk } from "@/server/api/http";

/**
 * Public read endpoint returning ONLY active receiving payment accounts
 * configured by Gebeta Admins in Neon PostgreSQL. Zero hardcoded numbers.
 */
export async function GET() {
  try {
    const accounts = await prisma.paymentAccount.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        paymentMethod: true,
        provider: true,
        bankName: true,
        accountHolder: true,
        accountNumber: true,
        branch: true,
        instructions: true,
        currency: true,
      },
    });
    return jsonOk({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}
