import type { BusinessBranch, Product, Vendor } from "@/lib/catalog";
import type { Order } from "../types";
import { buildBusinessActivityFeed, type BusinessActivityItem } from "./business-dashboard-feed";
import { getEffectiveBranches } from "./business-rules";
export type { BusinessActivityItem };
import {
  DEFAULT_COMMISSION_BASE,
  computeOrderCommission,
  fromSantim,
  normalizeRefundStatus,
  sumSantim,
  toSantim,
} from "./finance-rules";
import type {
  ActivityLog,
  CommissionBaseConfig,
  GrowthBroadcast,
  Notification,
  PayoutRun,
  Refund,
  Review,
  Settlement,
} from "./types";

export type BusinessDatePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "this_year"
  | "custom";

export type BusinessChartGranularity = "daily" | "weekly" | "monthly" | "yearly";

export type BusinessPeriodBounds = {
  preset: BusinessDatePreset;
  currentStart: number;
  currentEnd: number;
  previousStart: number;
  previousEnd: number;
  label: string;
};

export type MetricWithDelta = {
  value: number;
  previous: number;
  deltaPct: number | null;
};

export type BusinessDashboardInput = {
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  refunds: Refund[];
  settlements: Settlement[];
  payoutRuns: PayoutRun[];
  reviews: Review[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  announcements: GrowthBroadcast[];
  commissionRate: number;
  commissionBase?: CommissionBaseConfig;
  settlementDayOfMonth?: number;
  datePreset: BusinessDatePreset;
  customFrom?: string;
  customTo?: string;
  granularity?: BusinessChartGranularity;
  branchId: string; // "all" or specific branch ID
  nowMs: number;
};

export function computeBusinessDateBounds(
  preset: BusinessDatePreset,
  nowMs: number,
  customFrom = "",
  customTo = "",
): BusinessPeriodBounds {
  const dayMs = 86400000;
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let currentStart = nowMs - 30 * dayMs;
  let currentEnd = nowMs;
  let label = "Last 30 days";

  if (preset === "today") {
    currentStart = startOfToday;
    currentEnd = nowMs;
    label = "Today";
  } else if (preset === "yesterday") {
    currentStart = startOfToday - dayMs;
    currentEnd = startOfToday - 1;
    label = "Yesterday";
  } else if (preset === "7d") {
    currentStart = nowMs - 7 * dayMs;
    label = "Last 7 days";
  } else if (preset === "this_month") {
    currentStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    label = "This month";
  } else if (preset === "last_month") {
    currentStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    currentEnd = new Date(now.getFullYear(), now.getMonth(), 1).getTime() - 1;
    label = "Last month";
  } else if (preset === "this_year") {
    currentStart = new Date(now.getFullYear(), 0, 1).getTime();
    label = "This year";
  } else if (preset === "custom" && customFrom && customTo) {
    const f = new Date(`${customFrom}T00:00:00`).getTime();
    const t = new Date(`${customTo}T23:59:59.999`).getTime();
    if (Number.isFinite(f) && Number.isFinite(t) && t >= f) {
      currentStart = f;
      currentEnd = t;
      label = `${customFrom} – ${customTo}`;
    } else {
      label = "Last 30 days (invalid range fallback)";
    }
  }

  const span = Math.max(dayMs, currentEnd - currentStart);
  return {
    preset,
    currentStart,
    currentEnd,
    previousStart: currentStart - span,
    previousEnd: currentStart - 1,
    label,
  };
}

export function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
}

/** Collects every authorized branch across the owner's businesses. */
export function collectOwnerBranches(
  vendors: Vendor[],
): Array<BusinessBranch & { vendorId: string; vendorName: string; vendorRating: number }> {
  return vendors.flatMap((vendor) =>
    getEffectiveBranches(vendor).map((branch) => ({
      ...branch,
      vendorId: vendor.id,
      vendorName: vendor.name,
      vendorRating: vendor.rating,
    })),
  );
}

