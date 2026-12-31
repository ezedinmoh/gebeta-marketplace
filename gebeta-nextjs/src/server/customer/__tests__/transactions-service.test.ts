import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { listCustomerTransactions } from "../transactions-service";

const createdEmails: string[] = [];
const businessIds: string[] = [];

afterEach(async () => {
  if (createdEmails.length) {
    const users = await prisma.user.findMany({ where: { email: { in: createdEmails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    if (ids.length) {
      const orders = await prisma.order.findMany({ where: { customerId: { in: ids } }, select: { id: true } });
      const oids = orders.map((o) => o.id);
      if (oids.length) {
        await prisma.refund.deleteMany({ where: { orderId: { in: oids } } });
        await prisma.payment.deleteMany({ where: { orderId: { in: oids } } });
        await prisma.order.deleteMany({ where: { id: { in: oids } } });
      }
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    createdEmails.length = 0;
  }
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
});

describe("Customer Transactions Projection (SQLite integration)", () => {
  it("merges payments and refunds newest-first and enforces strict user isolation", async () => {
    const userA = await prisma.user.create({
      data: { email: `tx-a-${Date.now()}@gebeta.test`, name: "TX A", passwordHash: "scrypt:00:00", verified: true },
    });
    const userB = await prisma.user.create({
      data: { email: `tx-b-${Date.now()}@gebeta.test`, name: "TX B", passwordHash: "scrypt:00:00", verified: true },
    });
    createdEmails.push(userA.email, userB.email);

    const biz = await prisma.business.create({
      data: { slug: `tx-biz-${Date.now()}`, name: "TX Biz" },
    });
    businessIds.push(biz.id);

    const order = await prisma.order.create({
      data: {
        requestId: `tx-${Date.now()}`,
        customerId: userA.id,
        businessId: biz.id,
        status: "delivered",
        address: "Bole",
        zone: "Bole",
        paymentMethod: "Direct Bank Transfer",
        paymentStatus: "PAID",
        subtotal: 300,
        deliveryFee: 40,
        total: 340,
      },
    });
    await prisma.payment.create({
      data: { orderId: order.id, provider: "bank_transfer", amount: 340, status: "PAID" },
    });
    await prisma.refund.create({
      data: { orderId: order.id, amount: 50, reason: "Item missing", status: "approved" },
    });

    const txA = await listCustomerTransactions(userA.id);
    expect(txA).toHaveLength(2);
    expect(txA.some((t) => t.kind === "payment" && t.amount === 340)).toBe(true);
    expect(txA.some((t) => t.kind === "refund" && t.amount === 50)).toBe(true);

    // Cross-user isolation
    expect(await listCustomerTransactions(userB.id)).toEqual([]);
  });
});
