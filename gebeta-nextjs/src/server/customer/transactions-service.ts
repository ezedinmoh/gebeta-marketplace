import { prisma } from "../db/prisma";

export type CustomerTransactionDTO = {
  id: string;
  kind: "payment" | "refund";
  orderId: string;
  amount: number;
  currency: "ETB";
  status: string;
  provider: string | null;
  reference: string | null;
  createdAt: string;
};

export async function listCustomerTransactions(
  userId: string,
  limit = 50,
): Promise<CustomerTransactionDTO[]> {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const orders = await prisma.order.findMany({
    where: { customerId: userId },
    select: { id: true },
  });
  const orderIds = orders.map((o) => o.id);
  if (!orderIds.length) return [];

  const [payments, refunds] = await Promise.all([
    prisma.payment.findMany({
      where: { orderId: { in: orderIds } },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        provider: true,
        reference: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
    }),
    prisma.refund.findMany({
      where: { orderId: { in: orderIds } },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        reason: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
    }),
  ]);

  const merged: CustomerTransactionDTO[] = [
    ...payments.map((p) => ({
      id: p.id,
      kind: "payment" as const,
      orderId: p.orderId ?? "",
      amount: p.amount,
      currency: "ETB" as const,
      status: p.status,
      provider: p.provider,
      reference: p.reference,
      createdAt: p.createdAt.toISOString(),
    })),
    ...refunds.map((r) => ({
      id: r.id,
      kind: "refund" as const,
      orderId: r.orderId,
      amount: r.amount,
      currency: "ETB" as const,
      status: r.status,
      provider: null,
      reference: r.reason,
      createdAt: r.createdAt.toISOString(),
    })),
  ];

  merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return merged.slice(0, safeLimit);
}
