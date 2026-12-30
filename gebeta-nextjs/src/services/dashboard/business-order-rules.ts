import type { Vendor } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import type { Order, OrderStatus } from "../types";
import { collectOwnerBranches, resolveOrderBranchId } from "./business-dashboard-metrics";
import { fromSantim, sumSantim, toSantim } from "./finance-rules";
import { orderGrandTotal } from "./order-rules";

export type BusinessOrdersSection = "overview" | "all" | "active" | "completed" | "cancelled";
export type BusinessOrderSort = "newest" | "oldest" | "highest" | "lowest";

export type BusinessOrderCancellationCategory =
  | "customer"
  | "business_rejection"
  | "business_cancellation"
  | "admin"
  | "system";

export const OWNER_ACCEPT_ALERT_MINUTES = 10;
export const OWNER_PREP_ALERT_MINUTES = 30;

export const BUSINESS_REJECTION_REASONS = [
  "Item out of stock",
  "Kitchen at full capacity",
  "Branch closing soon / unavailable",
  "Unable to fulfill special instructions",
  "Other operational reason",
] as const;

export const ALLOWED_OWNER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: [],
  picked_up: [],
  delivered: [],
  cancelled: [],
};

export function canOwnerTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_OWNER_TRANSITIONS[from].includes(to);
}

export function deriveCancellationCategory(order: Order): BusinessOrderCancellationCategory {
  const by = (order.cancelledBy ?? "").toLowerCase();
  const reason = (order.cancelReason ?? "").toLowerCase();
  if (by.includes("owner") || by.includes("business") || by.includes("seller")) {
    return order.status_times?.accepted ? "business_cancellation" : "business_rejection";
  }
  if (by.includes("admin") || by.includes("super") || by.includes("manager")) return "admin";
  if (by.includes("system")) return "system";
  if (reason.includes("customer")) return "customer";
  if (reason.includes("out of stock") || reason.includes("business unavailable")) {
    return order.status_times?.accepted ? "business_cancellation" : "business_rejection";
  }
  return "system";
}

export function elapsedMinutes(iso: string, nowMs: number): number {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, Math.floor((nowMs - ts) / 60000));
}

export function isWaitingTooLongOrder(order: Order, nowMs: number): boolean {
  return order.status === "placed" && elapsedMinutes(order.created_at, nowMs) >= OWNER_ACCEPT_ALERT_MINUTES;
}

export function isPrepDelayedOrder(order: Order, nowMs: number): boolean {
  if (order.status !== "accepted") return false;
  const start = order.status_times?.accepted ?? order.created_at;
  return elapsedMinutes(start, nowMs) >= OWNER_PREP_ALERT_MINUTES;
}

export type BusinessOrderAlert = {
  id: string;
  severity: "high" | "normal";
  title: string;
  branchName: string;
  orderId: string;
};

