import { prisma } from "../db/prisma";

export class GrowthError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "GrowthError";
  }
}

export async function submitReview(input: {
  authorId: string;
  targetType: "product" | "business" | "rider";
  targetId: string;
  rating: number;
  text: string;
}) {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new GrowthError("INVALID_RATING", "Rating must be between 1 and 5.", 400);
  }
  const clean = input.text.trim();
  if (clean.length < 5 || clean.length > 500) {
    throw new GrowthError("INVALID_TEXT", "Review text must be between 5 and 500 characters.", 400);
  }
  return prisma.review.create({
    data: {
      authorId: input.authorId,
      targetType: input.targetType,
      targetId: input.targetId,
      rating: input.rating,
      text: clean,
      status: "pending",
    },
  });
}

export async function moderateReview(input: {
  reviewId: string;
  status: "approved" | "hidden" | "removed";
  actorRoles: readonly string[];
}) {
  if (!input.actorRoles.includes("super_admin")) {
    throw new GrowthError("FORBIDDEN", "Only Super Admin can moderate reviews.", 403);
  }
  return prisma.review.update({
    where: { id: input.reviewId },
    data: { status: input.status },
  });
}

export async function listApprovedReviews(targetType: "product" | "business" | "rider", targetId: string) {
  return prisma.review.findMany({
    where: { targetType, targetId, status: "approved" },
    orderBy: { createdAt: "desc" },
  });
}

export async function redeemPromotion(input: {
  code: string;
  userId: string;
  subtotal: number;
  orderId?: string;
}) {
  const promo = await prisma.promotion.findUnique({ where: { code: input.code.trim().toUpperCase() } });
  if (!promo || !promo.active) {
    throw new GrowthError("INVALID_PROMO", "Promotion code is invalid or inactive.", 404);
  }
  if (promo.expiresAt && promo.expiresAt < new Date()) {
    throw new GrowthError("PROMO_EXPIRED", "Promotion code has expired.", 409);
  }
  if (input.subtotal < promo.minSubtotal) {
    throw new GrowthError("MIN_SUBTOTAL", `Minimum subtotal of ${promo.minSubtotal} required.`, 400);
  }

  return prisma.$transaction(async (tx) => {
    if (promo.maxUses !== null) {
      const used = await tx.promotionRedemption.count({ where: { promotionId: promo.id } });
      if (used >= promo.maxUses) {
        throw new GrowthError("PROMO_EXHAUSTED", "Promotion usage limit reached.", 409);
      }
    }
    const discount =
      promo.discountType === "percent"
        ? Math.min(input.subtotal, Math.round((input.subtotal * promo.discountValue) / 100))
        : Math.min(input.subtotal, promo.discountValue);

    const redemption = await tx.promotionRedemption.create({
      data: {
        promotionId: promo.id,
        userId: input.userId,
        orderId: input.orderId ?? null,
        discount,
      },
    });
    return { promo, redemption, discount };
  });
}
/** Promotion management: super_admin globally, sellers only for their own business. */
export async function createPromotion(input: {
  actorId: string;
  actorRoles: readonly string[];
  code: string;
  title: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  businessId?: string | null;
  minSubtotal?: number;
  maxUses?: number | null;
  expiresAt?: string | null;
}) {
  const isAdmin = input.actorRoles.includes("super_admin");
  const businessId = input.businessId ?? null;
  if (!isAdmin) {
    if (!businessId) {
      throw new GrowthError("FORBIDDEN", "Sellers can only create promotions for their own shop.", 403);
    }
    const business = await prisma.business.findUnique({ where: { id: businessId } });
    if (business?.ownerId !== input.actorId) {
      throw new GrowthError("FORBIDDEN", "You can only manage promotions for your own shop.", 403);
    }
  }
  if (!["percent", "fixed"].includes(input.discountType)) {
    throw new GrowthError("INVALID_DISCOUNT_TYPE", "Discount type must be percent or fixed.", 400);
  }
  if (!Number.isInteger(input.discountValue) || input.discountValue < 0) {
    throw new GrowthError("INVALID_DISCOUNT_VALUE", "Discount value must be a non-negative integer.", 400);
  }
  const code = input.code.trim().toUpperCase();
  if (code.length < 3 || code.length > 40) {
    throw new GrowthError("INVALID_CODE", "Promotion code must be 3-40 characters.", 400);
  }
  const existing = await prisma.promotion.findUnique({ where: { code } });
  if (existing) {
    throw new GrowthError("CODE_TAKEN", "Promotion code already exists.", 409);
  }
  const promotion = await prisma.promotion.create({
    data: {
      code,
      title: input.title.trim(),
      discountType: input.discountType,
      discountValue: input.discountValue,
      businessId,
      minSubtotal: input.minSubtotal ?? 0,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      active: true,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "promotion.created",
      resource: "promotion",
      resourceId: promotion.id,
      metadata: JSON.stringify({ code, businessId }),
    },
  });
  return promotion;
}
export async function updatePromotion(input: {
  promotionId: string;
  actorId: string;
  actorRoles: readonly string[];
  title?: string;
  discountValue?: number;
  minSubtotal?: number;
  maxUses?: number | null;
  active?: boolean;
  expiresAt?: string | null;
}) {
  const isAdmin = input.actorRoles.includes("super_admin");
  const promotion = await prisma.promotion.findUnique({ where: { id: input.promotionId } });
  if (!promotion) throw new GrowthError("NOT_FOUND", "Promotion not found.", 404);
  if (!isAdmin) {
    if (!promotion.businessId) {
      throw new GrowthError("FORBIDDEN", "You can only manage promotions for your own shop.", 403);
    }
    const business = await prisma.business.findUnique({ where: { id: promotion.businessId } });
    if (business?.ownerId !== input.actorId) {
      throw new GrowthError("FORBIDDEN", "You can only manage promotions for your own shop.", 403);
    }
  }
  const updated = await prisma.promotion.update({
    where: { id: promotion.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.discountValue !== undefined ? { discountValue: input.discountValue } : {}),
      ...(input.minSubtotal !== undefined ? { minSubtotal: input.minSubtotal } : {}),
      ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
      ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null } : {}),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "promotion.updated",
      resource: "promotion",
      resourceId: promotion.id,
      metadata: JSON.stringify({ code: promotion.code }),
    },
  });
  return updated;
}
export async function listPromotions(input: { actorRoles?: readonly string[]; includeInactive?: boolean }) {
  const isAdmin = input.actorRoles?.includes("super_admin") ?? false;
  if (input.includeInactive && !isAdmin) {
    throw new GrowthError("FORBIDDEN", "Only Gebeta staff can list inactive promotions.", 403);
  }
  return prisma.promotion.findMany({
    where: input.includeInactive ? {} : { active: true },
    orderBy: { createdAt: "desc" },
  });
}
