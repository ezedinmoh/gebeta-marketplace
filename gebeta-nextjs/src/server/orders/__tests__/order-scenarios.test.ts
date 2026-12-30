/**
 * End-to-end order scenario integration tests (SQLite).
 *
 * Covers:
 * - Single seller / multiple products one seller
 * - Multiple sellers in one cart
 * - Seller (vendor) discount (promo code)
 * - Gebeta platform-wide promotion
 * - Service fee applied per seller
 * - Payment rejection
 * - Payment approval
 * - Seller fulfillment lifecycle
 * - Cross-customer access denial
 * - Cross-seller access denial
 * - Insufficient stock
 * - Expired promotions
 * - Duplicate checkout submission (idempotency)
 */
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { placeCheckout, transitionOrderStatus, getCheckoutDetail, listSellerOrders, getSellerOrder, listAdminCheckouts } from "../order-service";
import { reviewBankTransfer, submitReceipt, getPaymentForCheckout, getPaymentById } from "../../payments/payment-service";
import { updateFeeConfig } from "../../payments/fee-service";
import { assignRiderToOrder } from "../../delivery/delivery-service";

const businessIds: string[] = [];
const checkoutIds: string[] = [];
const promotionIds: string[] = [];
const strayOrderIds: string[] = [];
const riderIds: string[] = [];

