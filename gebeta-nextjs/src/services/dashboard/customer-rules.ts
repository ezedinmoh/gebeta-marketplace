import type { Order } from "@/services/types";
import type { Payment, Refund, SupportTicket } from "./types";

export type SafeCustomer = {
  id: string;
  email: string;
  verified: boolean;
  phoneVerified?: boolean;
  status?: "active" | "suspended" | "blocked" | "pending" | "deactivated";
  name: string;
  phone: string;
  roles: string[];
  createdAt: string;
  lastActiveAt?: string;
  lastLoginAt?: string;
  failedLoginAttempts?: number;
  activeSessions?: number;
  preferredLanguage?: "EN" | "AM";
  city?: string;
  manualSegments?: string[];
  deletionRequestedAt?: string;
  addresses?: Array<{
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    city: string;
    area: string;
    street: string;
    isDefault: boolean;
    active: boolean;
    updatedAt: string;
  }>;
  notes?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  restrictions?: Array<{
    id: string;
    type: "suspend" | "block" | "activate" | "unblock" | "deactivate";
    reason: string;
    reference?: string;
    actor: string;
    startedAt: string;
    expiresAt?: string;
    status: "active" | "resolved";
  }>;
  securityEvents?: Array<{ id: string; label: string; actor: string; timestamp: string }>;
  activityHistory?: Array<{ id: string; action: string; actor: string; detail?: string; timestamp: string }>;
};

export type SegmentThresholds = {
  returningMinOrders: number;
  loyalMinOrders: number;
  highValueMinSpend: number;
  inactiveDays: number;
  frequentCancelRatePct: number;
};

export const DEFAULT_SEGMENT_THRESHOLDS: SegmentThresholds = {
  returningMinOrders: 2,
  loyalMinOrders: 5,
  highValueMinSpend: 3000,
  inactiveDays: 30,
  frequentCancelRatePct: 30,
};

export function orderCompletedValue(order: Order): number {
  return Math.max(0, order.subtotal + order.delivery_fee - (order.discount ?? 0));
}

/** Strict financial metrics: LTV and total spend come from completed (delivered) orders only. */
export function computeCustomerMetrics(
  customer: SafeCustomer,
  orders: Order[],
  payments: Payment[],
  refunds: Refund[],
  nowMs: number,
) {
  const mine = orders.filter((o) => o.customer_id === customer.id);
  const delivered = mine.filter((o) => o.status === "delivered");
  const cancelled = mine.filter((o) => o.status === "cancelled");
  const lifetimeValue = delivered.reduce((s, o) => s + orderCompletedValue(o), 0);
  const avgOrderValue = delivered.length ? Math.round(lifetimeValue / delivered.length) : 0;
  const orderIds = new Set(mine.map((o) => o.id));
  const paidTotal = payments
    .filter((p) => orderIds.has(p.orderId) && p.status === "PAID")
    .reduce((s, p) => s + p.amount, 0);
  const refundedTotal = refunds
    .filter((r) => orderIds.has(r.orderId) && r.status === "approved")
    .reduce((s, r) => s + r.amount, 0);
  const lastOrderAt = mine
    .map((o) => o.created_at)
    .toSorted()
    .at(-1);
  const lastActivityAt = customer.lastActiveAt ?? lastOrderAt ?? customer.createdAt;
  const daysSinceActive = Math.max(0, Math.floor((nowMs - new Date(lastActivityAt).getTime()) / 86400000));
  const cancelRatePct = mine.length ? Math.round((cancelled.length / mine.length) * 100) : 0;

  return {
    totalOrders: mine.length,
    completedOrders: delivered.length,
    cancelledOrders: cancelled.length,
    lifetimeValue,
    avgOrderValue,
    paidTotal,
    refundedTotal,
    lastOrderAt,
    lastActivityAt,
    daysSinceActive,
    cancelRatePct,
  };
}

export function getCustomerSegments(
  customer: SafeCustomer,
  orders: Order[],
  nowMs: number,
  thresholds: SegmentThresholds = DEFAULT_SEGMENT_THRESHOLDS,
): string[] {
  const m = computeCustomerMetrics(customer, orders, [], [], nowMs);
  const tags: string[] = [];
  if (m.completedOrders === 0) tags.push("New");
  if (m.daysSinceActive <= thresholds.inactiveDays) tags.push("Active");
  else tags.push("Inactive");
  if (m.completedOrders >= thresholds.returningMinOrders) tags.push("Returning");
  if (m.completedOrders >= thresholds.loyalMinOrders) tags.push("Loyal");
  if (m.lifetimeValue >= thresholds.highValueMinSpend) tags.push("High-value");
  if (m.daysSinceActive > thresholds.inactiveDays && m.completedOrders >= 1) tags.push("At-risk");
  if (m.totalOrders >= 2 && m.cancelRatePct >= thresholds.frequentCancelRatePct) tags.push("Frequent cancels");
  (customer.manualSegments ?? []).forEach((s) => {
    if (!tags.includes(s)) tags.push(s);
  });
  return tags;
}

export function computeCustomerKpis(customers: SafeCustomer[], orders: Order[], nowMs: number) {
  let active = 0;
  let newCount = 0;
  let inactive = 0;
  let suspended = 0;
  let verified = 0;
  let ordered = 0;
  let returning = 0;
  for (const c of customers) {
    const st = c.status ?? "active";
    if (st === "active") active++;
    if (st === "suspended" || st === "blocked") suspended++;
    if (c.verified || c.phoneVerified) verified++;
    const m = computeCustomerMetrics(c, orders, [], [], nowMs);
    if (m.totalOrders > 0) ordered++;
    if (m.completedOrders >= DEFAULT_SEGMENT_THRESHOLDS.returningMinOrders) returning++;
    if (nowMs - new Date(c.createdAt).getTime() <= 30 * 86400000) newCount++;
    if (m.daysSinceActive > DEFAULT_SEGMENT_THRESHOLDS.inactiveDays) inactive++;
  }
  return {
    total: customers.length,
    active,
    newCount,
    inactive,
    suspended,
    verified,
    ordered,
    returning,
  };
}

