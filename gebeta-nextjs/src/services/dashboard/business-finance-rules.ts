import type { Vendor } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import type { Order } from "../types";
import {
  collectOwnerBranches,
  computeBusinessDateBounds,
  computeDeltaPct,
  resolveOrderBranchId,
  type BusinessChartGranularity,
  type BusinessDatePreset,
} from "./business-dashboard-metrics";
import {
  DEFAULT_COMMISSION_BASE,
  computeOrderCommission,
  fromSantim,
  normalizePaymentChannel,
  normalizePaymentStatus,
  normalizeRefundStatus,
  sumSantim,
  toSantim,
} from "./finance-rules";
import type {
  CommissionBaseConfig,
  Dispute,
  Payment,
  PayoutRun,
  Refund,
  Settlement,
} from "./types";

export type OwnerFinanceSection =
  | "overview"
  | "orders"
  | "payments"
  | "commission"
  | "payouts"
  | "refunds"
  | "reports";

export function maskAccountNumber(raw?: string): string {
  if (!raw || raw.trim().length < 4) return "••••";
  const clean = raw.trim();
  return `••••${clean.slice(-4)}`;
}

export function resolveOwnerFinanceSection(section?: string): OwnerFinanceSection {
  if (section === "payments" || section === "receipts") return "payments";
  if (section === "earnings" || section === "commissions" || section === "commission") return "commission";
  if (section === "settlements" || section === "payouts") return "payouts";
  if (section === "refunds" || section === "disputes") return "refunds";
  if (section === "reports") return "reports";
  if (section === "orders") return "orders";
  return "overview";
}

export type OwnerFinanceInput = {
  vendors: Vendor[];
  orders: Order[];
  payments: Payment[];
  refunds: Refund[];
  settlements: Settlement[];
  payoutRuns: PayoutRun[];
  disputes: Dispute[];
  commissionRate: number;
  commissionBase?: CommissionBaseConfig;
  datePreset: BusinessDatePreset;
  customFrom?: string;
  customTo?: string;
  granularity?: BusinessChartGranularity;
  branchId: string;
  nowMs: number;
};

function orderGross(o: Order): number {
  return fromSantim(Math.max(0, toSantim(o.subtotal) - toSantim(o.discount ?? 0)));
}

function isApprovedRefundStatus(raw: string): boolean {
  const st = normalizeRefundStatus(raw);
  return st === "approved" || st === "processing" || st === "successful";
}