afterEach(async () => {
  if (checkoutIds.length) {
    await prisma.notification.deleteMany({ where: { data: { contains: checkoutIds[0]! } } });
    await prisma.auditLog.deleteMany({ where: { resource: "checkout", resourceId: { in: checkoutIds } } });
    const orderIds = (await prisma.order.findMany({ where: { checkoutId: { in: checkoutIds } }, select: { id: true } })).map((o) => o.id);
    if (orderIds.length) {
      await prisma.promotionRedemption.deleteMany({ where: { orderId: { in: orderIds } } });
      await prisma.auditLog.deleteMany({ where: { resource: "order", resourceId: { in: orderIds } } });
    }
    await prisma.refund.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.payment.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.order.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
    await prisma.checkout.deleteMany({ where: { id: { in: checkoutIds } } });
    checkoutIds.length = 0;
  }
  if (strayOrderIds.length) {
    await prisma.deliveryAssignment.deleteMany({ where: { orderId: { in: strayOrderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: strayOrderIds } } });
    strayOrderIds.length = 0;
  }
  if (riderIds.length) {
    await prisma.rider.deleteMany({ where: { id: { in: riderIds } } });
    riderIds.length = 0;
  }
  if (businessIds.length) {
    await prisma.product.deleteMany({ where: { businessId: { in: businessIds } } });
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
  if (promotionIds.length) {
    await prisma.promotion.deleteMany({ where: { id: { in: promotionIds } } });
    promotionIds.length = 0;
  }
  // reset platform fee to 0 so tests are isolated
  await prisma.feeConfig.upsert({ where: { key: "platform" }, update: { serviceFee: 0 }, create: { key: "platform", serviceFee: 0, currency: "ETB" } });
});

// ─── helpers ───────────────────────────────────────────────────────────────

function reqId() {
  return `req-scen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function users() {
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
  const seller = await prisma.user.findUniqueOrThrow({ where: { email: "seller@gebeta.com" } });
  const manager = await prisma.user.findUniqueOrThrow({ where: { email: "manager@gebeta.com" } });
  const rider = await prisma.user.findUniqueOrThrow({ where: { email: "rider@gebeta.com" } });
  return { customer, seller, manager, rider };
}

async function makeBusiness(ownerId: string, opts: { fee?: number; minutes?: number; slug?: string } = {}) {
  const ts = `${Date.now()}${Math.random().toString(36).slice(2, 5)}`;
  const biz = await prisma.business.create({
    data: {
      slug: opts.slug ?? `scen-biz-${ts}`,
      name: `Scenario Shop ${ts}`,
      ownerId,
      deliveryFee: opts.fee ?? 40,
      deliveryMinutes: opts.minutes ?? 20,
    },
  });
  businessIds.push(biz.id);
  return biz;
}

async function makeProduct(businessId: string, opts: { price?: number; stock?: number | null; available?: boolean; sizePrices?: string; categoryId?: string | null } = {}) {
  return prisma.product.create({
    data: {
      businessId,
      name: `Product ${Math.random().toString(36).slice(2, 6)}`,
      price: opts.price ?? 200,
      available: opts.available ?? true,
      stock: opts.stock ?? null,
      sizePrices: opts.sizePrices ?? null,
      categoryId: opts.categoryId ?? null,
    },
  });
}

async function makePromo(businessId: string | null, opts: { code?: string; discountType?: string; discountValue?: number; minSubtotal?: number; maxUses?: number | null; expiresAt?: Date | null } = {}) {
  const code = opts.code ?? `TESTPROMO${Date.now().toString().slice(-5)}`;
  const promo = await prisma.promotion.create({
    data: {
      code,
      title: "Test Promo",
      discountType: opts.discountType ?? "fixed",
      discountValue: opts.discountValue ?? 50,
      businessId: businessId,
      minSubtotal: opts.minSubtotal ?? 0,
      maxUses: opts.maxUses ?? null,
      active: true,
      expiresAt: opts.expiresAt ?? null,
    },
  });
  promotionIds.push(promo.id);
  return promo;
}

// ─── Scenario 1: single seller, single product ──────────────────────────────

describe("Scenario: single seller, single product", () => {
  it("places an order with correct snapshot totals and no discount", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 300 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Medhanialem 123",
      zone: "Bole",
      customerName: "Solo Buyer",
      customerPhone: "+251911111111",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);

    expect(result.orders).toHaveLength(1);
    expect(result.checkout.subtotal).toBe(300);
    expect(result.checkout.deliveryFee).toBe(40); // Bole zone surcharge = 0
    expect(result.checkout.discount).toBe(0);
    expect(result.checkout.serviceFee).toBe(0);
    expect(result.checkout.total).toBe(340);
    expect(result.payment!.amount).toBe(340);

    // Snapshot on order item
    const item = result.orders[0]!.items[0]!;
    expect(item.unitPrice).toBe(300);
    expect(item.finalPrice).toBe(300);
    expect(item.name).toBe(product.name);
  });
});

// ─── Scenario 2: single seller, multiple products ───────────────────────────

describe("Scenario: single seller, multiple products", () => {
  it("aggregates items within one seller order", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const p1 = await makeProduct(biz.id, { price: 200 });
    const p2 = await makeProduct(biz.id, { price: 150 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Kazanchis Square 55",
      zone: "Kazanchis",
      customerName: "Multi Buyer",
      customerPhone: "+251922222222",
      paymentMethod: "Chapa",
      items: [
        { productId: p1.id, quantity: 2 },
        { productId: p2.id, quantity: 3 },
      ],
    });
    checkoutIds.push(result.checkout.id);

    expect(result.orders).toHaveLength(1);
    // subtotal = 200*2 + 150*3 = 850; deliveryFee = 40 + 10 (Kazanchis) = 50
    expect(result.checkout.subtotal).toBe(850);
    expect(result.checkout.deliveryFee).toBe(50);
    expect(result.checkout.total).toBe(900);
    expect(result.orders[0]!.items).toHaveLength(2);
  });
});

// ─── Scenario 3: multiple sellers ─────────────────────────────────────────

describe("Scenario: multiple sellers in one cart", () => {
  it("creates separate seller orders with independent delivery fees and correct parent totals", async () => {
    const { customer, seller } = await users();
    const biz1 = await makeBusiness(seller.id, { fee: 40, minutes: 20 });
    const biz2 = await makeBusiness(seller.id, { fee: 60, minutes: 30 });
    const p1 = await makeProduct(biz1.id, { price: 200 });
    const p2 = await makeProduct(biz2.id, { price: 300 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "CMC Main Street 7",
      zone: "CMC",
      customerName: "Multi Seller Buyer",
      customerPhone: "+251933333333",
      paymentMethod: "Chapa",
      items: [
        { productId: p1.id, quantity: 1 },
        { productId: p2.id, quantity: 1 },
      ],
    });
    checkoutIds.push(result.checkout.id);

    expect(result.orders).toHaveLength(2);
    const o1 = result.orders.find((o) => o.businessId === biz1.id)!;
    const o2 = result.orders.find((o) => o.businessId === biz2.id)!;

    // CMC zone: fee=25, minutes=5
    expect(o1.subtotal).toBe(200);
    expect(o1.deliveryFee).toBe(40 + 25); // 65
    expect(o1.total).toBe(200 + 65); // 265

    expect(o2.subtotal).toBe(300);
    expect(o2.deliveryFee).toBe(60 + 25); // 85
    expect(o2.total).toBe(300 + 85); // 385

    // Parent totals = sum of seller orders
    expect(result.checkout.subtotal).toBe(500);
    expect(result.checkout.deliveryFee).toBe(150);
    expect(result.checkout.total).toBe(650);

    // Delivery minutes = max of (20+5)=25 and (30+5)=35 → 35
    expect(result.orders.reduce((m, o) => Math.max(m, o.deliveryMinutes), 0)).toBe(35);
  });
});

// ─── Scenario 4: seller (vendor) coupon discount ─────────────────────────

describe("Scenario: seller discount via promo code", () => {
  it("applies fixed discount to target seller subtotal, capped at that subtotal", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 400 });
    const promo = await makePromo(biz.id, { discountType: "fixed", discountValue: 100, minSubtotal: 300 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Road 99",
      zone: "Bole",
      customerName: "Promo User",
      customerPhone: "+251944444444",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);

    expect(result.checkout.discount).toBe(100);
    expect(result.checkout.total).toBe(400 + 40 - 100); // 340
    expect(result.orders[0]!.discount).toBe(100);
  });

  it("applies percent discount and caps at the target subtotal", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 500 });
    const promo = await makePromo(biz.id, { discountType: "percent", discountValue: 20, minSubtotal: 100 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Piassa Sq 10",
      zone: "Piassa",
      customerName: "Percent Promo",
      customerPhone: "+251955555555",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);

    // 20% of 500 = 100; delivery = 40 + 15 = 55
    expect(result.checkout.discount).toBe(100);
    expect(result.checkout.total).toBe(500 + 55 - 100); // 455
  });

  it("rejects promo below minimum subtotal", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 100 });
    const promo = await makePromo(biz.id, { discountType: "fixed", discountValue: 50, minSubtotal: 500 });

    // placeCheckout should succeed but with no discount (message, not an error)
    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Sarbet Ave 5",
      zone: "Sarbet",
      customerName: "Below Min",
      customerPhone: "+251966666666",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);
    // Promo message indicates not applied; discount stays 0
    expect(result.checkout.discount).toBe(0);
  });
});

// ─── Scenario 5: Gebeta platform-wide promotion ───────────────────────────

describe("Scenario: Gebeta platform-wide (no businessId) promotion", () => {
  it("applies a fixed Gebeta promotion against the cart subtotal", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 300 });
    const promo = await makePromo(null, { discountType: "fixed", discountValue: 50, minSubtotal: 100 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Main 11",
      zone: "Bole",
      customerName: "Platform Promo",
      customerPhone: "+251977777777",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);
    expect(result.checkout.discount).toBe(50);
    expect(result.checkout.total).toBe(300 + 40 - 50); // 290
    expect(result.orders[0]!.discount).toBe(50);
    expect(result.checkout.promoCode).toBe(promo.code);

    // Exactly one redemption row per checkout, not one per seller order
    const redemptions = await prisma.promotionRedemption.count({
      where: { promotionId: promo.id, orderId: result.orders[0]!.id },
    });
    expect(redemptions).toBe(1);
  });

  it("allocates a platform promotion across seller orders, capped at each seller subtotal", async () => {
    const { customer, seller } = await users();
    const biz1 = await makeBusiness(seller.id, { fee: 40 });
    const biz2 = await makeBusiness(seller.id, { fee: 50 });
    const p1 = await makeProduct(biz1.id, { price: 120 }); // small seller share
    const p2 = await makeProduct(biz2.id, { price: 400 });
    // discount larger than the first seller's subtotal: 150 vs subtotal 120
    const promo = await makePromo(null, { discountType: "fixed", discountValue: 150, minSubtotal: 0 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Alloc 21",
      zone: "Bole",
      customerName: "Alloc Promo",
      customerPhone: "+251978777778",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [
        { productId: p1.id, quantity: 1 },
        { productId: p2.id, quantity: 1 },
      ],
    });
    checkoutIds.push(result.checkout.id);

    const o1 = result.orders.find((o) => o.businessId === biz1.id)!;
    const o2 = result.orders.find((o) => o.businessId === biz2.id)!;
    // First seller capped at their subtotal (120), remainder flows to the second seller.
    expect(o1.discount).toBe(120);
    expect(o2.discount).toBe(30);
    expect(result.checkout.discount).toBe(150);
    expect(result.checkout.subtotal).toBe(520);
    expect(result.checkout.total).toBe(520 + 90 - 150); // 460
  });

  it("does not apply a platform promotion below the cart minimum", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id, { fee: 40 });
    const product = await makeProduct(biz.id, { price: 100 });
    const promo = await makePromo(null, { discountType: "fixed", discountValue: 50, minSubtotal: 500 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Min 31",
      zone: "Bole",
      customerName: "Platform Below Min",
      customerPhone: "+251979777779",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);
    expect(result.checkout.discount).toBe(0);
    expect(result.checkout.total).toBe(140);
  });
});

// ─── Scenario 6: service fee applied per seller ─────────────────────────

describe("Scenario: Gebeta service fee per seller order", () => {
  it("adds service fee to each seller order and to parent checkout total", async () => {
    const { customer, seller, manager } = await users();

    // Set a non-zero service fee
    await updateFeeConfig({ actorId: manager.id, actorRoles: ["manager"], serviceFee: 25 });

    const biz1 = await makeBusiness(seller.id, { fee: 40 });
    const biz2 = await makeBusiness(seller.id, { fee: 50 });
    const p1 = await makeProduct(biz1.id, { price: 200 });
    const p2 = await makeProduct(biz2.id, { price: 300 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Medhanialem 7",
      zone: "Bole",
      customerName: "Fee Test",
      customerPhone: "+251988888888",
      paymentMethod: "Chapa",
      items: [
        { productId: p1.id, quantity: 1 },
        { productId: p2.id, quantity: 1 },
      ],
    });
    checkoutIds.push(result.checkout.id);

    const o1 = result.orders.find((o) => o.businessId === biz1.id)!;
    const o2 = result.orders.find((o) => o.businessId === biz2.id)!;

    expect(o1.serviceFee).toBe(25);
    expect(o2.serviceFee).toBe(25);
    expect(result.checkout.serviceFee).toBe(50); // 25 * 2 sellers
    expect(result.checkout.total).toBe(result.checkout.subtotal + result.checkout.deliveryFee + result.checkout.serviceFee - result.checkout.discount);
  });

  it("seller cannot change service fee — only Gebeta staff can", async () => {
    const { seller } = await users();
    await expect(
      updateFeeConfig({ actorId: seller.id, actorRoles: ["seller"], serviceFee: 0 }),
    ).rejects.toThrow(/Only Gebeta staff/i);
  });
});

// ─── Scenario 7: payment rejection ──────────────────────────────────────

describe("Scenario: payment rejection", () => {
  it("manager rejects payment → checkout and all seller orders become REJECTED", async () => {
    const { customer, seller, manager } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });

    const { checkout, payment } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "CMC Road 1",
      zone: "CMC",
      customerName: "Rejection Test",
      customerPhone: "+251900000001",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    // Move to PENDING_VERIFICATION
    await prisma.payment.update({ where: { id: payment!.id }, data: { status: "PENDING_VERIFICATION" } });
    await prisma.checkout.update({ where: { id: checkout.id }, data: { paymentStatus: "PENDING_VERIFICATION" } });

    const rejected = await reviewBankTransfer({
      paymentId: payment!.id,
      actorId: manager.id,
      actorRoles: ["manager"],
      approve: false,
    });
    expect(rejected.status).toBe("REJECTED");

    const updatedCheckout = await prisma.checkout.findUniqueOrThrow({ where: { id: checkout.id } });
    expect(updatedCheckout.paymentStatus).toBe("REJECTED");
    const updatedOrders = await prisma.order.findMany({ where: { checkoutId: checkout.id } });
    for (const o of updatedOrders) {
      expect(o.paymentStatus).toBe("REJECTED");
    }
  });
});

// ─── Scenario 8: payment approval and delivery lifecycle ────────────────

describe("Scenario: payment approval then seller fulfillment", () => {
  it("flows from placed → accepted → ready → picked_up → delivered after PAID", async () => {
    const { customer, seller, manager, rider } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });

    const { checkout, orders, payment } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Kazanchis Old Post 3",
      zone: "Kazanchis",
      customerName: "Fulfillment User",
      customerPhone: "+251900000002",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);
    const orderId = orders[0]!.id;

    // Approve payment
    await prisma.payment.update({ where: { id: payment!.id }, data: { status: "PENDING_VERIFICATION" } });
    await prisma.checkout.update({ where: { id: checkout.id }, data: { paymentStatus: "PENDING_VERIFICATION" } });
    await reviewBankTransfer({ paymentId: payment!.id, actorId: manager.id, actorRoles: ["manager"], approve: true });

    // Seller cannot skip to picked_up
    await expect(
      transitionOrderStatus({ orderId, nextStatus: "picked_up", actorId: seller.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/Cannot transition/i);

    // Seller: placed → accepted → ready
    await transitionOrderStatus({ orderId, nextStatus: "accepted", actorId: seller.id, actorRoles: ["seller"] });
    await transitionOrderStatus({ orderId, nextStatus: "ready", actorId: seller.id, actorRoles: ["seller"] });

    // Rider: ready → picked_up → delivered
    await transitionOrderStatus({ orderId, nextStatus: "picked_up", actorId: rider.id, actorRoles: ["delivery"] });
    const done = await transitionOrderStatus({ orderId, nextStatus: "delivered", actorId: rider.id, actorRoles: ["delivery"] });
    expect(done.status).toBe("delivered");

    // Checkout status mirrors seller order status
    const updatedCheckout = await prisma.checkout.findUniqueOrThrow({ where: { id: checkout.id } });
    expect(updatedCheckout.status).toBe("delivered");
  });
});

// ─── Scenario 9: authorization — cross-customer access denied ─────────────

describe("Scenario: authorization — cross-customer cannot see another customer's checkout", () => {
  it("throws FORBIDDEN when a different customer tries to view the order", async () => {
    const { customer, seller } = await users();
    // Create a second customer
    let customer2 = await prisma.user.findUnique({ where: { email: "customer2-scen@gebeta.test" } });
    if (!customer2) {
      customer2 = await prisma.user.create({
        data: { email: "customer2-scen@gebeta.test", name: "Other Buyer", passwordHash: "x", verified: true },
      });
    }
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200 });

    const { checkout } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Test 100",
      zone: "Bole",
      customerName: "Owner",
      customerPhone: "+251900000003",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    await expect(
      getCheckoutDetail({ reference: checkout.id, actorId: customer2.id, actorRoles: ["customer"] }),
    ).rejects.toThrow(/FORBIDDEN|You do not have permission/i);

    // cleanup
    await prisma.user.delete({ where: { id: customer2.id } }).catch(() => null);
  });
});

// ─── Scenario 10: authorization — cross-seller access denied ─────────────

describe("Scenario: authorization — seller cannot see another seller's orders", () => {
  it("throws FORBIDDEN when a seller tries to view an order not belonging to their business", async () => {
    const { customer, seller, manager } = await users();

    // Create a second seller with their own business
    let seller2 = await prisma.user.findUnique({ where: { email: "seller2-scen@gebeta.test" } });
    if (!seller2) {
      seller2 = await prisma.user.create({
        data: { email: "seller2-scen@gebeta.test", name: "Other Seller", passwordHash: "x", verified: true },
      });
    }
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200 });

    const { checkout, orders } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Piassa Central 5",
      zone: "Piassa",
      customerName: "Owner Buyer",
      customerPhone: "+251900000004",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);
    const orderId = orders[0]!.id;

    // seller2 has no business → cannot get this order
    await expect(
      getSellerOrder({ orderId, actorId: seller2.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/FORBIDDEN|only view orders for your own shop/i);

    // listSellerOrders for seller2 (no business) should throw NO_BUSINESS
    await expect(
      listSellerOrders({ actorId: seller2.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/NO_BUSINESS|No shop is linked/i);

    // cleanup
    await prisma.user.delete({ where: { id: seller2.id } }).catch(() => null);
  });
});

// ─── Scenario 11: seller cannot modify payment status or fees ────────────

describe("Scenario: seller cannot modify payment status or fees", () => {
  it("seller review attempt throws FORBIDDEN (rule 6)", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });

    const { checkout, payment } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Sarbet Hill 2",
      zone: "Sarbet",
      customerName: "Auth Test",
      customerPhone: "+251900000005",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);
    await prisma.payment.update({ where: { id: payment!.id }, data: { status: "PENDING_VERIFICATION" } });

    await expect(
      reviewBankTransfer({ paymentId: payment!.id, actorId: seller.id, actorRoles: ["seller"], approve: true }),
    ).rejects.toThrow(/Only Gebeta staff/i);

    await expect(
      reviewBankTransfer({ paymentId: payment!.id, actorId: seller.id, actorRoles: ["seller"], approve: false }),
    ).rejects.toThrow(/Only Gebeta staff/i);
  });

  it("seller cannot update service fee", async () => {
    const { seller } = await users();
    await expect(
      updateFeeConfig({ actorId: seller.id, actorRoles: ["seller"], serviceFee: 100 }),
    ).rejects.toThrow(/Only Gebeta staff/i);
  });

  it("owning seller can VIEW payment status (read-only), unrelated seller cannot; admin listing is Gebeta-only", async () => {
    const { customer, seller, manager } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });

    const { checkout, payment } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "View Payment Ave 4",
      zone: "Bole",
      customerName: "View Payment",
      customerPhone: "+251900000015",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    // Owning seller and customer can read the payment status (rule 6 read path)
    const viaCheckout = await getPaymentForCheckout({ checkoutId: checkout.id, actorId: seller.id, actorRoles: ["seller"] });
    expect(viaCheckout!.status).toBe("PENDING");
    const viaId = await getPaymentById({ paymentId: payment!.id, actorId: customer.id, actorRoles: ["customer"] });
    expect(viaId.amount).toBe(payment!.amount);

    // Unrelated seller is denied
    let outsider = await prisma.user.findUnique({ where: { email: "seller2-scen@gebeta.test" } });
    if (!outsider) {
      outsider = await prisma.user.create({
        data: { email: "seller2-scen@gebeta.test", name: "Other Seller", passwordHash: "x", verified: true },
      });
    }
    await expect(
      getPaymentForCheckout({ checkoutId: checkout.id, actorId: outsider.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/FORBIDDEN|You do not have permission/i);
    await prisma.user.delete({ where: { id: outsider.id } }).catch(() => null);

    // Admin checkout listing is Gebeta-only; manager may list it
    await expect(
      listAdminCheckouts({ actorId: seller.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/FORBIDDEN|Only Gebeta staff/i);
    const adminList = await listAdminCheckouts({ actorId: manager.id, actorRoles: ["manager"] });
    expect(adminList.some((row) => row.id === checkout.id)).toBe(true);
  });
});

// ─── Scenario 12: insufficient stock ────────────────────────────────────

describe("Scenario: insufficient stock", () => {
  it("rejects checkout when quantity exceeds tracked stock", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200, stock: 2 });

    await expect(
      placeCheckout({
        customerId: customer.id,
        requestId: reqId(),
        address: "Bole Test 200",
        zone: "Bole",
        customerName: "Stock Test",
        customerPhone: "+251900000006",
        paymentMethod: "Chapa",
        items: [{ productId: product.id, quantity: 3 }], // stock = 2
      }),
    ).rejects.toThrow(/out of stock/i);
  });

  it("allows checkout when quantity equals tracked stock", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200, stock: 3 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Test 201",
      zone: "Bole",
      customerName: "Stock Test 2",
      customerPhone: "+251900000007",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 3 }],
    });
    checkoutIds.push(result.checkout.id);
    expect(result.orders[0]!.items[0]!.quantity).toBe(3);

    // stock should be decremented to 0
    const updated = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(updated.stock).toBe(0);
  });

  it("allows checkout when stock is null (untracked)", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200, stock: null });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Test 202",
      zone: "Bole",
      customerName: "Untracked Stock",
      customerPhone: "+251900000008",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 20 }],
    });
    checkoutIds.push(result.checkout.id);
    expect(result.orders[0]!.subtotal).toBe(200 * 20);
  });
});

// ─── Scenario 13: price change during checkout ──────────────────────────

describe("Scenario: price change does not affect historical snapshot", () => {
  it("order item unitPrice stays at the price that was current when checkout was placed", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });

    const result = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Bole Snapshot Road 1",
      zone: "Bole",
      customerName: "Snapshot Test",
      customerPhone: "+251900000009",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(result.checkout.id);
    expect(result.orders[0]!.items[0]!.unitPrice).toBe(300);

    // Admin changes the price after checkout
    await prisma.product.update({ where: { id: product.id }, data: { price: 999 } });

    // The existing order snapshot is unchanged
    const snap = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orders[0]!.id } });
    expect(snap.unitPrice).toBe(300);
    expect(result.checkout.total).toBe(340); // 300 + 40, unchanged

    // Revert price so test cleanup is clean
    await prisma.product.update({ where: { id: product.id }, data: { price: 300 } });
  });
});

// ─── Scenario 14: expired promotions ─────────────────────────────────────

describe("Scenario: expired promotions", () => {
  it("throws PROMO_EXPIRED when coupon is past its expiresAt date", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const expiredDate = new Date(Date.now() - 86_400_000); // yesterday
    const promo = await makePromo(biz.id, {
      discountType: "fixed",
      discountValue: 50,
      minSubtotal: 100,
      expiresAt: expiredDate,
    });

    await expect(
      placeCheckout({
        customerId: customer.id,
        requestId: reqId(),
        address: "Bole Exp Ave 1",
        zone: "Bole",
        customerName: "Expired Promo",
        customerPhone: "+251900000010",
        paymentMethod: "Chapa",
        promoCode: promo.code,
        items: [{ productId: product.id, quantity: 1 }],
      }),
    ).rejects.toThrow(/expired/i);
  });
});

// ─── Scenario 15: duplicate checkout submission ───────────────────────────

describe("Scenario: duplicate checkout submission (idempotency)", () => {
  it("returns the same checkout on exact retry", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const rid = reqId();

    const input = {
      customerId: customer.id,
      requestId: rid,
      address: "Idempotent Street 1",
      zone: "Bole",
      customerName: "Idempotent User",
      customerPhone: "+251900000011",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    };
    const first = await placeCheckout(input);
    checkoutIds.push(first.checkout.id);

    const second = await placeCheckout(input);
    expect(second.checkout.id).toBe(first.checkout.id);
    expect(second.orders.length).toBe(first.orders.length);

    // Payload mismatch throws
    await expect(
      placeCheckout({ ...input, address: "Different Street 999" }),
    ).rejects.toThrow(/Checkout details changed/i);
  });
});

// ─── Scenario 16: receipt magic byte validation ───────────────────────────

describe("Scenario: receipt validation (magic bytes)", () => {
  it("rejects JPEG with bad magic bytes", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const { checkout } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Receipt Test 1",
      zone: "Bole",
      customerName: "Receipt Tester",
      customerPhone: "+251900000012",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: customer.id,
        receiptBase64: Buffer.from("definitely not a jpeg").toString("base64"),
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow(/not a valid JPG/i);
  });

  it("rejects PDF with missing %PDF- header", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const { checkout } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Receipt Test 2",
      zone: "Bole",
      customerName: "Receipt Tester 2",
      customerPhone: "+251900000013",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: customer.id,
        receiptBase64: Buffer.from("not a real pdf file").toString("base64"),
        mimeType: "application/pdf",
      }),
    ).rejects.toThrow(/not a valid PDF/i);
  });

  it("rejects receipt from a non-owner", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const { checkout } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Receipt Test 3",
      zone: "Bole",
      customerName: "Receipt Tester 3",
      customerPhone: "+251900000014",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);

    // seller tries to submit the customer's receipt
    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: seller.id,
        receiptBase64: Buffer.from("%PDF-1.4").toString("base64"),
        mimeType: "application/pdf",
      }),
    ).rejects.toThrow(/Only the customer/i);
  });
});

// ─── Scenario 17: transaction rollback on mid-flight failure ────────────

describe("Scenario: order creation transaction rolls back atomically", () => {
  it("leaves no checkout, payment, redemption, or inventory change when the transaction aborts", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200, stock: 5 });

    // Pre-existing seller order sharing the (requestId, customerId, businessId) key
    // forces the Order unique constraint to fail *inside* the checkout transaction.
    const rid = reqId();
    const stray = await prisma.order.create({
      data: {
        requestId: rid,
        customerId: customer.id,
        businessId: biz.id,
        status: "delivered",
        address: "Stray Row 1",
        zone: "Bole",
        paymentMethod: "Chapa",
        paymentStatus: "PAID",
        subtotal: 200,
        deliveryFee: 40,
        total: 240,
      },
    });
    strayOrderIds.push(stray.id);

    await expect(
      placeCheckout({
        customerId: customer.id,
        requestId: rid,
        address: "Rollback Street 1",
        zone: "Bole",
        customerName: "Rollback User",
        customerPhone: "+251900000016",
        paymentMethod: "Chapa",
        items: [{ productId: product.id, quantity: 2 }],
      }),
    ).rejects.toThrow();

    // No parent checkout was persisted for that request
    const checkouts = await prisma.checkout.findMany({ where: { requestId: rid, customerId: customer.id } });
    expect(checkouts).toHaveLength(0);

    // Only the pre-existing stray order remains; no payment or redemption rows appeared
    const orders = await prisma.order.findMany({ where: { requestId: rid, customerId: customer.id } });
    expect(orders.map((o) => o.id)).toEqual([stray.id]);
    expect(await prisma.payment.count({ where: { orderId: stray.id } })).toBe(0);
    expect(await prisma.promotionRedemption.count({ where: { orderId: stray.id } })).toBe(0);

    // Inventory was not decremented by the aborted attempt
    const after = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(after.stock).toBe(5);
    expect(after.sold).toBe(0);
  });
});

// ─── Scenario 18: concurrent duplicate checkout submission ───────────────

describe("Scenario: concurrent duplicate checkout submission", () => {
  it("yields exactly one parent checkout, one seller order and one payment", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 250 });
    const rid = reqId();

    const input = {
      customerId: customer.id,
      requestId: rid,
      address: "Race Street 1",
      zone: "Bole",
      customerName: "Race User",
      customerPhone: "+251900000017",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    };
    const settled = await Promise.allSettled([placeCheckout(input), placeCheckout(input)]);
    const fulfilled = settled.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof placeCheckout>>>[];
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    for (const result of fulfilled) {
      checkoutIds.push(result.value.checkout.id);
    }
    if (fulfilled.length === 2) {
      expect(fulfilled[1]!.value.checkout.id).toBe(fulfilled[0]!.value.checkout.id);
    }

    const checkouts = await prisma.checkout.findMany({ where: { requestId: rid, customerId: customer.id } });
    expect(checkouts).toHaveLength(1);
    checkoutIds.push(checkouts[0]!.id);
    const orders = await prisma.order.findMany({ where: { checkoutId: checkouts[0]!.id } });
    expect(orders).toHaveLength(1);
    expect(await prisma.payment.count({ where: { checkoutId: checkouts[0]!.id } })).toBe(1);
  });
});

// ─── Scenario 19: promotion usage race ──────────────────────────────────

describe("Scenario: concurrent coupon redemption cannot exceed maxUses", () => {
  it("redeems a single-use promotion exactly once across two concurrent checkouts", async () => {
    const { customer, seller } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 300 });
    const promo = await makePromo(biz.id, { discountType: "fixed", discountValue: 30, minSubtotal: 0, maxUses: 1 });

    const base = {
      customerId: customer.id,
      address: "Promo Race 2",
      zone: "Bole",
      customerName: "Promo Race User",
      customerPhone: "+251900000018",
      paymentMethod: "Chapa",
      promoCode: promo.code,
      items: [{ productId: product.id, quantity: 1 }],
    };
    const settled = await Promise.allSettled([
      placeCheckout({ ...base, requestId: reqId() }),
      placeCheckout({ ...base, requestId: reqId() }),
    ]);
    for (const result of settled) {
      if (result.status === "fulfilled") checkoutIds.push(result.value.checkout.id);
    }

    // Exactly one redemption and at most one checkout that carried the promo code
    expect(await prisma.promotionRedemption.count({ where: { promotionId: promo.id } })).toBe(1);
    const promoCheckouts = await prisma.checkout.findMany({ where: { promoCode: promo.code } });
    expect(promoCheckouts.length).toBeLessThanOrEqual(1);
    expect(promoCheckouts.length).toBeGreaterThanOrEqual(1);
  });
});

// ─── Scenario 20: concurrent rider assignment ──────────────────────────

describe("Scenario: concurrent rider assignment converges to one delivery assignment", () => {
  it("keeps a single DeliveryAssignment row and a set order rider", async () => {
    const { customer, seller, rider } = await users();
    const biz = await makeBusiness(seller.id);
    const product = await makeProduct(biz.id, { price: 200 });

    const { checkout, orders } = await placeCheckout({
      customerId: customer.id,
      requestId: reqId(),
      address: "Rider Race 3",
      zone: "Bole",
      customerName: "Rider Race User",
      customerPhone: "+251900000019",
      paymentMethod: "Chapa",
      items: [{ productId: product.id, quantity: 1 }],
    });
    checkoutIds.push(checkout.id);
    const orderId = orders[0]!.id;

    const r1 = await prisma.rider.create({
      data: { name: "Race Rider A", email: `race-a-${Date.now()}@gebeta.test`, userId: rider.id },
    });
    const r2 = await prisma.rider.create({
      // second rider row stays unlinked (Rider.userId is unique)
      data: { name: "Race Rider B", email: `race-b-${Date.now()}@gebeta.test` },
    });
    riderIds.push(r1.id, r2.id);

    await Promise.allSettled([
      assignRiderToOrder({ orderId, riderId: r1.id, actorRoles: ["delivery"] }),
      assignRiderToOrder({ orderId, riderId: r2.id, actorRoles: ["delivery"] }),
    ]);

    expect(await prisma.deliveryAssignment.count({ where: { orderId } })).toBe(1);
    const orderRow = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect([r1.id, r2.id]).toContain(orderRow.riderId);
  });
});

