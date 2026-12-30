import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  listCustomerOrders,
  placeCheckout,
  transitionOrderStatus,
} from "../order-service";

const businessIds: string[] = [];
const checkoutIds: string[] = [];

afterEach(async () => {
  if (checkoutIds.length) {
    await prisma.notification.deleteMany({ where: { data: { contains: checkoutIds[0]! } } });
    await prisma.auditLog.deleteMany({ where: { resource: "checkout", resourceId: { in: checkoutIds } } });
    await prisma.promotionRedemption.deleteMany({ where: { orderId: { in: (await prisma.order.findMany({ where: { checkoutId: { in: checkoutIds } }, select: { id: true } })).map((o) => o.id) } } });
    await prisma.payment.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.order.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.checkout.deleteMany({ where: { id: { in: checkoutIds } } });
    checkoutIds.length = 0;
  }
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
});

describe("OrderService (SQLite integration)", () => {
  it("splits multi-shop carts into seller orders under a parent checkout, computes server totals, enforces idempotency and state transitions", async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
    const seller = await prisma.user.findUniqueOrThrow({ where: { email: "seller@gebeta.com" } });
    const rider = await prisma.user.findUniqueOrThrow({ where: { email: "rider@gebeta.com" } });

    const b1 = await prisma.business.create({
      data: { slug: `p3-b1-${Date.now()}`, name: "Shop One", ownerId: seller.id, deliveryFee: 40, deliveryMinutes: 20 },
    });
    const b2 = await prisma.business.create({
      data: { slug: `p3-b2-${Date.now()}`, name: "Shop Two", ownerId: seller.id, deliveryFee: 50, deliveryMinutes: 25 },
    });
    businessIds.push(b1.id, b2.id);

    const p1 = await prisma.product.create({
      data: { businessId: b1.id, name: "Burger", price: 300, available: true },
    });
    const p2 = await prisma.product.create({
      data: { businessId: b2.id, name: "Juice", price: 150, available: true },
    });

    const requestId = `req-${Date.now()}`;
    const result = await placeCheckout({
      customerId: customer.id,
      requestId,
      address: "Bole Medhanialem, Addis Ababa",
      zone: "Bole",
      customerName: "Test Customer",
      customerPhone: "+251911234567",
      paymentMethod: "Chapa",
      items: [
        { productId: p1.id, quantity: 2 },
        { productId: p2.id, quantity: 1 },
      ],
    });

    checkoutIds.push(result.checkout.id);
    const { checkout, orders } = result;

    // One parent checkout
    expect(checkout.customerId).toBe(customer.id);
    expect(checkout.total).toBe(checkout.subtotal + checkout.deliveryFee - checkout.discount + checkout.serviceFee);

    // Two seller orders
    expect(orders).toHaveLength(2);
    const o1 = orders.find((o) => o.businessId === b1.id)!;
    const o2 = orders.find((o) => o.businessId === b2.id)!;
    expect(o1).toBeDefined();
    expect(o2).toBeDefined();
    expect(o1.subtotal).toBe(600); // 300 * 2
    expect(o1.deliveryFee).toBe(40); // Bole zone surcharge = 0
    expect(o1.total).toBe(640);
    expect(o2.subtotal).toBe(150);
    expect(o2.total).toBe(200); // 150 + 50 delivery

    // Parent checkout totals = sum of seller orders
    expect(checkout.subtotal).toBe(750);
    expect(checkout.deliveryFee).toBe(90);
    expect(checkout.total).toBe(840);

    // Items snapshotted on seller orders
    expect(o1.items.length).toBe(1);
    expect(o1.items[0]!.name).toBe("Burger");
    expect(o1.items[0]!.unitPrice).toBe(300);
    expect(o1.items[0]!.finalPrice).toBe(300);

    // Payment record created
    const payment = await prisma.payment.findUnique({ where: { checkoutId: checkout.id } });
    expect(payment).not.toBeNull();
    expect(payment!.amount).toBe(840);

    // Idempotent retry returns the exact same checkout
    const retry = await placeCheckout({
      customerId: customer.id,
      requestId,
      address: "Bole Medhanialem, Addis Ababa",
      zone: "Bole",
      customerName: "Test Customer",
      customerPhone: "+251911234567",
      paymentMethod: "Chapa",
      items: [
        { productId: p1.id, quantity: 2 },
        { productId: p2.id, quantity: 1 },
      ],
    });
    expect(retry.checkout.id).toBe(checkout.id);
    expect(retry.orders.length).toBe(2);

    // Payload mismatch on retry throws
    await expect(
      placeCheckout({
        customerId: customer.id,
        requestId,
        address: "Different Address Here!",
        zone: "Bole",
        customerName: "Test Customer",
        customerPhone: "+251911234567",
        paymentMethod: "Chapa",
        items: [{ productId: p1.id, quantity: 2 }],
      }),
    ).rejects.toThrow(/Checkout details changed/i);

    // Invalid jump blocked: placed -> delivered
    await expect(
      transitionOrderStatus({
        orderId: o1.id,
        nextStatus: "delivered",
        actorId: rider.id,
        actorRoles: ["delivery"],
      }),
    ).rejects.toThrow(/Cannot transition/i);

    // Valid lifecycle: placed -> accepted -> ready
    await transitionOrderStatus({ orderId: o1.id, nextStatus: "accepted", actorId: seller.id, actorRoles: ["seller"] });
    await transitionOrderStatus({ orderId: o1.id, nextStatus: "ready", actorId: seller.id, actorRoles: ["seller"] });

    // Delivery requires PAID status
    await expect(
      transitionOrderStatus({ orderId: o1.id, nextStatus: "picked_up", actorId: rider.id, actorRoles: ["delivery"] }),
    ).rejects.toThrow(/Complete payment verification/i);

    // Mark payment PAID then proceed
    await prisma.payment.update({ where: { checkoutId: checkout.id }, data: { status: "PAID" } });
    await prisma.order.update({ where: { id: o1.id }, data: { paymentStatus: "PAID" } });

    await transitionOrderStatus({ orderId: o1.id, nextStatus: "picked_up", actorId: rider.id, actorRoles: ["delivery"] });
    const delivered = await transitionOrderStatus({
      orderId: o1.id,
      nextStatus: "delivered",
      actorId: rider.id,
      actorRoles: ["delivery"],
    });
    expect(delivered.status).toBe("delivered");

    // Customer can list all their orders
    const customerOrders = await listCustomerOrders(customer.id);
    expect(customerOrders.some((o) => o.id === o1.id)).toBe(true);
  });
});
