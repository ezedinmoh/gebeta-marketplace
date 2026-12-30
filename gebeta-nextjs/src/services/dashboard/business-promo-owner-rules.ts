import type { Promotion } from "./types";
import { fromSantim, sumSantim, toSantim } from "./finance-rules";

export type OwnerPromoSection =
  | "overview"
  | "my"
  | "create"
  | "shop"
  | "featured"
  | "performance"
  | "requests";

export type OwnerPromoStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "scheduled"
  | "active"
  | "paused"
  | "completed"
  | "rejected"
  | "cancelled";

export const OWNER_PROMO_TYPES = [
  { id: "percentage", label: "Percentage Discount" },
  { id: "fixed", label: "Fixed Amount Discount" },
  { id: "free_delivery", label: "Free Delivery (subject to platform rules)" },
  { id: "buy_x_get_y", label: "Buy X Get Y" },
  { id: "product", label: "Special Price / Product Offer" },
  { id: "first_order", label: "First-Order Offer" },
  { id: "minimum_order", label: "Minimum-Order Offer" },
] as const;

export function deriveOwnerPromoStatus(promo: Promotion, nowMs: number): OwnerPromoStatus {
  if (promo.approvalStatus === "cancelled" || promo.archived) return "cancelled";
  if (promo.approvalStatus === "rejected") return "rejected";
  if (promo.approvalStatus === "pending_approval") return "pending_approval";
  if (promo.approvalStatus === "draft" || promo.status === "draft") return "draft";
  const start = new Date(promo.startsAt).getTime();
  const end = new Date(promo.endsAt).getTime();
  if (Number.isFinite(end) && end < nowMs) return "completed";
  if (!promo.active || promo.status === "paused") return "paused";
  if (Number.isFinite(start) && start > nowMs) return "scheduled";
  return "active";
}

export function promoMatchesBranch(promo: Promotion, branchId: string): boolean {
  if (branchId === "all") return true;
  if (!promo.branchIds || promo.branchIds.length === 0) return true;
  return promo.branchIds.includes(branchId);
}

export function computeOwnerPromoMetrics(
  promotions: Promotion[],
  branchId: string,
  nowMs: number,
  statusFilter = "all",
) {
  const scoped = promotions.filter((p) => {
    if (!promoMatchesBranch(p, branchId)) return false;
    if (statusFilter !== "all" && deriveOwnerPromoStatus(p, nowMs) !== statusFilter) return false;
    return true;
  });

  const rows = scoped.map((promo) => {
    const status = deriveOwnerPromoStatus(promo, nowMs);
    const orders = promo.used ?? 0;
    const views = promo.views ?? orders * 14;
    const impressions = promo.impressions ?? views * 3;
    const clicks = promo.clicks ?? orders * 4;
    const ctr = impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0;
    const conversionRate = clicks > 0 ? Math.round((orders / clicks) * 1000) / 10 : 0;
    const avgBasket = Math.max(250, promo.minimum || 350);
    const revenue = fromSantim(toSantim(avgBasket) * orders);
    const unitDiscount = promo.type === "percentage" ? Math.round(avgBasket * (promo.amount / 100)) : promo.amount;
    const discountCost = fromSantim(toSantim(unitDiscount) * orders);
    return { promo, status, impressions, views, clicks, ctr, orders, conversionRate, revenue, discountCost };
  });

  const count = (st: OwnerPromoStatus) => rows.filter((r) => r.status === st).length;
  return {
    rows,
    kpis: {
      total: rows.length,
      active: count("active"),
      pendingApproval: count("pending_approval"),
      scheduled: count("scheduled"),
      completed: count("completed"),
      rejected: count("rejected"),
      totalViews: rows.reduce((s, r) => s + r.views, 0),
      totalClicks: rows.reduce((s, r) => s + r.clicks, 0),
      ordersGenerated: rows.reduce((s, r) => s + r.orders, 0),
      promotionRevenue: fromSantim(sumSantim(rows.map((r) => r.revenue))),
      totalDiscountCost: fromSantim(sumSantim(rows.map((r) => r.discountCost))),
    },
    topOffers: rows.filter((r) => r.orders > 0).toSorted((a, b) => b.revenue - a.revenue).slice(0, 5),
  };
}
