import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { approveRefund, reviewBankTransfer, requestRefund, submitReceipt } from "../payment-service";

const businessIds: string[] = [];
const checkoutIds: string[] = [];

afterEach(async () => {
  if (checkoutIds.length) {
    await prisma.refund.deleteMany({ where: { checkoutId: { in: checkoutIds } } });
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

async function createCheckoutWithPayment(customerId: string, businessId: string, status: string) {
  const checkout = await prisma.checkout.create({
    data: {
      requestId: `pay-test-${Date.now()}`,
      requestHash: `hash-${Date.now()}`,
      parentCode: `PAYTEST${Date.now().toString(16).toUpperCase().slice(-8)}`,
      customerId,
      customerName: "Test User",
      customerPhone: "+251911234567",
      address: "Bole, Addis Ababa",
      zone: "Bole",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      status: "placed",
      paymentStatus: status,
      subtotal: 500,
      deliveryFee: 40,
      discount: 0,
      serviceFee: 0,
      total: 540,
    },
  });
  const order = await prisma.order.create({
    data: {
      requestId: checkout.requestId,
      customerId,
      businessId,
      checkoutId: checkout.id,
      status: "placed",
      address: "Bole, Addis Ababa",
      zone: "Bole",
      paymentMethod: "Direct Bank Transfer",
      paymentStatus: status,
      subtotal: 500,
      deliveryFee: 40,
      discount: 0,
      serviceFee: 0,
      total: 540,
      deliveryMinutes: 25,
    },
  });
  const payment = await prisma.payment.create({
    data: {
      checkoutId: checkout.id,
      orderId: order.id,
      provider: "bank_transfer",
      amount: 540,
      status,
      reference: `PAY-${checkout.parentCode}`,
      receiptProvider: "cbe-birr",
    },
  });
  return { checkout, order, payment };
}

describe("PaymentService (SQLite integration)", () => {
  it("enforces Gebeta-only payment review and refund role scope", async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
    const seller = await prisma.user.findUniqueOrThrow({ where: { email: "seller@gebeta.com" } });
    const manager = await prisma.user.findUniqueOrThrow({ where: { email: "manager@gebeta.com" } });
    const biz = await prisma.business.create({
      data: { slug: `p4-biz-${Date.now()}`, name: "Pay Biz", ownerId: seller.id },
    });
    businessIds.push(biz.id);

    const { checkout, payment } = await createCheckoutWithPayment(customer.id, biz.id, "PENDING_VERIFICATION");
    checkoutIds.push(checkout.id);

    // Receipt validation failures are rejected server-side (mirrors storefront rules)
    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: customer.id,
        receiptBase64: Buffer.from("not-a-receipt-file").toString("base64"),
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow(/not a valid JPG/i);
    // PDF missing %PDF- magic bytes should be rejected
    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: customer.id,
        receiptBase64: Buffer.from("definitely-not-pdf").toString("base64"),
        mimeType: "application/pdf",
      }),
    ).rejects.toThrow(/not a valid PDF/i);
    // Non-owner cannot submit a receipt for this checkout
    await expect(
      submitReceipt({
        checkoutId: checkout.id,
        actorId: seller.id,
        receiptBase64: Buffer.from("%PDF-1.4").toString("base64"),
        mimeType: "application/pdf",
      }),
    ).rejects.toThrow(/Only the customer/i);

    // Seller cannot review payment (rule 6: Gebeta-only)
    await expect(
      reviewBankTransfer({ paymentId: payment.id, actorId: seller.id, actorRoles: ["seller"], approve: true }),
    ).rejects.toThrow(/Only Gebeta staff/i);

    // Customer cannot review payment
    await expect(
      reviewBankTransfer({ paymentId: payment.id, actorId: customer.id, actorRoles: ["customer"], approve: true }),
    ).rejects.toThrow(/Only Gebeta staff/i);

    // Manager approves -> payment & checkout & orders become PAID
    const verified = await reviewBankTransfer({
      paymentId: payment.id,
      actorId: manager.id,
      actorRoles: ["manager"],
      approve: true,
    });
    expect(verified.status).toBe("PAID");
    const updatedCheckout = await prisma.checkout.findUniqueOrThrow({ where: { id: checkout.id } });
    expect(updatedCheckout.paymentStatus).toBe("PAID");
    const updatedOrders = await prisma.order.findMany({ where: { checkoutId: checkout.id } });
    expect(updatedOrders.length).toBe(1);
    expect(updatedOrders[0]!.paymentStatus).toBe("PAID");
    const updatedPayment = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(updatedPayment.status).toBe("PAID");

    // Refund workflow: only Gebeta staff can approve; customer can request
    const refund = await requestRefund({
      checkoutId: checkout.id,
      actorId: customer.id,
      amount: 540,
      reason: "Cancelled by customer",
    });
    await expect(
      approveRefund({ refundId: refund.id, actorId: seller.id, actorRoles: ["seller"] }),
    ).rejects.toThrow(/Only Gebeta staff/i);
    const approved = await approveRefund({ refundId: refund.id, actorId: manager.id, actorRoles: ["manager"] });
    expect(approved.status).toBe("approved");
  });
});
