import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../db/prisma";
import {
  approveSellerApplication,
  createProductForBusiness,
  listAvailableProducts,
  submitSellerApplication,
} from "../catalog/catalog-service";
import { placeCheckout } from "../orders/order-service";
import { listApprovedReviews, moderateReview, redeemPromotion, submitReview } from "../growth/review-promo-service";
import { getCustomerSummary } from "../customer/summary-service";
import { listCustomerTransactions } from "../customer/transactions-service";

const createdEmails: string[] = [];
const businessIds: string[] = [];
const applicationIds: string[] = [];
const reviewIds: string[] = [];
const promoIds: string[] = [];

afterEach(async () => {
  if (reviewIds.length) {
    await prisma.review.deleteMany({ where: { id: { in: reviewIds } } });
    reviewIds.length = 0;
  }
  if (promoIds.length) {
    await prisma.promotion.deleteMany({ where: { id: { in: promoIds } } });
    promoIds.length = 0;
  }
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
      await prisma.checkout.deleteMany({ where: { customerId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    createdEmails.length = 0;
  }
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
  if (applicationIds.length) {
    await prisma.sellerApplication.deleteMany({ where: { id: { in: applicationIds } } });
    applicationIds.length = 0;
  }
});

describe("Cross-Role Marketplace E2E (Super Admin, Seller, Customer)", () => {
  it("runs seller onboarding, product lifecycle, snapshot immutability, review moderation, promo redemption, and customer read models", async () => {
    const suffix = Date.now().toString(36);
    const admin = await prisma.user.create({
      data: { email: `e2e-admin-${suffix}@gebeta.test`, name: "Admin", passwordHash: "scrypt:00:00", verified: true },
    });
    const seller = await prisma.user.create({
      data: { email: `e2e-seller-${suffix}@gebeta.test`, name: "Seller", passwordHash: "scrypt:00:00", verified: true },
    });
    const customer = await prisma.user.create({
      data: { email: `e2e-cust-${suffix}@gebeta.test`, name: "Customer", passwordHash: "scrypt:00:00", verified: true },
    });
    createdEmails.push(admin.email, seller.email, customer.email);

    // 1. Seller applies -> Super Admin approves -> business active & owned
    const app = await submitSellerApplication({
      applicantId: seller.id,
      businessName: `E2E Bistro ${suffix}`,
      description: "Cross-role test shop",
    });
    applicationIds.push(app.id);

    const { business } = await approveSellerApplication({
      actorId: admin.id,
      actorRoles: ["super_admin"],
      applicationId: app.id,
    });
    businessIds.push(business.id);
    expect(business.ownerId).toBe(seller.id);

    // 2. Owner creates product -> visible in public catalog
    const product = await createProductForBusiness({
      actorId: seller.id,
      actorRoles: ["seller"],
      businessId: business.id,
      name: "Doro Wat",
      price: 450,
    });
    let catalog = await listAvailableProducts({ businessId: business.id });
    expect(catalog.some((p) => p.id === product.id && p.price === 450)).toBe(true);

    // 3. Customer places order -> snapshot captures 450 ETB
    const placed = await placeCheckout({
      customerId: customer.id,
      requestId: `e2e-req-${suffix}`,
      customerName: "Customer",
      customerPhone: "+251911223344",
      address: "Bole Medhanialem, Addis Ababa",
      zone: "Bole",
      paymentMethod: "Direct Bank Transfer",
      paymentProvider: "cbe-birr",
      items: [{ productId: product.id, quantity: 2 }],
    });
    const orderItemBefore = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: placed.orders[0]!.id },
    });
    expect(orderItemBefore.unitPrice).toBe(450);

    // Price update propagates to catalog, old order snapshot stays immutable
    await prisma.product.update({ where: { id: product.id }, data: { price: 520 } });
    catalog = await listAvailableProducts({ businessId: business.id });
    expect(catalog.find((p) => p.id === product.id)?.price).toBe(520);
    const orderItemAfter = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: placed.orders[0]!.id },
    });
    expect(orderItemAfter.unitPrice).toBe(450);

    // 4. Disable product -> disappears from public catalog
    await prisma.product.update({ where: { id: product.id }, data: { available: false } });
    catalog = await listAvailableProducts({ businessId: business.id });
    expect(catalog.some((p) => p.id === product.id)).toBe(false);

    // 5. Customer submits review -> hidden until Super Admin approves
    const review = await submitReview({
      authorId: customer.id,
      targetType: "business",
      targetId: business.id,
      rating: 5,
      text: "Authentic and delivered hot!",
    });
    reviewIds.push(review.id);
    expect(await listApprovedReviews("business", business.id)).toHaveLength(0);
    await moderateReview({ reviewId: review.id, status: "approved", actorRoles: ["super_admin"] });
    expect(await listApprovedReviews("business", business.id)).toHaveLength(1);

    // 6. Promotion redemption is atomic and enforces maxUses = 1
    const code = `E2E${suffix.toUpperCase().slice(0, 6)}`;
    const promo = await prisma.promotion.create({
      data: { code, title: "E2E Deal", discountType: "fixed", discountValue: 50, minSubtotal: 100, maxUses: 1, active: true },
    });
    promoIds.push(promo.id);
    const redeemed = await redeemPromotion({ code, userId: customer.id, subtotal: 450 });
    expect(redeemed.discount).toBe(50);
    await expect(redeemPromotion({ code, userId: customer.id, subtotal: 450 })).rejects.toThrow(/usage limit/i);

    // 7. Customer summary & transactions agree with authoritative DB records
    const summary = await getCustomerSummary(customer.id);
    expect(summary.orders.total).toBe(1);
    expect(summary.reviews.totalSubmitted).toBe(1);
    const transactions = await listCustomerTransactions(customer.id);
    expect(transactions.some((t) => t.kind === "payment")).toBe(true);
  });
});
