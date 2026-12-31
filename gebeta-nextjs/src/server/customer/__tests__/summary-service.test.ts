import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { getCustomerSummary } from "../summary-service";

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
        await prisma.order.deleteMany({ where: { id: { in: oids } } });
      }
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
      await prisma.supportTicket.deleteMany({ where: { customerId: { in: ids } } });
      await prisma.review.deleteMany({ where: { authorId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    createdEmails.length = 0;
  }
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
});

describe("Customer Summary Read Model (SQLite integration)", () => {
  it("computes accurate order counts, net spend, notifications, and enforces cross-user isolation", async () => {
    const emailA = `sum-a-${Date.now()}@gebeta.test`;
    const emailB = `sum-b-${Date.now()}@gebeta.test`;
    createdEmails.push(emailA, emailB);

    const userA = await prisma.user.create({
      data: { email: emailA, name: "User A", passwordHash: "scrypt:00:00", verified: true },
    });
    const userB = await prisma.user.create({
      data: { email: emailB, name: "User B", passwordHash: "scrypt:00:00", verified: true },
    });
    const biz = await prisma.business.create({
      data: { slug: `sum-biz-${Date.now()}`, name: "Summary Biz" },
    });
    businessIds.push(biz.id);

    const paidOrder = await prisma.order.create({
      data: {
        requestId: `sum-1-${Date.now()}`,
        customerId: userA.id,
        businessId: biz.id,
        status: "delivered",
        address: "Bole",
        zone: "Bole",
        paymentMethod: "Direct Bank Transfer",
        paymentStatus: "PAID",
        subtotal: 400,
        deliveryFee: 40,
        total: 440,
      },
    });
    await prisma.order.create({
      data: {
        requestId: `sum-2-${Date.now()}`,
        customerId: userA.id,
        businessId: biz.id,
        status: "placed",
        address: "Bole",
        zone: "Bole",
        paymentMethod: "Direct Bank Transfer",
        paymentStatus: "PENDING",
        subtotal: 200,
        deliveryFee: 40,
        total: 240,
      },
    });
    await prisma.refund.create({
      data: {
        orderId: paidOrder.id,
        amount: 100,
        reason: "Partial refund",
        status: "approved",
      },
    });
    await prisma.notification.create({
      data: { userId: userA.id, title: "Order update", body: "Delivered", read: false },
    });
    await prisma.supportTicket.create({
      data: { customerId: userA.id, subject: "Help", status: "open" },
    });

    const summaryA = await getCustomerSummary(userA.id);
    expect(summaryA.orders).toEqual({ total: 2, active: 1, delivered: 1, cancelled: 0 });
    expect(summaryA.spending).toEqual({ currency: "ETB", grossPaid: 440, refunded: 100, netSpend: 340 });
    expect(summaryA.notifications.unreadCount).toBe(1);
    expect(summaryA.support.openTickets).toBe(1);
    expect("passwordHash" in summaryA.profile).toBe(false);

    // Cross-user isolation: User B sees zero of User A's records
    const summaryB = await getCustomerSummary(userB.id);
    expect(summaryB.orders).toEqual({ total: 0, active: 0, delivered: 0, cancelled: 0 });
    expect(summaryB.spending).toEqual({ currency: "ETB", grossPaid: 0, refunded: 0, netSpend: 0 });
    expect(summaryB.notifications.unreadCount).toBe(0);
    expect(summaryB.support.openTickets).toBe(0);
  });
});
