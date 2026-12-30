import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  listApprovedReviews,
  moderateReview,
  redeemPromotion,
  submitReview,
} from "../review-promo-service";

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
});

describe("Review & Promotion Service (SQLite integration)", () => {
  it("moderates unified reviews and enforces promotion usage limits", async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });

    const review = await submitReview({
      authorId: customer.id,
      targetType: "business",
      targetId: "biz-demo-1",
      rating: 5,
      text: "Great food and super fast delivery!",
    });
    reviewIds.push(review.id);
    expect(review.status).toBe("pending");

    // Not publicly visible before approval
    expect(await listApprovedReviews("business", "biz-demo-1")).toHaveLength(0);

    // Non-admin cannot moderate
    await expect(
      moderateReview({ reviewId: review.id, status: "approved", actorRoles: ["seller"] }),
    ).rejects.toThrow(/Only Super Admin/i);

    // Admin approves -> visible publicly
    await moderateReview({ reviewId: review.id, status: "approved", actorRoles: ["super_admin"] });
    const approved = await listApprovedReviews("business", "biz-demo-1");
    expect(approved.some((r) => r.id === review.id)).toBe(true);

    // Promotion redemption with maxUses = 1
    const code = `GEBETA${Date.now().toString().slice(-4)}`;
    const promo = await prisma.promotion.create({
      data: {
        code,
        title: "20% Off",
        discountType: "percent",
        discountValue: 20,
        minSubtotal: 100,
        maxUses: 1,
        active: true,
      },
    });
    promoIds.push(promo.id);

    const first = await redeemPromotion({ code, userId: customer.id, subtotal: 500 });
    expect(first.discount).toBe(100);

    await expect(
      redeemPromotion({ code, userId: customer.id, subtotal: 500 }),
    ).rejects.toThrow(/usage limit reached/i);
  });
});