export type CustomerAttentionFlag = {
  id: string;
  customerId: string;
  customerName: string;
  reason: string;
  severity: "high" | "medium" | "low";
};

/** Investigation indicators only — never automatic proof of wrongdoing. */
export function detectCustomerAttentionFlags(
  customers: SafeCustomer[],
  orders: Order[],
  refunds: Refund[],
  tickets: SupportTicket[],
  nowMs: number,
): CustomerAttentionFlag[] {
  const flags: CustomerAttentionFlag[] = [];
  for (const c of customers) {
    const m = computeCustomerMetrics(c, orders, [], refunds, nowMs);
    const mineIds = new Set(orders.filter((o) => o.customer_id === c.id).map((o) => o.id));
    const refundCount = refunds.filter((r) => mineIds.has(r.orderId)).length;
    const openTickets = tickets.filter((t) => t.accountId === c.id && t.status !== "resolved").length;
    if ((c.failedLoginAttempts ?? 0) >= 3) {
      flags.push({ id: `fl-${c.id}`, customerId: c.id, customerName: c.name, reason: `${c.failedLoginAttempts} failed login attempts`, severity: "high" });
    }
    if (m.totalOrders >= 3 && m.cancelRatePct >= 40) {
      flags.push({ id: `cn-${c.id}`, customerId: c.id, customerName: c.name, reason: `High cancellation rate (${m.cancelRatePct}%)`, severity: "medium" });
    }
    if (refundCount >= 2) {
      flags.push({ id: `rf-${c.id}`, customerId: c.id, customerName: c.name, reason: `${refundCount} refund requests`, severity: "medium" });
    }
    if (openTickets >= 2) {
      flags.push({ id: `tk-${c.id}`, customerId: c.id, customerName: c.name, reason: `${openTickets} open support tickets`, severity: "medium" });
    }
    if (!c.verified && !c.phoneVerified) {
      flags.push({ id: `vr-${c.id}`, customerId: c.id, customerName: c.name, reason: "Email & phone unverified", severity: "low" });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return flags.toSorted((a, b) => rank[a.severity] - rank[b.severity]);
}

export type CustomerFilters = {
  q: string;
  tab: "overview" | "all" | "verification" | "segmentation" | "restrictions";
  status: "all" | "active" | "suspended" | "blocked" | "pending" | "deactivated";
  verified: "all" | "yes" | "no";
  segment: string;
  orderActivity: "all" | "ordered" | "none" | "returning";
  minSpend: string;
  restrictedOnly: boolean;
};

export function defaultCustomerFilters(): CustomerFilters {
  return {
    q: "",
    tab: "overview",
    status: "all",
    verified: "all",
    segment: "all",
    orderActivity: "all",
    minSpend: "",
    restrictedOnly: false,
  };
}

export function filterCustomers(
  customers: SafeCustomer[],
  orders: Order[],
  payments: Payment[],
  filters: CustomerFilters,
  nowMs: number,
  thresholds: SegmentThresholds = DEFAULT_SEGMENT_THRESHOLDS,
): SafeCustomer[] {
  const q = filters.q.trim().toLowerCase();
  const minSpend = filters.minSpend !== "" ? Number(filters.minSpend) : null;
  return customers.filter((c) => {
    const st = c.status ?? "active";
    if (filters.tab === "restrictions" && st !== "suspended" && st !== "blocked" && !c.deletionRequestedAt) {
      return false;
    }
    if (filters.status !== "all" && st !== filters.status) return false;
    if (filters.restrictedOnly && st !== "suspended" && st !== "blocked") return false;
    const isVer = Boolean(c.verified || c.phoneVerified);
    if (filters.verified === "yes" && !isVer) return false;
    if (filters.verified === "no" && isVer) return false;
    const m = computeCustomerMetrics(c, orders, payments, [], nowMs);
    if (filters.orderActivity === "ordered" && m.totalOrders === 0) return false;
    if (filters.orderActivity === "none" && m.totalOrders > 0) return false;
    if (filters.orderActivity === "returning" && m.completedOrders < thresholds.returningMinOrders) return false;
    if (minSpend !== null && Number.isFinite(minSpend) && m.lifetimeValue < minSpend) return false;
    if (filters.segment !== "all") {
      const segs = getCustomerSegments(c, orders, nowMs, thresholds);
      if (!segs.includes(filters.segment)) return false;
    }
    if (q) {
      const customerOrderIds = orders.filter((o) => o.customer_id === c.id).map((o) => o.id).join(" ");
      const hay = [c.name, c.id, c.email, c.phone, c.city ?? "", customerOrderIds].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeCustomerAnalytics(customers: SafeCustomer[], orders: Order[], nowMs: number) {
  const enriched = customers.map((c) => ({
    customer: c,
    metrics: computeCustomerMetrics(c, orders, [], [], nowMs),
  }));
  const topByLtv = enriched.toSorted((a, b) => b.metrics.lifetimeValue - a.metrics.lifetimeValue).slice(0, 6);
  const byCity = new Map<string, number>();
  customers.forEach((c) => {
    const city = c.city || "Addis Ababa";
    byCity.set(city, (byCity.get(city) ?? 0) + 1);
  });
  return {
    topByLtv,
    byCity: [...byCity.entries()].map(([city, count]) => ({ city, count })).toSorted((a, b) => b.count - a.count),
  };
}