export function computeOwnerFinanceMetrics(input: OwnerFinanceInput) {
  const {
    vendors,
    orders,
    payments,
    refunds,
    settlements,
    payoutRuns,
    disputes,
    commissionRate,
    commissionBase = DEFAULT_COMMISSION_BASE,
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
  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const inRange = (iso: string, s: number, e: number) => {
    const t = new Date(iso).getTime();
    return Number.isFinite(t) && t >= s && t <= e;
  };

  const scopedOrders = validBranch === "all" ? orders : orders.filter((o) => branchOf(o) === validBranch);
  const curOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const prevOrders = scopedOrders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));
  const curDelivered = curOrders.filter((o) => o.status === "delivered");
  const prevDelivered = prevOrders.filter((o) => o.status === "delivered");

  const scopedOrderIds = new Set(scopedOrders.map((o) => o.id));
  const branchMatchesOrder = (orderId: string) => validBranch === "all" || scopedOrderIds.has(orderId);

  const curPayments = payments.filter((p) => inRange(p.date, bounds.currentStart, bounds.currentEnd) && branchMatchesOrder(p.orderId));
  const prevPayments = payments.filter((p) => inRange(p.date, bounds.previousStart, bounds.previousEnd) && branchMatchesOrder(p.orderId));
  const curRefunds = refunds.filter((r) => inRange(r.date, bounds.currentStart, bounds.currentEnd) && branchMatchesOrder(r.orderId));
  const prevRefunds = refunds.filter((r) => inRange(r.date, bounds.previousStart, bounds.previousEnd) && branchMatchesOrder(r.orderId));

  const paidOrderIds = new Set(
    payments.filter((p) => normalizePaymentStatus(p.status) === "successful").map((p) => p.orderId),
  );
  const isPaidOrder = (o: Order) => paidOrderIds.has(o.id) || normalizePaymentStatus(o.checkout?.paymentStatus ?? "") === "successful";

  // Strict accounting separation: Gross sales != collected payments != payouts.
  const totalGrossSales = fromSantim(sumSantim(curDelivered.map(orderGross)));
  const prevGrossSales = fromSantim(sumSantim(prevDelivered.map(orderGross)));
  const paidOrdersCount = curOrders.filter(isPaidOrder).length;
  const prevPaidCount = prevOrders.filter(isPaidOrder).length;
  const unpaidOrdersCount = curOrders.filter((o) => o.status !== "cancelled" && !isPaidOrder(o)).length;

  const totalRefunds = fromSantim(sumSantim(curRefunds.filter((r) => isApprovedRefundStatus(r.status)).map((r) => r.amount)));
  const prevRefundsTotal = fromSantim(sumSantim(prevRefunds.filter((r) => isApprovedRefundStatus(r.status)).map((r) => r.amount)));
  const netSales = fromSantim(Math.max(0, toSantim(totalGrossSales) - toSantim(totalRefunds)));
  const prevNetSales = fromSantim(Math.max(0, toSantim(prevGrossSales) - toSantim(prevRefundsTotal)));

  const commCalcs = curDelivered.map((o) => ({ order: o, calc: computeOrderCommission(o, commissionRate, commissionBase) }));
  const prevCommCalcs = prevDelivered.map((o) => computeOrderCommission(o, commissionRate, commissionBase));
  const platformCommission = fromSantim(sumSantim(commCalcs.map((c) => c.calc.commissionAmount)));
  const prevCommission = fromSantim(sumSantim(prevCommCalcs.map((c) => c.commissionAmount)));
  const businessEarnings = fromSantim(sumSantim(commCalcs.map((c) => c.calc.businessEarnings)));
  const prevEarnings = fromSantim(sumSantim(prevCommCalcs.map((c) => c.businessEarnings)));
  // Non-double deduction: Net Payable = Business Earnings - Approved Refunds
  const netPayable = fromSantim(Math.max(0, toSantim(businessEarnings) - toSantim(totalRefunds)));
  const prevNetPayable = fromSantim(Math.max(0, toSantim(prevEarnings) - toSantim(prevRefundsTotal)));

  const scopedRuns = payoutRuns.filter((r) => validBranch === "all" || !r.branchId || r.branchId === validBranch);
  const paidOut = fromSantim(
    sumSantim([
      ...scopedRuns.filter((r) => r.status === "paid").map((r) => r.amount),
      ...settlements.filter((s) => s.status === "paid" && scopedRuns.length === 0).map((s) => s.amount),
    ]),
  );
  const pendingPayout = fromSantim(
    sumSantim([
      ...scopedRuns.filter((r) => ["draft", "pending", "review", "approved", "processing", "held"].includes(r.status)).map((r) => r.amount),
      ...settlements.filter((s) => s.status !== "paid").map((s) => s.amount),
    ]),
  );

  // Payment overview (only confirmed successful payments count as collected!)
  const successfulPayments = curPayments.filter((p) => normalizePaymentStatus(p.status) === "successful");
  const pendingPaymentsList = curPayments.filter((p) => ["pending", "pending_verification"].includes(normalizePaymentStatus(p.status)));
  const failedPaymentsList = curPayments.filter((p) => normalizePaymentStatus(p.status) === "failed");
  const collectedPayments = fromSantim(sumSantim(successfulPayments.map((p) => p.amount)));
  const prevCollected = fromSantim(sumSantim(prevPayments.filter((p) => normalizePaymentStatus(p.status) === "successful").map((p) => p.amount)));
  const successRate = curPayments.length ? Math.round((successfulPayments.length / curPayments.length) * 100) : 0;

  const byMethod = {
    chapa: fromSantim(sumSantim(successfulPayments.filter((p) => normalizePaymentChannel(p.method) === "chapa").map((p) => p.amount))),
    direct_transfer: fromSantim(sumSantim(successfulPayments.filter((p) => normalizePaymentChannel(p.method) === "direct_transfer").map((p) => p.amount))),
    other: fromSantim(sumSantim(successfulPayments.filter((p) => normalizePaymentChannel(p.method) === "other").map((p) => p.amount))),
  };

  // Trend series across granularity
  const buckets = granularity === "daily" ? 6 : granularity === "weekly" ? 7 : granularity === "monthly" ? 10 : 12;
  const curSpan = Math.max(1, (bounds.currentEnd - bounds.currentStart) / buckets);
  const prevSpan = Math.max(1, (bounds.previousEnd - bounds.previousStart) / buckets);
  const trendSeries = Array.from({ length: buckets }, (_, i) => {
    const cs = bounds.currentStart + i * curSpan;
    const ce = i === buckets - 1 ? bounds.currentEnd : cs + curSpan;
    const ps = bounds.previousStart + i * prevSpan;
    const pe = i === buckets - 1 ? bounds.previousEnd : ps + prevSpan;
    const bCur = curOrders.filter((o) => inRange(o.created_at, cs, ce));
    const bPrev = prevOrders.filter((o) => inRange(o.created_at, ps, pe));
    const dt = new Date(ce);
    const label =
      granularity === "daily"
        ? dt.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })
        : granularity === "yearly"
          ? dt.toLocaleDateString("en", { month: "short" })
          : dt.toLocaleDateString("en", { month: "short", day: "numeric" });
    return {
      label,
      revenue: fromSantim(sumSantim(bCur.filter((o) => o.status === "delivered").map(orderGross))),
      previousRevenue: fromSantim(sumSantim(bPrev.filter((o) => o.status === "delivered").map(orderGross))),
      paidOrders: bCur.filter(isPaidOrder).length,
      unpaidOrders: bCur.filter((o) => o.status !== "cancelled" && !isPaidOrder(o)).length,
      orders: bCur.length,
    };
  });

  // Branch financial comparison across all authorized branches
  const allCurOrders = orders.filter((o) => inRange(o.created_at, bounds.currentStart, bounds.currentEnd));
  const allPrevOrders = orders.filter((o) => inRange(o.created_at, bounds.previousStart, bounds.previousEnd));
  const branchComparison = branches.map((b) => {
    const bo = allCurOrders.filter((o) => branchOf(o) === b.id);
    const bp = allPrevOrders.filter((o) => branchOf(o) === b.id);
    const bDel = bo.filter((o) => o.status === "delivered");
    const bRev = fromSantim(sumSantim(bDel.map(orderGross)));
    const bPrevRev = fromSantim(sumSantim(bp.filter((o) => o.status === "delivered").map(orderGross)));
    const bCommCalcs = bDel.map((o) => computeOrderCommission(o, commissionRate, commissionBase));
    const bComm = fromSantim(sumSantim(bCommCalcs.map((c) => c.commissionAmount)));
    const bEarn = fromSantim(sumSantim(bCommCalcs.map((c) => c.businessEarnings)));
    const bIds = new Set(orders.filter((o) => branchOf(o) === b.id).map((o) => o.id));
    const bRef = fromSantim(
      sumSantim(
        refunds
          .filter((r) => inRange(r.date, bounds.currentStart, bounds.currentEnd) && bIds.has(r.orderId) && isApprovedRefundStatus(r.status))
          .map((r) => r.amount),
      ),
    );
    const deltaPct = computeDeltaPct(bRev, bPrevRev);
    return {
      branchId: b.id,
      branchName: b.name,
      orders: bo.length,
      revenue: bRev,
      commission: bComm,
      refunds: bRef,
      netPayable: fromSantim(Math.max(0, toSantim(bEarn) - toSantim(bRef))),
      deltaPct,
      isDeclining: deltaPct !== null && deltaPct < 0,
    };
  });

  // Commission rows per delivered order
  const commissionRows = commCalcs.map(({ order, calc }) => ({
    orderId: order.id,
    orderCode: orderNumber(order.id),
    branchName: branchNameById.get(branchOf(order)) ?? "Main Branch",
    eligibleBase: calc.eligibleAmount,
    rate: calc.commissionRate,
    commission: calc.commissionAmount,
    businessEarnings: calc.businessEarnings,
    usedSnapshot: calc.usedSnapshotRate,
    date: order.created_at,
  }));

  // Order financial detail rows
  const orderFinancialRows = curOrders.toSorted((a, b) => b.created_at.localeCompare(a.created_at)).map((order) => {
    const pay = payments.find((p) => p.orderId === order.id);
    const refTotal = fromSantim(sumSantim(refunds.filter((r) => r.orderId === order.id && isApprovedRefundStatus(r.status)).map((r) => r.amount)));
    const calc = computeOrderCommission(order, commissionRate, commissionBase);
    return {
      order,
      orderCode: orderNumber(order.id),
      branchName: branchNameById.get(branchOf(order)) ?? "Main Branch",
      customer: order.demo ? "Demo Customer" : (order.checkout?.name ?? "Guest"),
      gross: orderGross(order),
      paymentMethod: pay?.method ?? order.payment_method,
      paymentStatus: pay?.status ?? order.checkout?.paymentStatus ?? "PENDING",
      txRef: pay?.providerRef ?? pay?.id ?? order.paymentReference ?? "—",
      refundAmount: refTotal,
      commission: order.status === "delivered" ? calc.commissionAmount : 0,
      netAmount: order.status === "delivered" ? fromSantim(Math.max(0, toSantim(calc.businessEarnings) - toSantim(refTotal))) : 0,
    };
  });

  // Financial activity feed
  const activity = [
    ...curPayments.slice(0, 4).map((p) => ({
      id: `p-${p.id}`,
      title: `Payment ${normalizePaymentStatus(p.status)} · ${p.amount.toLocaleString("en-US")} ETB`,
      detail: `${p.method} · ${orderNumber(p.orderId)}`,
      timestamp: p.date,
    })),
    ...curRefunds.slice(0, 3).map((r) => ({
      id: `r-${r.id}`,
      title: `Refund ${normalizeRefundStatus(r.status)} · ${r.amount.toLocaleString("en-US")} ETB`,
      detail: `${orderNumber(r.orderId)} · ${r.reason}`,
      timestamp: r.updatedAt ?? r.date,
    })),
    ...scopedRuns.slice(0, 2).map((run) => ({
      id: `pr-${run.id}`,
      title: `Payout ${run.status} (${run.period})`,
      detail: `${run.amount.toLocaleString("en-US")} ETB`,
      timestamp: run.paidAt ?? run.createdAt,
    })),
  ]
    .toSorted((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  return {
    bounds,
    selectedBranchId: validBranch,
    branches,
    commissionRate,
    commissionBase,
    kpis: {
      totalGrossSales: { value: totalGrossSales, deltaPct: computeDeltaPct(totalGrossSales, prevGrossSales) },
      totalOrders: { value: curOrders.length, deltaPct: computeDeltaPct(curOrders.length, prevOrders.length) },
      paidOrders: { value: paidOrdersCount, deltaPct: computeDeltaPct(paidOrdersCount, prevPaidCount) },
      unpaidOrders: { value: unpaidOrdersCount, deltaPct: null },
      netSales: { value: netSales, deltaPct: computeDeltaPct(netSales, prevNetSales) },
      platformCommission: { value: platformCommission, deltaPct: computeDeltaPct(platformCommission, prevCommission) },
      totalRefunds: { value: totalRefunds, deltaPct: computeDeltaPct(totalRefunds, prevRefundsTotal) },
      netPayable: { value: netPayable, deltaPct: computeDeltaPct(netPayable, prevNetPayable) },
      paidOut: { value: paidOut, deltaPct: null },
      pendingPayout: { value: pendingPayout, deltaPct: null },
    },
    ordersSummary: {
      total: curOrders.length,
      completed: curDelivered.length,
      paid: paidOrdersCount,
      pending: curOrders.filter((o) => ["placed", "accepted", "ready"].includes(o.status)).length,
      cancelled: curOrders.filter((o) => o.status === "cancelled").length,
      refunded: new Set(curRefunds.filter((r) => isApprovedRefundStatus(r.status)).map((r) => r.orderId)).size,
      aov: curDelivered.length ? fromSantim(Math.round(toSantim(totalGrossSales) / curDelivered.length)) : 0,
    },
    paymentOverview: {
      attempts: curPayments.length,
      successful: successfulPayments.length,
      pending: pendingPaymentsList.length,
      failed: failedPaymentsList.length,
      collected: collectedPayments,
      collectedDeltaPct: computeDeltaPct(collectedPayments, prevCollected),
      successRate,
      byMethod,
    },
    payments: curPayments.toSorted((a, b) => b.date.localeCompare(a.date)).map((p) => {
      const ord = orderById.get(p.orderId);
      return {
        payment: p,
        orderCode: orderNumber(p.orderId),
        branchName: ord ? (branchNameById.get(branchOf(ord)) ?? "Main Branch") : "—",
        customer: ord ? (ord.demo ? "Demo Customer" : (ord.checkout?.name ?? "Guest")) : "—",
        normalizedStatus: normalizePaymentStatus(p.status),
        channel: normalizePaymentChannel(p.method),
      };
    }),
    refunds: curRefunds.toSorted((a, b) => b.date.localeCompare(a.date)).map((r) => {
      const ord = orderById.get(r.orderId);
      return {
        ...r,
        orderCode: orderNumber(r.orderId),
        branchName: ord ? (branchNameById.get(branchOf(ord)) ?? "Main Branch") : "—",
        customer: ord ? (ord.demo ? "Demo Customer" : (ord.checkout?.name ?? "Guest")) : "—",
        refundType: r.refundType ?? (ord && r.amount < orderGross(ord) ? "partial" : "full"),
      };
    }),
    refundSummary: {
      total: curRefunds.length,
      pending: curRefunds.filter((r) => ["pending", "under_review"].includes(normalizeRefundStatus(r.status))).length,
      approved: curRefunds.filter((r) => ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status))).length,
      rejected: curRefunds.filter((r) => normalizeRefundStatus(r.status) === "rejected").length,
      partialOrders: new Set(curRefunds.filter((r) => isApprovedRefundStatus(r.status) && ((r.refundType === "partial") || (orderById.get(r.orderId) !== undefined && r.amount < orderGross(orderById.get(r.orderId)!)))).map((r) => r.orderId)).size,
      fullOrders: new Set(curRefunds.filter((r) => isApprovedRefundStatus(r.status) && (r.refundType === "full" || (orderById.get(r.orderId) !== undefined && r.amount >= orderGross(orderById.get(r.orderId)!)))).map((r) => r.orderId)).size,
      totalRefunded: totalRefunds,
    },
    payoutSummary: {
      totalHistorical: fromSantim(sumSantim([...scopedRuns.filter((r) => r.status === "paid").map((r) => r.amount), ...settlements.filter((s) => s.status === "paid").map((s) => s.amount)])),
      failedOrHeld: fromSantim(sumSantim(scopedRuns.filter((r) => r.status === "failed" || r.status === "held").map((r) => r.amount))),
      lastCompleted: scopedRuns.filter((r) => r.status === "paid").toSorted((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt))[0] ?? null,
      nextExpectedDate: (() => {
        const d = new Date(nowMs);
        const c = new Date(d.getFullYear(), d.getMonth(), 28);
        if (c.getTime() <= nowMs) c.setMonth(c.getMonth() + 1);
        return c.toISOString();
      })(),
    },
    disputes: disputes.filter((d) => inRange(d.date, bounds.currentStart, bounds.currentEnd) && branchMatchesOrder(d.orderId)),
    payoutRuns: scopedRuns,
    settlements,
    trendSeries,
    branchComparison,
    commissionRows,
    orderFinancialRows,
    activity,
  };
}
