import type { DashboardData } from "./repository";
import {
  computeOrderCommission,
  fromSantim,
  getEffectiveCommissionBase,
  normalizePaymentStatus,
  normalizeRefundStatus,
  sumSantim,
} from "./finance-rules";
import { orderGrandTotal } from "./order-rules";
import {
  computeDeliveryMetrics,
  isDelayedDelivery,
  isWaitingTooLong,
  resolveDeliveryStatus,
  riderWorkload,
} from "./delivery-rules";

export type OverviewDatePreset = "today" | "yesterday" | "7d" | "30d" | "90d" | "custom";

export type DateBounds = {
  preset: OverviewDatePreset;
  currentStart: number;
  currentEnd: number;
  previousStart: number;
  previousEnd: number;
  days: number;
  label: string;
};

export function computeDateBounds(
  preset: OverviewDatePreset,
  customFrom: string,
  customTo: string,
  nowMs: number,
): DateBounds {
  const dayMs = 86400000;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();

  let currentStart = nowMs - 30 * dayMs;
  let currentEnd = nowMs;
  let label = "Last 30 days";

  if (preset === "today") {
    currentStart = todayStart;
    currentEnd = nowMs;
    label = "Today";
  } else if (preset === "yesterday") {
    currentStart = todayStart - dayMs;
    currentEnd = todayStart - 1;
    label = "Yesterday";
  } else if (preset === "7d") {
    currentStart = nowMs - 7 * dayMs;
    label = "Last 7 days";
  } else if (preset === "90d") {
    currentStart = nowMs - 90 * dayMs;
    label = "Last 90 days";
  } else if (preset === "custom" && customFrom && customTo) {
    const from = new Date(`${customFrom}T00:00:00`).getTime();
    const to = new Date(`${customTo}T23:59:59.999`).getTime();
    if (!Number.isNaN(from) && !Number.isNaN(to) && to >= from) {
      currentStart = from;
      currentEnd = to;
      label = `${customFrom} – ${customTo}`;
    }
  }

  const span = Math.max(dayMs, currentEnd - currentStart);
  return {
    preset,
    currentStart,
    currentEnd,
    previousStart: currentStart - span,
    previousEnd: currentStart - 1,
    days: Math.max(1, Math.round(span / dayMs)),
    label,
  };
}

