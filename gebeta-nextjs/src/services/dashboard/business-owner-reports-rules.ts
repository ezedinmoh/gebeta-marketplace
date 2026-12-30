import type { Product, Vendor } from "@/lib/catalog";
import type { Order } from "../types";
import {
  collectOwnerBranches,
  computeBusinessDateBounds,
  computeDeltaPct,
  resolveOrderBranchId,
  type BusinessDatePreset,
} from "./business-dashboard-metrics";
import { computeOwnerPromoMetrics } from "./business-promo-owner-rules";
import {
  DEFAULT_COMMISSION_BASE,
  computeOrderCommission,
  fromSantim,
  normalizeRefundStatus,
  sumSantim,
  toSantim,
} from "./finance-rules";
import type { BusinessMenu, CommissionBaseConfig, Promotion, Refund, Review } from "./types";

export type OwnerReportSection =
  | "overview"
  | "sales"
  | "orders"
  | "products"
  | "branches"
  | "customers"
  | "promotions"
  | "satisfaction"
  | "exports";

export type OwnerReportsInput = {
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  refunds: Refund[];
  reviews: Review[];
  promotions: Promotion[];
  menus: BusinessMenu[];
  commissionRate: number;
  commissionBase?: CommissionBaseConfig;
  datePreset: BusinessDatePreset;
  customFrom?: string;
  customTo?: string;
  branchId: string;
  categoryFilter?: string;
  productFilter?: string;
  nowMs: number;
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function salesAmount(order: Order): number {
  return fromSantim(Math.max(0, toSantim(order.subtotal) - toSantim(order.discount ?? 0)));
}

function maskCustomerLabel(id: string): string {
  const tail = id.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "0000";
  return `Customer ••••${tail}`;
}

export function computeOwnerReports(input: OwnerReportsInput) {
  const {
    vendors,
    products,
    orders,
    refunds,
    reviews,
    promotions,
    menus,
    commissionRate,
    commissionBase = DEFAULT_COMMISSION_BASE,
    datePreset,
    customFrom = "",
    customTo = "",
    branchId,
    categoryFilter = "all",
    productFilter = "all",
    nowMs,
  } = input;

  const bounds = computeBusinessDateBounds(datePreset, nowMs, customFrom, customTo);
  const branches = collectOwnerBranches(vendors);
  const validBranch = branchId !== "all" && branches.some((b) => b.id === branchId) ? branchId : "all";
  const branchOf = (o: Order) => resolveOrderBranchId(o, vendors, branches);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const productById = new Map(products.map((p) => [p.id, p]));
  const inRange = (iso: string, s: number, e: number) => {
    const t = new Date(iso).getTime();
    return Number.isFinite(t) && t >= s && t <= e;
  };

  const scopedOrders = validBranch === "all" ? orders : orders.filter((o) => branchOf(o) === validBranch);
  const curOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const prevOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));
  const curDelivered = curOrders.filter((o) => o.status === "delivered");
  const prevDelivered = prevOrders.filter((o) => o.status === "delivered");

  const grossSales = fromSantim(sumSantim(curDelivered.map(salesAmount)));
  const prevGrossSales = fromSantim(sumSantim(prevDelivered.map(salesAmount)));
  const aov = curDelivered.length ? fromSantim(Math.round(toSantim(grossSales) / curDelivered.length)) : 0;
  const prevAov = prevDelivered.length ? fromSantim(Math.round(toSantim(prevGrossSales) / prevDelivered.length)) : 0;
  const completionRate = curOrders.length ? Math.round((curDelivered.length / curOrders.length) * 100) : 0;
  const prevCompletionRate = prevOrders.length ? Math.round((prevDelivered.length / prevOrders.length) * 100) : 0;

  // Finance parity (gross, refunds, commission, net payable)
  const scopedOrderIds = new Set(scopedOrders.map((o) => o.id));
  const approvedRefunds = refunds.filter(
    (r) =>
      inRange(r.date, bounds.currentStart, bounds.currentEnd) &&
      (validBranch === "all" || scopedOrderIds.has(r.orderId)) &&
      ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status)),
  );
  const refundTotal = fromSantim(sumSantim(approvedRefunds.map((r) => r.amount)));
  const commCalcs = curDelivered.map((o) => computeOrderCommission(o, commissionRate, commissionBase));
  const commissionTotal = fromSantim(sumSantim(commCalcs.map((c) => c.commissionAmount)));
  const earningsTotal = fromSantim(sumSantim(commCalcs.map((c) => c.businessEarnings)));
  const netPayable = fromSantim(Math.max(0, toSantim(earningsTotal) - toSantim(refundTotal)));

  // Customers (new vs returning computed across non-cancelled orders; privacy masked!)
  const firstOrderTime = new Map<string, number>();
  const orderCountAll = new Map<string, number>();
  for (const o of scopedOrders) {
    if (o.status === "cancelled") continue;
    const t = new Date(o.created_at).getTime();
    const prev = firstOrderTime.get(o.customer_id);
    if (prev === undefined || t < prev) firstOrderTime.set(o.customer_id, t);
    orderCountAll.set(o.customer_id, (orderCountAll.get(o.customer_id) ?? 0) + 1);
  }
  const curCustIds = new Set(curOrders.filter((o) => o.status !== "cancelled").map((o) => o.customer_id));
  const prevCustIds = new Set(prevOrders.filter((o) => o.status !== "cancelled").map((o) => o.customer_id));
  const newCustomers = [...curCustIds].filter((cid) => (firstOrderTime.get(cid) ?? 0) >= bounds.currentStart).length;
  const returningCustomers = [...curCustIds].filter((cid) => (orderCountAll.get(cid) ?? 0) >= 2).length;
  const prevNew = [...prevCustIds].filter((cid) => inRange(new Date(firstOrderTime.get(cid) ?? 0).toISOString(), bounds.previousStart, bounds.previousEnd)).length;
  const prevReturning = [...prevCustIds].filter((cid) => (orderCountAll.get(cid) ?? 0) >= 2).length;
  const repeatRate = curCustIds.size ? Math.round((returningCustomers / curCustIds.size) * 100) : 0;

  const spendByCustomer = new Map<string, { orders: number; spend: number }>();
  for (const o of curDelivered) {
    const cur = spendByCustomer.get(o.customer_id) ?? { orders: 0, spend: 0 };
    cur.orders += 1;
    cur.spend = fromSantim(toSantim(cur.spend) + toSantim(salesAmount(o)));
    spendByCustomer.set(o.customer_id, cur);
  }
  const mostActiveCustomers = [...spendByCustomer.entries()]
    .map(([id, stat]) => ({ id, label: maskCustomerLabel(id), orders: stat.orders, spend: stat.spend }))
    .toSorted((a, b) => b.spend - a.spend || b.orders - a.orders)
    .slice(0, 6);
  const avgCustomerSpend = spendByCustomer.size ? fromSantim(Math.round(toSantim(grossSales) / spendByCustomer.size)) : 0;
  const avgOrderFrequency = curCustIds.size ? Math.round((curOrders.filter((o) => o.status !== "cancelled").length / curCustIds.size) * 10) / 10 : 0;

  // Reviews & satisfaction
  const scopedReviews = reviews.filter((r) => validBranch === "all" || !r.branchId || r.branchId === validBranch);
  const fallbackRating = vendors.length ? Math.round((vendors.reduce((s, v) => s + v.rating, 0) / vendors.length) * 10) / 10 : 0;
  const avgRating = scopedReviews.length ? Math.round((scopedReviews.reduce((s, r) => s + r.rating, 0) / scopedReviews.length) * 10) / 10 : fallbackRating;
  const prevReviews = scopedReviews.filter((r) => inRange(r.date, bounds.previousStart, bounds.previousEnd));
  const prevRating = prevReviews.length ? Math.round((prevReviews.reduce((s, r) => s + r.rating, 0) / prevReviews.length) * 10) / 10 : avgRating;
  const positiveCount = scopedReviews.filter((r) => r.rating >= 4).length;
  const negativeCount = scopedReviews.filter((r) => r.rating <= 2).length;
  const unanswered = scopedReviews.filter((r) => !r.reply && !r.officialResponse).length;
  const responseRate = scopedReviews.length ? Math.round(((scopedReviews.length - unanswered) / scopedReviews.length) * 100) : 0;

  // Sales series (8 buckets with previous comparison)
  const buckets = 8;
  const curSpan = Math.max(1, (bounds.currentEnd - bounds.currentStart) / buckets);
  const prevSpan = Math.max(1, (bounds.previousEnd - bounds.previousStart) / buckets);
  const salesSeries = Array.from({ length: buckets }, (_, i) => {
    const cs = bounds.currentStart + i * curSpan;
    const ce = i === buckets - 1 ? bounds.currentEnd : cs + curSpan;
    const ps = bounds.previousStart + i * prevSpan;
    const pe = i === buckets - 1 ? bounds.previousEnd : ps + prevSpan;
    const bCur = curOrders.filter((o) => inRange(o.created_at, cs, ce));
    const bPrev = prevOrders.filter((o) => inRange(o.created_at, ps, pe));
    const rev = fromSantim(sumSantim(bCur.filter((o) => o.status === "delivered").map(salesAmount)));
    const pRev = fromSantim(sumSantim(bPrev.filter((o) => o.status === "delivered").map(salesAmount)));
    const delCount = bCur.filter((o) => o.status === "delivered").length;
    return {
      label: new Date(ce).toLocaleDateString("en", { month: "short", day: "numeric" }),
      revenue: rev,
      previousRevenue: pRev,
      orders: bCur.length,
      aov: delCount ? fromSantim(Math.round(toSantim(rev) / delCount)) : 0,
    };
  });

  // Day-of-week & peak hour breakdown
  const dayCounts = Array.from({ length: 7 }, (_, i) => ({ day: DAYS[i]!, orders: 0, revenue: 0 }));
  const hourCounts = new Map<number, number>();
  for (const o of curOrders) {
    const d = new Date(o.created_at);
    const dayBucket = dayCounts[d.getDay()];
    if (dayBucket) {
      dayBucket.orders += 1;
      if (o.status === "delivered") dayBucket.revenue = fromSantim(toSantim(dayBucket.revenue) + toSantim(salesAmount(o)));
    }
    const h = d.getHours();
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
  }
  const peakDay = dayCounts.toSorted((a, b) => b.orders - a.orders)[0] ?? dayCounts[0]!;
  const peakHourEntry = [...hourCounts.entries()].toSorted((a, b) => b[1] - a[1])[0];
  const peakHourLabel = peakHourEntry ? `${String(peakHourEntry[0]).padStart(2, "0")}:00 (${peakHourEntry[1]} orders)` : "No orders";

  // Product & category analytics (delivered orders only!)
  const categoryOptions = [...new Set(products.map((p) => p.category))].toSorted();
  const productOptions = products
    .filter((p) => categoryFilter === "all" || p.category === categoryFilter)
    .map((p) => ({ id: p.id, name: p.name }))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  const prevProdRevMap = new Map<string, number>();
  for (const o of prevDelivered) {
    for (const item of o.items) {
      const lineRev = toSantim(item.unitPrice) * item.quantity;
      prevProdRevMap.set(item.productId, (prevProdRevMap.get(item.productId) ?? 0) + lineRev);
    }
  }

  const prodPerfMap = new Map<string, { id: string; name: string; category: string; image: string; units: number; revenue: number; prevRevenue: number; available: boolean; trendPct: number | null }>();
  const catMap = new Map<string, { category: string; units: number; revenue: number }>();
  for (const p of products) {
    if (categoryFilter !== "all" && p.category !== categoryFilter) continue;
    if (productFilter !== "all" && p.id !== productFilter) continue;
    const prevRev = fromSantim(prevProdRevMap.get(p.id) ?? 0);
    prodPerfMap.set(p.id, { id: p.id, name: p.name, category: p.category, image: p.image, units: 0, revenue: 0, prevRevenue: prevRev, available: p.available !== false, trendPct: null });
  }
  for (const o of curDelivered) {
    for (const item of o.items) {
      const prod = productById.get(item.productId);
      const cat = prod?.category ?? "Other";
      if (categoryFilter !== "all" && cat !== categoryFilter) continue;
      if (productFilter !== "all" && item.productId !== productFilter) continue;
      const lineRev = fromSantim(toSantim(item.unitPrice) * item.quantity);
      const prevRev = fromSantim(prevProdRevMap.get(item.productId) ?? 0);
      const pe = prodPerfMap.get(item.productId) ?? { id: item.productId, name: item.name, category: cat, image: prod?.image ?? "", units: 0, revenue: 0, prevRevenue: prevRev, available: true, trendPct: null };
      pe.units += item.quantity;
      pe.revenue = fromSantim(toSantim(pe.revenue) + toSantim(lineRev));
      prodPerfMap.set(item.productId, pe);
      const ce = catMap.get(cat) ?? { category: cat, units: 0, revenue: 0 };
      ce.units += item.quantity;
      ce.revenue = fromSantim(toSantim(ce.revenue) + toSantim(lineRev));
      catMap.set(cat, ce);
    }
  }
  const prodList = [...prodPerfMap.values()].map((p) => ({
    ...p,
    trendPct: computeDeltaPct(p.revenue, p.prevRevenue),
  }));
  const bestProducts = prodList.filter((p) => p.units > 0).toSorted((a, b) => b.revenue - a.revenue).slice(0, 8);
  const lowestProducts = prodList.toSorted((a, b) => a.revenue - b.revenue || a.units - b.units).slice(0, 6);
  const byCategory = [...catMap.values()].toSorted((a, b) => b.revenue - a.revenue);
  const menuPerf = menus.map((m) => {
    const pids = new Set(m.categories.flatMap((c) => c.productIds));
    const items = prodList.filter((p) => pids.has(p.id));
    return { id: m.id, name: m.name, products: items.length, revenue: fromSantim(sumSantim(items.map((i) => i.revenue))), units: items.reduce((s, i) => s + i.units, 0) };
  });

  // Orders analytics
  const cancelledOrders = curOrders.filter((o) => o.status === "cancelled");
  const reasonCounts = new Map<string, number>();
  for (const o of cancelledOrders) {
    const key = o.cancelReason || "Unspecified";
    reasonCounts.set(key, (reasonCounts.get(key) ?? 0) + 1);
  }
  const prepMins: number[] = [];
  for (const o of curOrders) {
    if (o.status_times?.accepted && o.status_times?.ready) {
      const m = Math.round((new Date(o.status_times.ready).getTime() - new Date(o.status_times.accepted).getTime()) / 60000);
      if (Number.isFinite(m) && m >= 0) prepMins.push(m);
    }
  }
  const avgPrepMinutes = prepMins.length ? Math.round(prepMins.reduce((s, x) => s + x, 0) / prepMins.length) : curOrders.length ? Math.round(curOrders.reduce((s, o) => s + o.delivery_minutes, 0) / curOrders.length) : 0;

  // Branch performance analytics (all authorized branches)
  const allCur = orders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const allPrev = orders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));
  const branchAnalytics = branches.map((b) => {
    const bo = allCur.filter((o) => branchOf(o) === b.id);
    const bp = allPrev.filter((o) => branchOf(o) === b.id);
    const bDel = bo.filter((o) => o.status === "delivered");
    const bCan = bo.filter((o) => o.status === "cancelled");
    const bRev = fromSantim(sumSantim(bDel.map(salesAmount)));
    const bPrevRev = fromSantim(sumSantim(bp.filter((o) => o.status === "delivered").map(salesAmount)));
    const bRevs = reviews.filter((r) => r.businessId === b.vendorId && (!r.branchId || r.branchId === b.id));
    const bRating = bRevs.length ? Math.round((bRevs.reduce((s, r) => s + r.rating, 0) / bRevs.length) * 10) / 10 : b.vendorRating;
    const bPrepSamples: number[] = [];
    for (const o of bo) {
      if (o.status_times?.accepted && o.status_times?.ready) {
        const m = Math.round((new Date(o.status_times.ready).getTime() - new Date(o.status_times.accepted).getTime()) / 60000);
        if (Number.isFinite(m) && m >= 0) bPrepSamples.push(m);
      }
    }
    const bAvgPrep = bPrepSamples.length
      ? Math.round(bPrepSamples.reduce((s, x) => s + x, 0) / bPrepSamples.length)
      : bo.length
        ? Math.round(bo.reduce((s, o) => s + o.delivery_minutes, 0) / bo.length)
        : 0;
    return {
      branchId: b.id,
      branchName: b.name,
      revenue: bRev,
      orders: bo.length,
      aov: bDel.length ? fromSantim(Math.round(toSantim(bRev) / bDel.length)) : 0,
      completionRate: bo.length ? Math.round((bDel.length / bo.length) * 100) : 0,
      cancellationRate: bo.length ? Math.round((bCan.length / bo.length) * 100) : 0,
      avgPrepMinutes: bAvgPrep,
      rating: bRating,
      customers: new Set(bo.filter((o) => o.status !== "cancelled").map((o) => o.customer_id)).size,
      deltaPct: computeDeltaPct(bRev, bPrevRev),
    };
  }).toSorted((a, b) => b.revenue - a.revenue);

  // Rating by product & low-rating complaint summary
  const prodRatingMap = new Map<string, { name: string; total: number; count: number }>();
  for (const rv of scopedReviews) {
    if (!rv.productId) continue;
    const pname = productById.get(rv.productId)?.name ?? rv.productId;
    const cur = prodRatingMap.get(rv.productId) ?? { name: pname, total: 0, count: 0 };
    cur.total += rv.rating;
    cur.count += 1;
    prodRatingMap.set(rv.productId, cur);
  }
  const ratingByProduct = [...prodRatingMap.entries()]
    .map(([id, v]) => ({ productId: id, name: v.name, rating: Math.round((v.total / v.count) * 10) / 10, count: v.count }))
    .toSorted((a, b) => b.count - a.count || a.rating - b.rating);
  const commonComplaints = scopedReviews
    .filter((rv) => rv.rating <= 2 && rv.comment.trim().length > 0)
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map((rv) => ({ id: rv.id, rating: rv.rating, comment: rv.comment, date: rv.date }));

  // Promotions analytics (explicitly separated from total business revenue!)
  const promoMetrics = computeOwnerPromoMetrics(promotions, validBranch, nowMs);

  return {
    bounds,
    branches,
    categoryOptions,
    productOptions,
    selectedBranchId: validBranch,
    selectedBranchLabel: validBranch === "all" ? `All Branches (${branches.length})` : (branchName.get(validBranch) ?? "Branch"),
    kpis: {
      totalRevenue: { value: grossSales, deltaPct: computeDeltaPct(grossSales, prevGrossSales) },
      totalOrders: { value: curOrders.length, deltaPct: computeDeltaPct(curOrders.length, prevOrders.length) },
      completedOrders: { value: curDelivered.length, deltaPct: computeDeltaPct(curDelivered.length, prevDelivered.length) },
      aov: { value: aov, deltaPct: computeDeltaPct(aov, prevAov) },
      avgRating: { value: avgRating, deltaPct: computeDeltaPct(avgRating, prevRating) },
      newCustomers: { value: newCustomers, deltaPct: computeDeltaPct(newCustomers, prevNew) },
      returningCustomers: { value: returningCustomers, deltaPct: computeDeltaPct(returningCustomers, prevReturning) },
      completionRate: { value: completionRate, deltaPct: computeDeltaPct(completionRate, prevCompletionRate) },
    },
    financeBreakdown: { grossSales, refundTotal, commissionTotal, netPayable },
    salesSeries,
    dayCounts,
    peakDay,
    peakHourLabel,
    ordersAnalytics: {
      byStatus: [
        { status: "Placed", count: curOrders.filter((o) => o.status === "placed").length },
        { status: "Accepted / Prep", count: curOrders.filter((o) => o.status === "accepted").length },
        { status: "Ready", count: curOrders.filter((o) => o.status === "ready").length },
        { status: "Picked up", count: curOrders.filter((o) => o.status === "picked_up").length },
        { status: "Delivered", count: curDelivered.length },
        { status: "Cancelled", count: cancelledOrders.length },
      ],
      completed: curDelivered.length,
      cancelled: cancelledOrders.length,
      avgPrepMinutes,
      avgCompletionMinutes: curDelivered.length ? Math.round(curDelivered.reduce((s, o) => s + o.delivery_minutes, 0) / curDelivered.length) : 0,
      rejectionRate: curOrders.length ? Math.round((cancelledOrders.length / curOrders.length) * 100) : 0,
      cancelReasons: [...reasonCounts.entries()].map(([reason, count]) => ({ reason, count })).toSorted((a, b) => b.count - a.count),
    },
    productsAnalytics: {
      bestProducts,
      lowestProducts,
      byCategory,
      menuPerf,
      availableRevenue: fromSantim(sumSantim(prodList.filter((p) => p.available).map((p) => p.revenue))),
      unavailableCount: prodList.filter((p) => !p.available).length,
    },
    branchAnalytics,
    customerAnalytics: {
      totalServed: curCustIds.size,
      newCustomers,
      returningCustomers,
      repeatRate,
      avgCustomerSpend,
      avgOrderFrequency,
      mostActiveCustomers,
      byBranch: branchAnalytics.map((b) => ({ branchName: b.branchName, customers: b.customers })),
    },
    promoMetrics,
    satisfaction: {
      avgRating,
      totalReviews: scopedReviews.length,
      positiveCount,
      negativeCount,
      neutralCount: Math.max(0, scopedReviews.length - positiveCount - negativeCount),
      unanswered,
      responseRate,
      ratingByBranch: branchAnalytics.map((b) => ({ branchName: b.branchName, rating: b.rating })),
      ratingByProduct,
      commonComplaints,
    },
  };
}
