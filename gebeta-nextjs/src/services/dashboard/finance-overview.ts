import type { Order } from "../types";
import type { Vendor } from "@/lib/catalog";
import type {
  CommissionBaseConfig,
  Dispute,
  Payment,
  PayoutRun,
  Refund,
  Settlement,
} from "./types";
import {
  computeOrderCommission,
  computeReconciliationSummary,
  disputeStatusLabel,
  fromSantim,
  isDisputeOpen,
  normalizePaymentChannel,
  normalizePaymentStatus,
  normalizeRefundStatus,
  paymentChannelLabel,
  paymentStatusLabel,
  refundStatusLabel,
  sumSantim,
  toSantim,
  type FinanceFilters,
  type OrderCommissionCalc,
} from "./finance-rules";

export type FinanceAttentionItem = {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  tab: "payments" | "payouts" | "refunds" | "commission";
};

export type BusinessCommissionRow = {
  id: string;
  business: string;
  zone: string;
  orders: number;
  eligibleGross: number;
  commission: number;
  refunds: number;
  netEarnings: number;
  paidOut: number;
  outstanding: number;
  settlementStatus: string;
};

export type FinanceFeedItem = {
  id: string;
  kind: "payment" | "payout" | "refund" | "dispute";
  title: string;
  subtitle: string;
  amount: number;
  status: string;
  date: string;
};

export type FinanceOverviewResult = {
  kpis: {
    gov: number;
    successfulPayments: number;
    platformCommission: number;
    businessEarnings: number;
    payoutsCompleted: number;
    pendingPayouts: number;
    totalRefunds: number;
    outstandingDisputes: number;
    outstandingDisputeCount: number;
  };
  previousKpis: {
    gov: number;
    successfulPayments: number;
    platformCommission: number;
    totalRefunds: number;
  };
  paymentStats: {
    total: number;
    volume: number;
    successful: number;
    pending: number;
    pendingVerification: number;
    failed: number;
    cancelled: number;
    expired: number;
    reversed: number;
    successRate: number;
  };
  commissionRows: BusinessCommissionRow[];
  orderCommissions: OrderCommissionCalc[];
  categoryBreakdown: Array<{ name: string; commission: number; earnings: number }>;
  trendSeries: Array<{ label: string; gov: number; commission: number; earnings: number; refunds: number }>;
  attention: FinanceAttentionItem[];
  feed: FinanceFeedItem[];
  reconciliation: ReturnType<typeof computeReconciliationSummary>;
};

export function inFinanceDateRange(isoDate: string, days: number, nowMs: number): boolean {
  if (days <= 0) return true;
  const ts = new Date(isoDate).getTime();
  return Number.isFinite(ts) && ts >= nowMs - days * 86400000;
}