export function resolveOrderBranchId(
  order: Order,
  vendors: Vendor[],
  branches: ReturnType<typeof collectOwnerBranches>,
): string {
  if (order.branchId && branches.some((b) => b.id === order.branchId)) {
    return order.branchId;
  }
  const vendor = vendors.find((v) => v.id === order.shop_id);
  if (vendor) {
    const first = getEffectiveBranches(vendor)[0];
    if (first) return first.id;
  }
  return branches[0]?.id ?? "";
}

function nextMonthlyPayoutDate(nowMs: number, dayOfMonth: number): string {
  const safeDay = Math.max(1, Math.min(28, Math.round(dayOfMonth)));
  const d = new Date(nowMs);
  const candidate = new Date(d.getFullYear(), d.getMonth(), safeDay);
  if (candidate.getTime() <= nowMs) candidate.setMonth(candidate.getMonth() + 1);
  return candidate.toISOString();
}

function isProductAvailableInBranch(product: Product, branchId: string): boolean {
  if (branchId === "all") return product.available !== false;
  const scoped = product.branchSettings?.[branchId]?.availability ?? product.branchAvailability?.[branchId];
  return scoped ? scoped === "available" : product.available !== false;
}

function hasBranchPriceOverride(product: Product, branchId: string): boolean {
  if (branchId !== "all") return product.branchSettings?.[branchId]?.price !== undefined;
  return product.branchSettings ? Object.values(product.branchSettings).some((entry) => entry.price !== undefined) : false;
}

/** Gross sales exclude cancelled orders, refunds, commissions, and payouts. */
function deliveredOrderSales(order: Order): number {
  return fromSantim(Math.max(0, toSantim(order.subtotal) - toSantim(order.discount ?? 0)));
}

