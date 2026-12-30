import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { assignRiderToOrder, getLatestOrderLocation, recordLocationPing } from "../delivery-service";

const businessIds: string[] = [];
const orderIds: string[] = [];
const riderIds: string[] = [];

afterEach(async () => {
  if (orderIds.length) {
    await prisma.deliveryLocationPing.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.deliveryAssignment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    orderIds.length = 0;
  }
  if (riderIds.length) {
    await prisma.rider.deleteMany({ where: { id: { in: riderIds } } });
    riderIds.length = 0;
  }
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
});

describe("DeliveryService (SQLite integration)", () => {
  it("assigns rider and records latest GPS location ping", async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
    const biz = await prisma.business.create({
      data: { slug: `p5-biz-${Date.now()}`, name: "Delivery Biz" },
    });
    businessIds.push(biz.id);

    const rider = await prisma.rider.create({
      data: { name: "Test Rider", email: `rider-${Date.now()}@gebeta.test`, active: true },
    });
    riderIds.push(rider.id);

    const order = await prisma.order.create({
      data: {
        requestId: `p5-${Date.now()}`,
        customerId: customer.id,
        businessId: biz.id,
        status: "ready",
        address: "Bole, Addis",
        zone: "Bole",
        paymentMethod: "Chapa",
        subtotal: 200,
        deliveryFee: 40,
        total: 240,
      },
    });
    orderIds.push(order.id);

    await expect(
      assignRiderToOrder({ orderId: order.id, riderId: rider.id, actorRoles: ["customer"] }),
    ).rejects.toThrow(/Not authorized/i);

    const assignment = await assignRiderToOrder({
      orderId: order.id,
      riderId: rider.id,
      actorRoles: ["delivery"],
    });
    expect(assignment.riderId).toBe(rider.id);

    await recordLocationPing({ orderId: order.id, riderId: rider.id, lat: 8.995, lng: 38.789 });
    const latest = await getLatestOrderLocation(order.id);
    expect(latest?.lat).toBeCloseTo(8.995);
    expect(latest?.lng).toBeCloseTo(38.789);
  });
});