export function computeBusinessOrderMetrics(
  orders: Order[],
  vendors: Vendor[],
  branchId: string,
  nowMs: number,
  periodDays = 30,
) {
  const branches = collectOwnerBranches(vendors);
  const validBranch = branchId !== "all" && branches.some((b) => b.id === branchId) ? branchId : "all";
  const branchOf = (o: Order) => resolveOrderBranchId(o, vendors, branches);
  const branchNameOf = (o: Order) => branches.find((b) => b.id === branchOf(o))?.name ?? "Main Branch";

  const cutoff = periodDays > 0 ? nowMs - periodDays * 86400000 : 0;
  const scoped = (validBranch === "all" ? orders : orders.filter((o) => branchOf(o) === validBranch)).filter(
    (o) => new Date(o.created_at).getTime() >= cutoff,
  );
  const delivered = scoped.filter((o) => o.status === "delivered");
  const revenue = fromSantim(
    sumSantim(
      delivered.map((o) => fromSantim(Math.max(0, toSantim(o.subtotal) - toSantim(o.discount ?? 0)))),
    ),
  );
  const aov = delivered.length ? fromSantim(Math.round(toSantim(revenue) / delivered.length)) : 0;

  const prepDurations: number[] = [];
  for (const o of scoped) {
    const acc = o.status_times?.accepted;
    const rdy = o.status_times?.ready;
    if (acc && rdy) {
      const mins = Math.round((new Date(rdy).getTime() - new Date(acc).getTime()) / 60000);
      if (Number.isFinite(mins) && mins >= 0) prepDurations.push(mins);
    }
  }
  const avgPrepMinutes = prepDurations.length
    ? Math.round(prepDurations.reduce((s, n) => s + n, 0) / prepDurations.length)
    : scoped.length
      ? Math.round(scoped.reduce((s, o) => s + o.delivery_minutes, 0) / scoped.length)
      : 0;

  const counts = {
    total: scoped.length,
    newOrders: scoped.filter((o) => o.status === "placed").length,
    preparing: scoped.filter((o) => o.status === "accepted").length,
    ready: scoped.filter((o) => o.status === "ready").length,
    pickedUp: scoped.filter((o) => o.status === "picked_up").length,
    delivered: delivered.length,
    cancelled: scoped.filter((o) => o.status === "cancelled").length,
  };

  // Branch comparison across all authorized branches
  const periodAll = orders.filter((o) => new Date(o.created_at).getTime() >= cutoff);
  const branchComparison = branches.map((b) => {
    const bo = periodAll.filter((o) => branchOf(o) === b.id);
    return {
      branchId: b.id,
      branchName: b.name,
      autoAccept: Boolean(vendors.find((v) => v.id === b.vendorId)?.autoAccept),
      total: bo.length,
      pending: bo.filter((o) => o.status === "placed").length,
      completed: bo.filter((o) => o.status === "delivered").length,
      cancelled: bo.filter((o) => o.status === "cancelled").length,
    };
  });

  // Actionable alerts tagged with branch
  const alerts: BusinessOrderAlert[] = [];
  for (const o of scoped) {
    if (isWaitingTooLongOrder(o, nowMs)) {
      alerts.push({
        id: `wait-${o.id}`,
        severity: "high",
        title: `${orderNumber(o.id)} waiting ${elapsedMinutes(o.created_at, nowMs)}m for acceptance`,
        branchName: branchNameOf(o),
        orderId: o.id,
      });
    } else if (isPrepDelayedOrder(o, nowMs)) {
      alerts.push({
        id: `prep-${o.id}`,
        severity: "high",
        title: `${orderNumber(o.id)} preparation delayed`,
        branchName: branchNameOf(o),
        orderId: o.id,
      });
    } else if (o.issue) {
      alerts.push({
        id: `iss-${o.id}`,
        severity: "high",
        title: `${orderNumber(o.id)}: ${o.issue}`,
        branchName: branchNameOf(o),
        orderId: o.id,
      });
    } else if (o.checkout?.paymentStatus === "FAILED" || o.checkout?.paymentStatus === "REJECTED") {
      alerts.push({
        id: `pay-${o.id}`,
        severity: "normal",
        title: `${orderNumber(o.id)} payment ${o.checkout.paymentStatus.toLowerCase()}`,
        branchName: branchNameOf(o),
        orderId: o.id,
      });
    }
  }

  return {
    branches,
    selectedBranchId: validBranch,
    counts,
    avgPrepMinutes,
    avgOrderValue: aov,
    branchComparison,
    alerts: alerts.slice(0, 8),
  };
}

export type BusinessOrderFilterState = {
  q: string;
  branchId: string;
  status: string;
  paymentStatus: string;
  cancelCategory: string;
  periodDays: number;
  sort: BusinessOrderSort;
};

export function filterBusinessOrders(
  orders: Order[],
  vendors: Vendor[],
  filters: BusinessOrderFilterState,
  nowMs: number,
  section: BusinessOrdersSection,
): Order[] {
  const branches = collectOwnerBranches(vendors);
  const validBranch = filters.branchId !== "all" && branches.some((b) => b.id === filters.branchId) ? filters.branchId : "all";
  const branchOf = (o: Order) => resolveOrderBranchId(o, vendors, branches);
  const query = filters.q.trim().toLowerCase();
  const cutoff = filters.periodDays > 0 ? nowMs - filters.periodDays * 86400000 : 0;

  const filtered = orders.filter((o) => {
    if (section === "active" && (o.status === "delivered" || o.status === "cancelled")) return false;
    if (section === "completed" && o.status !== "delivered") return false;
    if (section === "cancelled" && o.status !== "cancelled") return false;
    if (new Date(o.created_at).getTime() < cutoff) return false;
    if (validBranch !== "all" && branchOf(o) !== validBranch) return false;
    if (filters.status !== "all" && o.status !== filters.status) return false;
    if (filters.paymentStatus !== "all") {
      const ps = (o.checkout?.paymentStatus ?? "PENDING").toUpperCase();
      if (ps !== filters.paymentStatus.toUpperCase()) return false;
    }
    if (section === "cancelled" && filters.cancelCategory !== "all") {
      if (deriveCancellationCategory(o) !== filters.cancelCategory) return false;
    }
    if (query) {
      const hay = [orderNumber(o.id), o.id, o.checkout?.name ?? "", o.checkout?.phone ?? "", o.zone].join(" ").toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  switch (filters.sort) {
    case "oldest":
      return filtered.toSorted((a, b) => a.created_at.localeCompare(b.created_at));
    case "highest":
      return filtered.toSorted((a, b) => orderGrandTotal(b) - orderGrandTotal(a));
    case "lowest":
      return filtered.toSorted((a, b) => orderGrandTotal(a) - orderGrandTotal(b));
    default:
      return filtered.toSorted((a, b) => b.created_at.localeCompare(a.created_at));
  }
}