export function currentMonthlyPeriod(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function computeFinanceOverview(input: {
  orders: Order[];
  payments: Payment[];
  refunds: Refund[];
  settlements: Settlement[];
  payoutRuns: PayoutRun[];
  disputes: Dispute[];
  vendors: Vendor[];
  globalRate: number;
  baseConfig: CommissionBaseConfig;
  filters: FinanceFilters;
  nowMs: number;
}): FinanceOverviewResult {
  const { filters, nowMs, globalRate, baseConfig } = input;
  const matchBiz = (shopId?: string) => filters.businessId === "all" || shopId === filters.businessId;
  const matchMethod = (method?: string) =>
    filters.method === "all" || normalizePaymentChannel(method ?? "") === filters.method;

  const orders = input.orders.filter(
    (o) =>
      inFinanceDateRange(o.created_at, filters.days, nowMs) &&
      matchBiz(o.shop_id) &&
      matchMethod(o.payment_method),
  );
  const prevEndMs = nowMs - filters.days * 86400000;
  const prevOrders = filters.days > 0
    ? input.orders.filter((o) => {
        const ts = new Date(o.created_at).getTime();
        return Number.isFinite(ts) && ts >= prevEndMs - filters.days * 86400000 && ts < prevEndMs && matchBiz(o.shop_id) && matchMethod(o.payment_method) && o.status === "delivered";
      })
    : [];
  const prevPayments = filters.days > 0
    ? input.payments.filter((p) => {
        const ts = new Date(p.date).getTime();
        return Number.isFinite(ts) && ts >= prevEndMs - filters.days * 86400000 && ts < prevEndMs && matchBiz(p.shopId) && matchMethod(p.method) && normalizePaymentStatus(p.status) === "successful";
      })
    : [];
  const prevRefunds = filters.days > 0
    ? input.refunds.filter((r) => {
        const ts = new Date(r.date).getTime();
        return Number.isFinite(ts) && ts >= prevEndMs - filters.days * 86400000 && ts < prevEndMs && matchBiz(r.shopId);
      })
    : [];
  const delivered = orders.filter((o) => o.status === "delivered");
  const payments = input.payments.filter(
    (p) =>
      inFinanceDateRange(p.date, filters.days, nowMs) &&
      matchBiz(p.shopId) &&
      matchMethod(p.method),
  );
  const refunds = input.refunds.filter(
    (r) => inFinanceDateRange(r.date, filters.days, nowMs) && matchBiz(r.shopId),
  );
  const settlements = input.settlements.filter((s) => matchBiz(s.shopId));
  const payoutRuns = input.payoutRuns.filter((run) => !run.shopId || matchBiz(run.shopId));
  const disputes = input.disputes.filter((d) => {
    const order = input.orders.find((o) => o.id === d.orderId);
    return matchBiz(d.shopId ?? order?.shop_id);
  });

  const govSantim = delivered.reduce(
    (sum, o) => sum + Math.max(0, toSantim(o.subtotal) + toSantim(o.delivery_fee) - toSantim(o.discount ?? 0)),
    0,
  );
  const orderCommissions = delivered.map((o) => computeOrderCommission(o, globalRate, baseConfig));
  const commSantim = sumSantim(orderCommissions.map((c) => c.commissionAmount));
  const successfulRefundSantim = refunds
    .filter((r) => {
      const st = normalizeRefundStatus(r.status);
      return st === "approved" || st === "processing" || st === "successful";
    })
    .reduce((sum, r) => sum + toSantim(r.amount), 0);
  const earningsSantim = Math.max(0, sumSantim(orderCommissions.map((c) => c.businessEarnings)) - successfulRefundSantim);

  let successful = 0;
  let pending = 0;
  let pendingVerification = 0;
  let failed = 0;
  let cancelled = 0;
  let expired = 0;
  let reversed = 0;
  let successfulPaySantim = 0;
  let totalPaySantim = 0;
  for (const p of payments) {
    totalPaySantim += toSantim(p.amount);
    const st = normalizePaymentStatus(p.status);
    if (st === "successful") {
      successful += 1;
      successfulPaySantim += toSantim(p.amount);
    } else if (st === "pending_verification") pendingVerification += 1;
    else if (st === "failed") failed += 1;
    else if (st === "cancelled") cancelled += 1;
    else if (st === "expired") expired += 1;
    else if (st === "reversed") reversed += 1;
    else pending += 1;
  }

  const paidFromRuns = payoutRuns.filter((r) => r.status === "paid").reduce((s, r) => s + toSantim(r.amount), 0);
  const pendingFromRuns = payoutRuns
    .filter((r) => r.status === "pending" || r.status === "review" || r.status === "approved" || r.status === "processing" || r.status === "held")
    .reduce((s, r) => s + toSantim(r.amount), 0);
  const pendingSettlementsSantim = settlements
    .filter((s) => s.status !== "paid")
    .reduce((sum, s) => sum + toSantim(s.amount), 0);
  const openDisputes = disputes.filter((d) => isDisputeOpen(d.status));
  const openDisputeSantim = sumSantim(openDisputes.map((d) => d.amount));

  const commissionRows: BusinessCommissionRow[] = input.vendors
    .filter((v) => matchBiz(v.id))
    .map((vendor) => {
      const calcs = orderCommissions.filter((c) => c.shopId === vendor.id);
      const bizRefundsSantim = refunds
        .filter((r) => r.shopId === vendor.id && ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status)))
        .reduce((s, r) => s + toSantim(r.amount), 0);
      const eligibleSantim = sumSantim(calcs.map((c) => c.eligibleAmount));
      const cSantim = sumSantim(calcs.map((c) => c.commissionAmount));
      const netSantim = Math.max(0, sumSantim(calcs.map((c) => c.businessEarnings)) - bizRefundsSantim);
      const bizSettle = settlements.filter((s) => s.shopId === vendor.id);
      const paidSantim = bizSettle.filter((s) => s.status === "paid").reduce((s, x) => s + toSantim(x.amount), 0);
      const outstandingSantim = Math.max(0, netSantim - paidSantim);
      return {
        id: vendor.id,
        business: vendor.name,
        zone: vendor.location,
        orders: calcs.length,
        eligibleGross: fromSantim(eligibleSantim),
        commission: fromSantim(cSantim),
        refunds: fromSantim(bizRefundsSantim),
        netEarnings: fromSantim(netSantim),
        paidOut: fromSantim(paidSantim),
        outstanding: fromSantim(outstandingSantim),
        settlementStatus: bizSettle[0]?.status ?? (outstandingSantim > 0 ? "pending" : "paid"),
      };
    })
    .toSorted((a, b) => b.commission - a.commission);

  const catMap = new Map<string, { commission: number; earnings: number }>();
  for (const row of commissionRows) {
    const vendor = input.vendors.find((v) => v.id === row.id);
    const cat = vendor?.category ?? "Marketplace";
    const cur = catMap.get(cat) ?? { commission: 0, earnings: 0 };
    catMap.set(cat, {
      commission: cur.commission + toSantim(row.commission),
      earnings: cur.earnings + toSantim(row.netEarnings),
    });
  }
  const categoryBreakdown = [...catMap.entries()]
    .map(([name, val]) => ({ name, commission: fromSantim(val.commission), earnings: fromSantim(val.earnings) }))
    .toSorted((a, b) => b.commission - a.commission)
    .slice(0, 6);

  const buckets = 8;
  const span = Math.max(1, filters.days);
  const trendSeries = Array.from({ length: buckets }, (_, index) => {
    const end = nowMs - (buckets - 1 - index) * (span / buckets) * 86400000;
    const start = end - (span / buckets) * 86400000;
    const bucketOrders = delivered.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t > start && t <= end;
    });
    const bucketCalcs = bucketOrders.map((o) => computeOrderCommission(o, globalRate, baseConfig));
    const bucketRefunds = refunds.filter((r) => {
      const t = new Date(r.date).getTime();
      return t > start && t <= end;
    });
    return {
      label: new Date(end).toLocaleDateString("en", { month: "short", day: "numeric" }),
      gov: fromSantim(bucketOrders.reduce((s, o) => s + toSantim(o.subtotal) + toSantim(o.delivery_fee), 0)),
      commission: fromSantim(sumSantim(bucketCalcs.map((c) => c.commissionAmount))),
      earnings: fromSantim(sumSantim(bucketCalcs.map((c) => c.businessEarnings))),
      refunds: fromSantim(sumSantim(bucketRefunds.map((r) => r.amount))),
    };
  });

  const reconciliation = computeReconciliationSummary(payments, input.orders);
  const attention: FinanceAttentionItem[] = [];
  const pendingRefundCount = refunds.filter((r) => normalizeRefundStatus(r.status) === "pending").length;
  const failedPayoutCount = payoutRuns.filter((r) => r.status === "failed").length;
  const pendingPayoutCount = payoutRuns.filter((r) => ["pending", "review", "approved", "held"].includes(r.status)).length;
  if (failedPayoutCount > 0) attention.push({ id: "failed-payouts", severity: "high", title: `${failedPayoutCount} failed payout(s)`, detail: "Retry or verify destination details.", tab: "payouts" });
  if (pendingVerification > 0) attention.push({ id: "receipts", severity: "high", title: `${pendingVerification} payment receipt(s) awaiting review`, detail: "Verify transfer evidence or run fallback check.", tab: "payments" });
  if (reconciliation.discrepancy > 0) attention.push({ id: "reconcile", severity: "high", title: `${reconciliation.discrepancy} unreconciled discrepancy(ies)`, detail: "Order total differs from recorded payment.", tab: "payments" });
  if (reconciliation.duplicate > 0) attention.push({ id: "dup-pay", severity: "high", title: `${reconciliation.duplicate} duplicate payment(s) flagged`, detail: "Check shared order or provider reference.", tab: "payments" });
  if (pendingRefundCount > 0) attention.push({ id: "refund-queue", severity: "medium", title: `${pendingRefundCount} refund request(s) pending`, detail: "Review eligibility and approve or reject.", tab: "refunds" });
  if (openDisputes.length > 0) attention.push({ id: "open-disputes", severity: "medium", title: `${openDisputes.length} open dispute(s)`, detail: "Investigate claims without auto-deducting businesses.", tab: "refunds" });
  if (pendingPayoutCount > 0) attention.push({ id: "pending-payouts", severity: "low", title: `${pendingPayoutCount} payout run(s) pending action`, detail: "Monthly manual settlement queue.", tab: "payouts" });
  if (failed > 0) attention.push({ id: "failed-payments", severity: "low", title: `${failed} failed payment(s)`, detail: "Investigate Chapa or transfer errors.", tab: "payments" });

  const feed: FinanceFeedItem[] = [
    ...payments.slice(0, 6).map((p): FinanceFeedItem => ({
      id: `pay-${p.id}`,
      kind: "payment",
      title: `Payment · ${paymentChannelLabel(p.method)}`,
      subtitle: p.orderId,
      amount: p.amount,
      status: paymentStatusLabel(p.status),
      date: p.date,
    })),
    ...payoutRuns.slice(0, 4).map((r): FinanceFeedItem => ({
      id: `payout-${r.id}`,
      kind: "payout",
      title: `Payout run · ${r.period}`,
      subtitle: `${r.businessCount} business(es)`,
      amount: r.amount,
      status: r.status,
      date: r.createdAt,
    })),
    ...refunds.slice(0, 4).map((r): FinanceFeedItem => ({
      id: `ref-${r.id}`,
      kind: "refund",
      title: `Refund · ${r.refundType === "partial" ? "Partial" : "Full/Request"}`,
      subtitle: r.orderId,
      amount: r.amount,
      status: refundStatusLabel(r.status),
      date: r.date,
    })),
    ...disputes.slice(0, 4).map((d): FinanceFeedItem => ({
      id: `dsp-${d.id}`,
      kind: "dispute",
      title: `Dispute · ${d.type}`,
      subtitle: d.orderId,
      amount: d.amount,
      status: disputeStatusLabel(d.status),
      date: d.date,
    })),
  ]
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);

  return {
    kpis: {
      gov: fromSantim(govSantim),
      successfulPayments: fromSantim(successfulPaySantim),
      platformCommission: fromSantim(commSantim),
      businessEarnings: fromSantim(earningsSantim),
      payoutsCompleted: fromSantim(paidFromRuns),
      pendingPayouts: fromSantim(Math.max(pendingFromRuns, pendingSettlementsSantim)),
      totalRefunds: fromSantim(sumSantim(refunds.map((r) => r.amount))),
      outstandingDisputes: fromSantim(openDisputeSantim),
      outstandingDisputeCount: openDisputes.length,
    },
    previousKpis: {
      gov: fromSantim(prevOrders.reduce((s, o) => s + Math.max(0, toSantim(o.subtotal) + toSantim(o.delivery_fee) - toSantim(o.discount ?? 0)), 0)),
      successfulPayments: fromSantim(sumSantim(prevPayments.map((p) => p.amount))),
      platformCommission: fromSantim(sumSantim(prevOrders.map((o) => computeOrderCommission(o, globalRate, baseConfig).commissionAmount))),
      totalRefunds: fromSantim(sumSantim(prevRefunds.map((r) => r.amount))),
    },
    paymentStats: {
      total: payments.length,
      volume: fromSantim(totalPaySantim),
      successful,
      pending,
      pendingVerification,
      failed,
      cancelled,
      expired,
      reversed,
      successRate: payments.length ? Math.round((successful / payments.length) * 100) : 0,
    },
    commissionRows,
    orderCommissions,
    categoryBreakdown,
    trendSeries,
    attention,
    feed,
    reconciliation,
  };
}