export function computeBusinessDashboardMetrics(input: BusinessDashboardInput) {
  const {
    vendors,
    products,
    orders,
    refunds,
    settlements,
    payoutRuns,
    reviews,
    notifications,
    activityLogs,
    announcements,
    commissionRate,
    commissionBase = DEFAULT_COMMISSION_BASE,
    settlementDayOfMonth = 28,
    datePreset,
    customFrom = "",
    customTo = "",
    granularity = "monthly",
    branchId,
    nowMs,
  } = input;

  const bounds = computeBusinessDateBounds(datePreset, nowMs, customFrom, customTo);
  const branches = collectOwnerBranches(vendors);
  const validBranch = branchId !== "all" && branches.some((b) => b.id === branchId) ? branchId : "all";
  const branchOf = (o: Order) => resolveOrderBranchId(o, vendors, branches);

  const inRange = (iso: string, start: number, end: number) => {
    const ts = new Date(iso).getTime();
    return Number.isFinite(ts) && ts >= start && ts <= end;
  };

  const scopedOrders = validBranch === "all" ? orders : orders.filter((o) => branchOf(o) === validBranch);
  const currentOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const previousOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));

  const deliveredCurrent = currentOrders.filter((o) => o.status === "delivered");
  const deliveredPrevious = previousOrders.filter((o) => o.status === "delivered");

  const revenueCurrent = fromSantim(sumSantim(deliveredCurrent.map(deliveredOrderSales)));
  const revenuePrevious = fromSantim(sumSantim(deliveredPrevious.map(deliveredOrderSales)));
  const aovCurrent = deliveredCurrent.length ? fromSantim(Math.round(toSantim(revenueCurrent) / deliveredCurrent.length)) : 0;
  const aovPrevious = deliveredPrevious.length ? fromSantim(Math.round(toSantim(revenuePrevious) / deliveredPrevious.length)) : 0;
  const pendingCurrent = scopedOrders.filter((o) => o.status === "placed").length;
  const pendingPrevious = previousOrders.filter((o) => o.status === "placed").length;

  const scopedReviews = reviews.filter((r) => validBranch === "all" || !r.branchId || r.branchId === validBranch);
  const fallbackRating = vendors.length
    ? Math.round((vendors.reduce((s, v) => s + v.rating, 0) / vendors.length) * 10) / 10
    : 0;
  const currentReviews = scopedReviews.filter((r) => inRange(r.date, bounds.currentStart, bounds.currentEnd));
  const prevReviews = scopedReviews.filter((r) => inRange(r.date, bounds.previousStart, bounds.previousEnd));
  const avgRating = scopedReviews.length
    ? Math.round((scopedReviews.reduce((s, r) => s + r.rating, 0) / scopedReviews.length) * 10) / 10
    : fallbackRating;
  const currentPeriodRating = currentReviews.length
    ? Math.round((currentReviews.reduce((s, r) => s + r.rating, 0) / currentReviews.length) * 10) / 10
    : avgRating;
  const prevPeriodRating = prevReviews.length
    ? Math.round((prevReviews.reduce((s, r) => s + r.rating, 0) / prevReviews.length) * 10) / 10
    : avgRating;
  const ratingDelta = Math.round((currentPeriodRating - prevPeriodRating) * 10) / 10;

  const kpis: {
    totalRevenue: MetricWithDelta;
    totalOrders: MetricWithDelta;
    pendingOrders: MetricWithDelta;
    completedOrders: MetricWithDelta;
    averageOrderValue: MetricWithDelta;
    customerRating: MetricWithDelta;
  } = {
    totalRevenue: { value: revenueCurrent, previous: revenuePrevious, deltaPct: computeDeltaPct(revenueCurrent, revenuePrevious) },
    totalOrders: { value: currentOrders.length, previous: previousOrders.length, deltaPct: computeDeltaPct(currentOrders.length, previousOrders.length) },
    pendingOrders: { value: pendingCurrent, previous: pendingPrevious, deltaPct: computeDeltaPct(pendingCurrent, pendingPrevious) },
    completedOrders: { value: deliveredCurrent.length, previous: deliveredPrevious.length, deltaPct: computeDeltaPct(deliveredCurrent.length, deliveredPrevious.length) },
    averageOrderValue: { value: aovCurrent, previous: aovPrevious, deltaPct: computeDeltaPct(aovCurrent, aovPrevious) },
    customerRating: { value: avgRating, previous: prevPeriodRating, deltaPct: computeDeltaPct(currentPeriodRating, prevPeriodRating) },
  };

  // B. Revenue & Sales Analytics (with previous-period comparison series)
  const buckets = granularity === "daily" ? 6 : granularity === "weekly" ? 7 : granularity === "monthly" ? 10 : 12;
  const curSpan = Math.max(1, (bounds.currentEnd - bounds.currentStart) / buckets);
  const prevSpan = Math.max(1, (bounds.previousEnd - bounds.previousStart) / buckets);
  const trendSeries = Array.from({ length: buckets }, (_, idx) => {
    const cStart = bounds.currentStart + idx * curSpan;
    const cEnd = idx === buckets - 1 ? bounds.currentEnd : cStart + curSpan;
    const pStart = bounds.previousStart + idx * prevSpan;
    const pEnd = idx === buckets - 1 ? bounds.previousEnd : pStart + prevSpan;
    const cBucket = currentOrders.filter((o) => inRange(o.created_at, cStart, cEnd));
    const pBucket = previousOrders.filter((o) => inRange(o.created_at, pStart, pEnd));
    const dateObj = new Date(cEnd);
    const label =
      granularity === "daily"
        ? dateObj.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })
        : granularity === "yearly"
          ? dateObj.toLocaleDateString("en", { month: "short" })
          : dateObj.toLocaleDateString("en", { month: "short", day: "numeric" });
    return {
      label,
      revenue: fromSantim(sumSantim(cBucket.filter((o) => o.status === "delivered").map(deliveredOrderSales))),
      previousRevenue: fromSantim(sumSantim(pBucket.filter((o) => o.status === "delivered").map(deliveredOrderSales))),
      orders: cBucket.length,
    };
  });

  // C. Order Overview counts
  const orderCounts = {
    placed: currentOrders.filter((o) => o.status === "placed").length,
    accepted: currentOrders.filter((o) => o.status === "accepted").length,
    preparing: currentOrders.filter((o) => o.status === "accepted").length,
    ready: currentOrders.filter((o) => o.status === "ready").length,
    pickedUp: currentOrders.filter((o) => o.status === "picked_up").length,
    delivered: currentOrders.filter((o) => o.status === "delivered").length,
    cancelled: currentOrders.filter((o) => o.status === "cancelled").length,
  };
  const orderAnalytics = {
    total: currentOrders.length,
    completed: deliveredCurrent.length,
    cancelled: orderCounts.cancelled,
    aov: aovCurrent,
  };
  const recentOrders = scopedOrders
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 6)
    .map((order) => {
      const bId = branchOf(order);
      const bName = branches.find((b) => b.id === bId)?.name ?? "Main Branch";
      return { order, branchId: bId, branchName: bName };
    });

  // D. Branch Performance (all authorized branches, flagging top & declining)
  const allCurrent = orders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const allPrevious = orders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));
  const rawBranchPerf = branches.map((branch) => {
    const bOrders = allCurrent.filter((o) => branchOf(o) === branch.id);
    const bPrev = allPrevious.filter((o) => branchOf(o) === branch.id);
    const bRev = fromSantim(sumSantim(bOrders.filter((o) => o.status === "delivered").map(deliveredOrderSales)));
    const bPrevRev = fromSantim(sumSantim(bPrev.filter((o) => o.status === "delivered").map(deliveredOrderSales)));
    const bDelta = computeDeltaPct(bRev, bPrevRev);
    const bReviews = reviews.filter((r) => r.businessId === branch.vendorId && (!r.branchId || r.branchId === branch.id));
    const bRating = bReviews.length
      ? Math.round((bReviews.reduce((s, r) => s + r.rating, 0) / bReviews.length) * 10) / 10
      : branch.vendorRating;
    return {
      id: branch.id,
      vendorId: branch.vendorId,
      name: branch.name,
      zone: branch.zone,
      accountStatus: branch.accountStatus,
      operationalStatus: branch.operationalStatus,
      acceptingOrders: branch.accountStatus === "active" && branch.operationalStatus === "open",
      orders: bOrders.length,
      revenue: bRev,
      previousRevenue: bPrevRev,
      revenueDeltaPct: bDelta,
      isDeclining: bDelta !== null && bDelta < 0,
      rating: bRating,
      reviewCount: bReviews.length,
    };
  });
  const maxBranchRev = rawBranchPerf.reduce((max, b) => Math.max(max, b.revenue), 0);
  const branchPerformance = rawBranchPerf.map((b) => ({
    ...b,
    isTopPerformer: maxBranchRev > 0 && b.revenue === maxBranchRev,
  }));

  // E. Product & Menu Insights (monitoring only)
  const scopedProducts = products.filter((p) => {
    if (validBranch === "all") return true;
    const tb = branches.find((b) => b.id === validBranch);
    return !tb || p.vendorId === tb.vendorId;
  });
  const availableCount = scopedProducts.filter((p) => isProductAvailableInBranch(p, validBranch)).length;
  const unavailableCount = scopedProducts.length - availableCount;
  const priceOverrideCount = scopedProducts.filter((p) => hasBranchPriceOverride(p, validBranch)).length;

  const soldByProduct = new Map<string, { id: string; name: string; quantity: number; revenue: number; available: boolean }>();
  for (const p of scopedProducts) {
    soldByProduct.set(p.id, {
      id: p.id,
      name: p.name,
      quantity: 0,
      revenue: 0,
      available: isProductAvailableInBranch(p, validBranch),
    });
  }
  for (const order of deliveredCurrent) {
    for (const item of order.items) {
      const existing = soldByProduct.get(item.productId) ?? {
        id: item.productId,
        name: item.name,
        quantity: 0,
        revenue: 0,
        available: true,
      };
      existing.quantity += item.quantity;
      existing.revenue = fromSantim(toSantim(existing.revenue) + toSantim(item.unitPrice) * item.quantity);
      soldByProduct.set(item.productId, existing);
    }
  }
  const allProdPerf = [...soldByProduct.values()];
  const bestSellers = allProdPerf
    .filter((p) => p.quantity > 0)
    .toSorted((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 5);
  const lowestPerformers = allProdPerf
    .toSorted((a, b) => a.revenue - b.revenue || a.quantity - b.quantity)
    .slice(0, 5);

  const productByBranch = branches.map((branch) => {
    const vProducts = products.filter((p) => p.vendorId === branch.vendorId);
    const avail = vProducts.filter((p) => isProductAvailableInBranch(p, branch.id)).length;
    const overrides = vProducts.filter((p) => hasBranchPriceOverride(p, branch.id)).length;
    return {
      branchId: branch.id,
      branchName: branch.name,
      total: vProducts.length,
      available: avail,
      unavailable: vProducts.length - avail,
      overrides,
    };
  });

  // F. Customer & Review Insights
  const ordersByCustomer = new Map<string, number>();
  for (const o of scopedOrders) {
    if (o.status === "cancelled") continue;
    ordersByCustomer.set(o.customer_id, (ordersByCustomer.get(o.customer_id) ?? 0) + 1);
  }
  const totalCustomers = ordersByCustomer.size;
  const returningCustomers = [...ordersByCustomer.values()].filter((count) => count >= 2).length;
  const unansweredReviews = scopedReviews.filter((r) => !r.reply && !r.officialResponse).length;
  const recentReviews = scopedReviews.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  // G. Finance Summary (strict parity with Finance module rules)
  const commCalcs = deliveredCurrent.map((o) => computeOrderCommission(o, commissionRate, commissionBase));
  const grossSales = fromSantim(sumSantim(commCalcs.map((c) => c.eligibleAmount)));
  const platformCommission = fromSantim(sumSantim(commCalcs.map((c) => c.commissionAmount)));
  const businessEarnings = fromSantim(sumSantim(commCalcs.map((c) => c.businessEarnings)));
  const scopedOrderIds = new Set(scopedOrders.map((o) => o.id));
  const scopedRefunds = refunds.filter(
    (r) => inRange(r.date, bounds.currentStart, bounds.currentEnd) && (validBranch === "all" || scopedOrderIds.has(r.orderId)),
  );
  const refundDeductions = fromSantim(
    sumSantim(
      scopedRefunds
        .filter((r) => ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status)))
        .map((r) => r.amount),
    ),
  );
  const netPayable = fromSantim(Math.max(0, toSantim(businessEarnings) - toSantim(refundDeductions)));

  const paidRuns = payoutRuns
    .filter((r) => r.status === "paid" && (validBranch === "all" || !r.branchId || r.branchId === validBranch))
    .toSorted((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt));
  const paidSettlements = settlements
    .filter((s) => s.status === "paid")
    .toSorted((a, b) => (b.period ?? "").localeCompare(a.period ?? ""));
  const lastPayout = paidRuns[0]
    ? { amount: paidRuns[0].amount, date: paidRuns[0].paidAt ?? paidRuns[0].createdAt, period: paidRuns[0].period, demo: Boolean(paidRuns[0].demo) }
    : paidSettlements[0]
      ? { amount: paidSettlements[0].amount, date: paidSettlements[0].period ?? new Date(nowMs).toISOString(), period: paidSettlements[0].period ?? "Monthly", demo: Boolean(paidSettlements[0].demo) }
      : null;

  // H. Prioritized Notifications & Activity Feed
  const activityFeed = buildBusinessActivityFeed({
    orders: scopedOrders,
    refunds: scopedRefunds,
    reviews: recentReviews,
    lastPayout,
    notifications,
    activityLogs,
    announcements,
  });

  return {
    bounds,
    selectedBranchId: validBranch,
    branches,
    kpis,
    trendSeries,
    orderCounts,
    orderAnalytics,
    recentOrders,
    branchPerformance,
    productInsights: {
      totalAssigned: scopedProducts.length,
      availableCount,
      unavailableCount,
      priceOverrideCount,
      bestSellers,
      lowestPerformers,
      byBranch: productByBranch,
    },
    customerInsights: {
      totalCustomers,
      returningCustomers,
      averageRating: avgRating,
      ratingDelta,
      totalReviews: scopedReviews.length,
      unansweredReviews,
      recentReviews,
    },
    financeSummary: {
      grossSales,
      platformCommission,
      refundDeductions,
      netPayable,
      commissionRate,
      lastPayout,
      nextExpectedPayoutDate: nextMonthlyPayoutDate(nowMs, settlementDayOfMonth),
    },
    activityFeed,
  };
}