export function percentDelta(current: number, previous: number): number | undefined {
  if (previous <= 0) return current > 0 ? 100 : undefined;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export type AlertSeverity = "critical" | "high" | "medium" | "low";

export type AttentionAlert = {
  id: string;
  severity: AlertSeverity;
  title: string;
  module: string;
  count: number;
  to:
    | "/dashboard/orders"
    | "/dashboard/delivery"
    | "/dashboard/businesses/applications"
    | "/dashboard/finance/receipts"
    | "/dashboard/refunds"
    | "/dashboard/support"
    | "/dashboard/reviews"
    | "/dashboard/integrations"
    | "/dashboard/team";
  actionLabel: string;
};

export type ServiceHealthItem = {
  id: string;
  name: string;
  status: "Operational" | "Degraded" | "Offline" | "Unknown";
  detail: string;
};

function probeBrowserStorage(): "Operational" | "Degraded" {
  if (typeof window === "undefined") return "Operational";
  try {
    const k = "__gebeta_health__";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return "Operational";
  } catch {
    return "Degraded";
  }
}

export function aggregatePlatformOverview(
  data: DashboardData,
  bounds: DateBounds,
  nowMs: number,
) {
  const globalRatePct = data.platformSettings?.commission ?? 10;
  const commissionRate = globalRatePct / 100;
  const baseConfig = getEffectiveCommissionBase(data.platformSettings);
  const inCurrent = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= bounds.currentStart && t <= bounds.currentEnd;
  };
  const inPrev = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= bounds.previousStart && t <= bounds.previousEnd;
  };

  const orders = data.orders.filter((o) => inCurrent(o.created_at));
  const prevOrders = data.orders.filter((o) => inPrev(o.created_at));
  const delivered = orders.filter((o) => o.status === "delivered");
  const prevDelivered = prevOrders.filter((o) => o.status === "delivered");

  const gov = delivered.reduce((s, o) => s + orderGrandTotal(o), 0);
  const prevGov = prevDelivered.reduce((s, o) => s + orderGrandTotal(o), 0);
  const commission = Math.round(
    fromSantim(sumSantim(delivered.map((o) => computeOrderCommission(o, globalRatePct, baseConfig).commissionAmount))),
  );
  const prevCommission = Math.round(
    fromSantim(sumSantim(prevDelivered.map((o) => computeOrderCommission(o, globalRatePct, baseConfig).commissionAmount))),
  );
  const aov = delivered.length ? Math.round(gov / delivered.length) : 0;

  // Finance (strict accounting separation: GOV != revenue, payouts != new revenue)
  const periodPayments = data.payments.filter((p) => inCurrent(p.date));
  const successfulPayments = periodPayments
    .filter((p) => normalizePaymentStatus(p.status) === "successful")
    .reduce((s, p) => s + p.amount, 0);
  const pendingPayments = periodPayments
    .filter((p) => {
      const st = normalizePaymentStatus(p.status);
      return st === "pending" || st === "pending_verification";
    })
    .reduce((s, p) => s + p.amount, 0);
  const failedPayments = periodPayments
    .filter((p) => normalizePaymentStatus(p.status) === "failed")
    .reduce((s, p) => s + p.amount, 0);
  const refundTotal = data.refunds
    .filter((r) => inCurrent(r.date) && normalizeRefundStatus(r.status) !== "rejected" && normalizeRefundStatus(r.status) !== "failed")
    .reduce((s, r) => s + r.amount, 0);
  const paidPayouts = data.settlements
    .filter((s) => s.status === "paid")
    .reduce((sum, s) => sum + s.amount, 0);
  const outstandingPayouts = data.settlements
    .filter((s) => s.status !== "paid")
    .reduce((sum, s) => sum + s.amount, 0);

  // Trend series (8 buckets across selected range)
  const buckets = 8;
  const bucketSpan = Math.max(1, (bounds.currentEnd - bounds.currentStart) / buckets);
  const trendSeries = Array.from({ length: buckets }, (_, index) => {
    const start = bounds.currentStart + index * bucketSpan;
    const end = index === buckets - 1 ? bounds.currentEnd : start + bucketSpan;
    const bOrders = orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= start && t <= end;
    });
    const bDeliv = bOrders.filter((o) => o.status === "delivered");
    const bGov = bDeliv.reduce((s, o) => s + orderGrandTotal(o), 0);
    return {
      label: new Date(end).toLocaleDateString("en", { month: "short", day: "numeric" }),
      orders: bOrders.length,
      cancelled: bOrders.filter((o) => o.status === "cancelled").length,
      gov: Math.round(bGov),
      commission: Math.round(
        fromSantim(sumSantim(bDeliv.map((o) => computeOrderCommission(o, globalRatePct, baseConfig).commissionAmount))),
      ),
    };
  });

  // Revenue by business & category
  const revenueByBusiness = data.vendors
    .map((vendor) => {
      const vOrders = orders.filter((o) => o.shop_id === vendor.id);
      const rev = vOrders
        .filter((o) => o.status === "delivered")
        .reduce((s, o) => s + orderGrandTotal(o), 0);
      return { id: vendor.id, name: vendor.name, category: vendor.category, orders: vOrders.length, revenue: rev, rating: vendor.rating };
    })
    .toSorted((a, b) => b.revenue - a.revenue);

  const catTotals = new Map<string, number>();
  for (const row of revenueByBusiness) {
    catTotals.set(row.category, (catTotals.get(row.category) ?? 0) + row.revenue);
  }
  const revenueByCategory = Array.from(catTotals.entries())
    .map(([category, revenue]) => ({ category, revenue }))
    .toSorted((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Marketplace stats (current state where appropriate)
  const customers = data.accounts.filter((a) => a.roles.includes("customer"));
  const newCustomers = customers.filter((a) => inCurrent(a.createdAt)).length;
  const prevNewCustomers = customers.filter((a) => inPrev(a.createdAt)).length;
  const pendingApps = data.sellerApplications.filter((a) => (a.status ?? "pending") === "pending").length;
  const activeProducts = data.products.filter((p) => p.available !== false).length;
  const popularProducts = data.products
    .map((product) => ({
      id: product.id,
      name: product.name,
      vendorName: data.vendors.find((v) => v.id === product.vendorId)?.name ?? "",
      sold: orders.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === product.id).reduce((q, i) => q + i.quantity, 0),
        0,
      ),
    }))
    .toSorted((a, b) => b.sold - a.sold)
    .slice(0, 5);

  // Orders & Delivery (live operational metrics remain current)
  const deliveryMetrics = computeDeliveryMetrics(data.orders, data.riders, nowMs);
  const busyRiders = data.riders.filter((r) => r.active && r.online && riderWorkload(data.orders, r.id) > 0).length;
  const offlineRiders = data.riders.filter((r) => r.active && !r.online).length;
  const inactiveRiders = data.riders.filter((r) => !r.active).length;
  const pendingRiderApps = data.superAdmin?.riderApplications.filter((a) => a.status === "pending").length ?? 0;
  const totalDeliveredAll = data.orders.filter((o) => resolveDeliveryStatus(o) === "delivered").length;
  const totalFailedAll = data.orders.filter((o) => resolveDeliveryStatus(o) === "failed").length;
  const completionRate =
    totalDeliveredAll + totalFailedAll > 0
      ? Math.round((totalDeliveredAll / (totalDeliveredAll + totalFailedAll)) * 100)
      : 100;

  const orderStatusCounts = {
    placed: orders.filter((o) => o.status === "placed").length,
    accepted: orders.filter((o) => o.status === "accepted").length,
    ready: orders.filter((o) => o.status === "ready").length,
    picked_up: orders.filter((o) => o.status === "picked_up").length,
    delivered: delivered.length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
  };

  // Promotions & marketing
  const activePromos = data.promotions.filter((p) => p.active);
  const scheduledPromos = data.promotions.filter((p) => new Date(p.startsAt).getTime() > nowMs);
  const expiredPromos = data.promotions.filter((p) => new Date(p.endsAt).getTime() < nowMs);
  const totalRedemptions = data.promotions.reduce((s, p) => s + p.used, 0);
  const estimatedDiscounts = data.orders.reduce((s, o) => s + (o.discount ?? 0), 0);
  const campaigns = data.superAdmin?.campaigns ?? [];
  const topPromos = data.promotions.toSorted((a, b) => b.used - a.used).slice(0, 4);

  // Support & Reviews
  const openTickets = data.supportTickets.filter((t) => t.status !== "resolved");
  const unassignedTickets = openTickets.filter((t) => !t.assignedTo).length;
  const highPriorityTickets = openTickets.filter((t) => t.priority === "high" || t.priority === "urgent").length;
  const resolvedTickets = data.supportTickets.filter((t) => t.status === "resolved").length;
  const reviews = data.superAdmin?.reviews ?? [];
  const avgRating = reviews.length
    ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
    : 0;
  const lowRated = reviews.filter((r) => r.rating <= 2).length;
  const unanswered = reviews.filter((r) => !r.reply).length;
  const flaggedReviews = reviews.filter((r) => r.status === "flagged").length;

  // Deduplicated Administrative Attention Center (unresolved only)
  const pendingReceipts = data.payments.filter((p) => p.status === "PENDING_VERIFICATION").length;
  const pendingRefunds = data.refunds.filter((r) => {
    const st = normalizeRefundStatus(r.status);
    return st === "pending" || st === "under_review";
  }).length;
  const waitingOrders = data.orders.filter((o) => isWaitingTooLong(o, nowMs)).length;
  const delayedCount = data.orders.filter((o) => isDelayedDelivery(o, nowMs)).length;

  const alertsRaw: AttentionAlert[] = [
    { id: "failed-dlv", severity: "critical", title: "Failed delivery attempts", module: "Delivery", count: deliveryMetrics.failedCount, to: "/dashboard/delivery", actionLabel: "Investigate" },
    { id: "unassigned-dlv", severity: "high", title: "Unassigned deliveries", module: "Delivery", count: deliveryMetrics.unassignedCount, to: "/dashboard/delivery", actionLabel: "Open dispatch" },
    { id: "delayed-dlv", severity: "high", title: "Delayed deliveries", module: "Delivery", count: delayedCount, to: "/dashboard/delivery", actionLabel: "Investigate" },
    { id: "waiting-orders", severity: "high", title: "Orders waiting too long", module: "Orders", count: waitingOrders, to: "/dashboard/orders", actionLabel: "View orders" },
    { id: "pending-refunds", severity: "high", title: "Pending refund requests", module: "Finance", count: pendingRefunds, to: "/dashboard/refunds", actionLabel: "Review refunds" },
    { id: "pending-receipts", severity: "medium", title: "Receipts awaiting review", module: "Finance", count: pendingReceipts, to: "/dashboard/finance/receipts", actionLabel: "Reconcile" },
    { id: "pending-apps", severity: "medium", title: "Pending business applications", module: "Businesses", count: pendingApps, to: "/dashboard/businesses/applications", actionLabel: "Review applications" },
    { id: "open-support", severity: "medium", title: "Unresolved support tickets", module: "Support", count: openTickets.length, to: "/dashboard/support", actionLabel: "Review tickets" },
    { id: "flagged-reviews", severity: "low", title: "Flagged reviews to moderate", module: "Reviews", count: flaggedReviews, to: "/dashboard/reviews", actionLabel: "Moderate" },
  ];
  const severityOrder: Record<AlertSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  const attention = alertsRaw
    .filter((item) => item.count > 0)
    .toSorted((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || b.count - a.count);

  // Honest System Health (never claim disconnected external providers are Operational)
  const storageHealth = probeBrowserStorage();
  const systemHealth: ServiceHealthItem[] = [
    { id: "storage", name: "Browser local store", status: storageHealth, detail: "Probed live in this browser" },
    { id: "db", name: "Backend database", status: "Offline", detail: "Not connected (demo mode)" },
    { id: "api", name: "Backend API", status: "Offline", detail: "Not connected (demo mode)" },
    { id: "payments", name: "Payment gateway (Chapa)", status: "Offline", detail: "Not connected (placeholder config)" },
    { id: "media", name: "Media storage / CDN", status: "Unknown", detail: "Local static assets only" },
    { id: "messaging", name: "Email & SMS service", status: "Offline", detail: "Not connected (previews only)" },
  ];

  return {
    commissionRate,
    globalKpis: {
      gov,
      govDelta: percentDelta(gov, prevGov),
      commission,
      commissionDelta: percentDelta(commission, prevCommission),
      orders: orders.length,
      ordersDelta: percentDelta(orders.length, prevOrders.length),
      customers: customers.length,
      newCustomersDelta: percentDelta(newCustomers, prevNewCustomers),
      businesses: data.vendors.length,
      activeDeliveries: deliveryMetrics.activeCount,
    },
    finance: {
      gov,
      commission,
      successfulPayments,
      pendingPayments,
      failedPayments,
      refundTotal,
      paidPayouts,
      outstandingPayouts,
      trendSeries,
      revenueByBusiness: revenueByBusiness.slice(0, 6),
      revenueByCategory,
    },
    marketplace: {
      totalBusinesses: data.vendors.length,
      activeBusinesses: data.vendors.filter((v) => (v.status ?? "active") === "active").length,
      openBusinesses: data.vendors.filter((v) => v.isOpen !== false).length,
      offlineBusinesses: data.vendors.filter((v) => v.isOpen === false).length,
      pendingApps,
      suspendedBusinesses: data.vendors.filter((v) => v.status === "suspended").length,
      totalCustomers: customers.length,
      newCustomers,
      activeCustomers: customers.filter((a) => a.status !== "suspended").length,
      suspendedCustomers: customers.filter((a) => a.status === "suspended").length,
      verifiedCustomers: customers.filter((a) => a.verified).length,
      totalProducts: data.products.length,
      activeProducts,
      inactiveProducts: data.products.length - activeProducts,
      topBusinesses: revenueByBusiness.slice(0, 5),
      popularProducts,
    },
    ordersDelivery: {
      total: orders.length,
      aov,
      ...orderStatusCounts,
      delivery: deliveryMetrics,
      busyRiders,
      completionRate,
    },
    riders: {
      total: data.riders.length,
      active: data.riders.filter((r) => r.active).length,
      available: Math.max(0, deliveryMetrics.availableRiderCount - busyRiders),
      busy: busyRiders,
      offline: offlineRiders,
      suspended: inactiveRiders,
      awaitingVerification: pendingRiderApps,
      completionRate,
    },
    promotions: {
      active: activePromos.length,
      scheduled: scheduledPromos.length,
      expired: expiredPromos.length,
      activeCampaigns: campaigns.filter((c) => c.status === "scheduled").length,
      totalRedemptions,
      estimatedDiscounts,
      topPromos,
    },
    supportReviews: {
      openTickets: openTickets.length,
      unassignedTickets,
      highPriorityTickets,
      resolvedTickets,
      totalReviews: reviews.length,
      avgRating,
      lowRated,
      unanswered,
      flaggedReviews,
    },
    attention,
    attentionCount: attention.reduce((s, item) => s + item.count, 0),
    systemHealth,
    recentActivity: data.activityLogs.slice(0, 8),
  };
}

export type PlatformOverviewSummary = ReturnType<typeof aggregatePlatformOverview>;
