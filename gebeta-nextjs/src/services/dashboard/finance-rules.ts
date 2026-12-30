import type { Order } from "../types";
import type { Vendor } from "@/lib/catalog";
import type {
  CommissionBaseConfig,
  Dispute,
  DisputeStatus,
  Payment,
  PayoutRun,
  PayoutRunStatus,
  PlatformSettings,
  ReconciliationStatus,
  Refund,
  Settlement,
  SettlementPolicy,
} from "./types";

export const DEFAULT_COMMISSION_BASE: CommissionBaseConfig = {
  includeItemSubtotal: true,
  includeDeliveryFee: false,
  deductDiscounts: false,
  includeTax: false,
  taxRatePct: 0,
  includeOtherCharges: false,
  refundCommissionPolicy: "proportional",
};

export const DEFAULT_SETTLEMENT_POLICY: SettlementPolicy = {
  frequency: "monthly",
  processingMode: "manual",
  minimumThreshold: 500,
  allowedDestinations: ["bank", "mobile_money"],
  settlementDayOfMonth: 28,
};

export type NormalizedPaymentStatus =
  | "pending"
  | "pending_verification"
  | "successful"
  | "failed"
  | "cancelled"
  | "expired"
  | "reversed";

export type NormalizedRefundStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "processing"
  | "successful"
  | "failed"
  | "rejected";

export type FinanceFilters = {
  q: string;
  status: string;
  businessId: string;
  method: string;
  days: number;
};

export function defaultFinanceFilters(days = 30): FinanceFilters {
  return { q: "", status: "all", businessId: "all", method: "all", days };
}

/** Integer minor-unit (santim) arithmetic to prevent floating-point drift. */
export function toSantim(etb: number): number {
  if (!Number.isFinite(etb)) return 0;
  return Math.round(etb * 100);
}

export function fromSantim(santim: number): number {
  if (!Number.isFinite(santim)) return 0;
  return Math.round(santim) / 100;
}

export function mulRateSantim(amountSantim: number, ratePct: number): number {
  return Math.round((amountSantim * Math.round(ratePct * 100)) / 10000);
}

export function sumSantim(values: number[]): number {
  return values.reduce((acc, v) => acc + toSantim(v), 0);
}

export function normalizePaymentStatus(raw: string): NormalizedPaymentStatus {
  const s = raw.trim().toLowerCase();
  if (s === "paid" || s === "successful" || s === "succeeded" || s === "completed") return "successful";
  if (s === "pending_verification" || s === "receipt_review") return "pending_verification";
  if (s === "failed" || s === "rejected") return "failed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "expired") return "expired";
  if (s === "reversed" || s === "refunded") return "reversed";
  return "pending";
}

export function paymentStatusLabel(raw: string): string {
  const n = normalizePaymentStatus(raw);
  if (n === "pending_verification") return "Pending Verification";
  if (n === "successful") return "Successful";
  if (n === "failed") return raw.trim().toUpperCase() === "REJECTED" ? "Rejected" : "Failed";
  if (n === "cancelled") return "Cancelled";
  if (n === "expired") return "Expired";
  if (n === "reversed") return "Reversed";
  return "Pending";
}

export function normalizeRefundStatus(raw: string): NormalizedRefundStatus {
  const s = raw.trim().toLowerCase();
  if (s === "under_review") return "under_review";
  if (s === "approved") return "approved";
  if (s === "processing") return "processing";
  if (s === "successful" || s === "completed" || s === "refunded" || s === "paid") return "successful";
  if (s === "failed") return "failed";
  if (s === "rejected") return "rejected";
  return "pending";
}

export function refundStatusLabel(raw: string): string {
  const n = normalizeRefundStatus(raw);
  if (n === "pending") return "Pending Review";
  if (n === "under_review") return "Under Review";
  if (n === "approved") return "Approved";
  if (n === "processing") return "Processing";
  if (n === "successful") return "Successful";
  if (n === "failed") return "Failed";
  return "Rejected";
}

export function disputeStatusLabel(status: DisputeStatus): string {
  if (status === "open") return "Open";
  if (status === "under_review") return "Under Review";
  if (status === "investigating") return "Investigating";
  if (status === "evidence_required") return "Evidence Required";
  if (status === "awaiting_provider") return "Awaiting Provider";
  if (status === "resolved") return "Resolved";
  if (status === "rejected") return "Rejected";
  return "Closed";
}

export function isDisputeOpen(status: DisputeStatus): boolean {
  return status !== "resolved" && status !== "rejected" && status !== "closed";
}

export function normalizePaymentChannel(method: string): "chapa" | "direct_transfer" | "other" {
  const s = method.trim().toLowerCase();
  if (s.includes("chapa")) return "chapa";
  if (s.includes("transfer") || s.includes("bank") || s.includes("cbe") || s.includes("telebirr") || s.includes("direct")) {
    return "direct_transfer";
  }
  return "other";
}

export function paymentChannelLabel(method: string): string {
  const ch = normalizePaymentChannel(method);
  if (ch === "chapa") return "Chapa";
  if (ch === "direct_transfer") return "Direct Money Transfer";
  return method || "Direct Money Transfer";
}

export function getEffectiveCommissionBase(settings?: PlatformSettings | null): CommissionBaseConfig {
  return settings?.commissionBase ?? DEFAULT_COMMISSION_BASE;
}

export function getEffectiveSettlementPolicy(settings?: PlatformSettings | null): SettlementPolicy {
  return settings?.settlementPolicy ?? DEFAULT_SETTLEMENT_POLICY;
}

export function orderEligibleAmountSantim(order: Order, base: CommissionBaseConfig): number {
  let amount = 0;
  if (base.includeItemSubtotal) amount += toSantim(order.subtotal);
  if (base.includeDeliveryFee) amount += toSantim(order.delivery_fee);
  if (base.deductDiscounts) amount -= toSantim(order.discount ?? 0);
  if (base.includeTax && base.taxRatePct > 0) {
    amount += mulRateSantim(Math.max(0, amount), base.taxRatePct);
  }
  return Math.max(0, amount);
}

export type OrderCommissionCalc = {
  orderId: string;
  shopId: string;
  eligibleAmount: number;
  commissionRate: number;
  commissionAmount: number;
  businessEarnings: number;
  usedSnapshotRate: boolean;
  date: string;
};

/**
 * Computes order commission using integer santim arithmetic.
 * Always honors `order.commissionRate` when snapshotted so global rate changes
 * NEVER silently recalculate historical records.
 */
export function computeOrderCommission(
  order: Order,
  globalRate: number,
  base: CommissionBaseConfig = DEFAULT_COMMISSION_BASE,
): OrderCommissionCalc {
  const usedSnapshotRate = typeof order.commissionRate === "number" && Number.isFinite(order.commissionRate);
  const commissionRate = usedSnapshotRate ? order.commissionRate! : globalRate;
  const eligibleSantim = orderEligibleAmountSantim(order, base);
  const commissionSantim = mulRateSantim(eligibleSantim, commissionRate);
  const earningsSantim = Math.max(0, eligibleSantim - commissionSantim);
  return {
    orderId: order.id,
    shopId: order.shop_id,
    eligibleAmount: fromSantim(eligibleSantim),
    commissionRate,
    commissionAmount: fromSantim(commissionSantim),
    businessEarnings: fromSantim(earningsSantim),
    usedSnapshotRate,
    date: order.created_at,
  };
}

export function computeRefundCap(
  orderTotalEtb: number,
  orderId: string,
  refunds: Refund[],
  excludeRefundId?: string,
): { eligibleTotal: number; committedRefunds: number; remainingRefundable: number } {
  const totalSantim = toSantim(orderTotalEtb);
  const committedSantim = refunds
    .filter((r) => {
      if (r.orderId !== orderId) return false;
      if (excludeRefundId && r.id === excludeRefundId) return false;
      const st = normalizeRefundStatus(r.status);
      return st !== "rejected" && st !== "failed";
    })
    .reduce((acc, r) => acc + toSantim(r.amount), 0);
  return {
    eligibleTotal: fromSantim(totalSantim),
    committedRefunds: fromSantim(committedSantim),
    remainingRefundable: fromSantim(Math.max(0, totalSantim - committedSantim)),
  };
}

/**
 * Net Payable formula (commission is NOT deducted a second time!):
 * Net Payable = Eligible Business Earnings - Approved Deductions + Approved Credits
 */
export function computeNetPayoutBreakdown(input: {
  eligibleGross?: number;
  commissionDeducted: number;
  eligibleEarnings?: number;
  refundDeductions: number;
  otherAdjustments: number;
  approvedCredits?: number;
}): {
  eligibleGross: number;
  eligibleEarnings: number;
  commissionDeducted: number;
  refundDeductions: number;
  otherAdjustments: number;
  approvedCredits: number;
  netPayable: number;
} {
  const comm = toSantim(Math.max(0, input.commissionDeducted));
  const gross = input.eligibleGross !== undefined
    ? toSantim(Math.max(0, input.eligibleGross))
    : toSantim(Math.max(0, input.eligibleEarnings ?? 0)) + comm;
  const bizEarnings = input.eligibleEarnings !== undefined
    ? toSantim(Math.max(0, input.eligibleEarnings))
    : Math.max(0, gross - comm);
  const refunds = toSantim(Math.max(0, input.refundDeductions));
  const other = toSantim(Math.max(0, input.otherAdjustments));
  const credits = toSantim(Math.max(0, input.approvedCredits ?? 0));
  const net = Math.max(0, bizEarnings - refunds - other + credits);
  return {
    eligibleGross: fromSantim(gross),
    eligibleEarnings: fromSantim(bizEarnings),
    commissionDeducted: fromSantim(comm),
    refundDeductions: fromSantim(refunds),
    otherAdjustments: fromSantim(other),
    approvedCredits: fromSantim(credits),
    netPayable: fromSantim(net),
  };
}

/** Order IDs already included in active or completed payouts (prevents double settlement). */
export function getSettledOrderIds(payoutRuns: PayoutRun[], excludeRunId?: string): Set<string> {
  const settled = new Set<string>();
  for (const run of payoutRuns) {
    if (excludeRunId && run.id === excludeRunId) continue;
    if (run.status === "failed" || run.status === "cancelled") continue;
    for (const id of run.orderIds ?? []) settled.add(id);
  }
  return settled;
}

export function computeRefundCommissionAdjustment(
  originalCommission: number,
  originalEligible: number,
  refundAmount: number,
  policy: "proportional" | "retained" | "recalculated" = "proportional",
): { reversedCommission: number; netCommission: number } {
  const commSantim = toSantim(Math.max(0, originalCommission));
  if (policy === "retained" || originalEligible <= 0) {
    return { reversedCommission: 0, netCommission: fromSantim(commSantim) };
  }
  const ratio = Math.min(1, Math.max(0, toSantim(refundAmount) / Math.max(1, toSantim(originalEligible))));
  const reversed = Math.min(commSantim, Math.round(commSantim * ratio));
  return {
    reversedCommission: fromSantim(reversed),
    netCommission: fromSantim(Math.max(0, commSantim - reversed)),
  };
}

export function canTransitionPayout(from: PayoutRunStatus, to: PayoutRunStatus): boolean {
  if (from === to) return true;
  if (from === "paid" || from === "cancelled") return false;
  if (from === "draft") return to === "pending" || to === "review" || to === "cancelled";
  if (from === "pending") return to === "review" || to === "approved" || to === "held" || to === "cancelled";
  if (from === "review") return to === "approved" || to === "held" || to === "pending" || to === "cancelled";
  if (from === "approved") return to === "processing" || to === "held" || to === "paid" || to === "cancelled";
  if (from === "processing") return to === "paid" || to === "failed" || to === "held";
  if (from === "failed") return to === "review" || to === "processing" || to === "held" || to === "cancelled";
  if (from === "held") return to === "review" || to === "approved" || to === "cancelled";
  return false;
}

export function deriveReconciliationStatus(
  payment: Payment,
  orders: Order[],
  allPayments?: Payment[],
): ReconciliationStatus {
  if (payment.reconciliationStatus) return payment.reconciliationStatus;
  if (allPayments) {
    const dupOrder = allPayments.filter((p) => p.orderId === payment.orderId && normalizePaymentStatus(p.status) === "successful").length > 1;
    const dupRef = Boolean(
      payment.providerRef &&
        allPayments.filter((p) => p.providerRef && p.providerRef === payment.providerRef).length > 1,
    );
    if (dupOrder || dupRef) return "duplicate";
  }
  const order = orders.find((o) => o.id === payment.orderId);
  if (!order) return "unmatched";
  const orderGrand = toSantim(order.subtotal) + toSantim(order.delivery_fee) - toSantim(order.discount ?? 0);
  const paySantim = toSantim(payment.amount);
  if (Math.abs(orderGrand - paySantim) > 100) return "discrepancy";
  const st = normalizePaymentStatus(payment.status);
  if (st === "successful") return "matched";
  if (st === "pending_verification" || st === "pending") return "pending_review";
  return "unmatched";
}

export function computeReconciliationSummary(payments: Payment[], orders: Order[]) {
  let matched = 0;
  let pendingReview = 0;
  let discrepancy = 0;
  let duplicate = 0;
  let unmatched = 0;
  let resolved = 0;
  for (const p of payments) {
    const r = deriveReconciliationStatus(p, orders, payments);
    if (r === "matched") matched += 1;
    else if (r === "pending_review") pendingReview += 1;
    else if (r === "discrepancy") discrepancy += 1;
    else if (r === "duplicate") duplicate += 1;
    else if (r === "resolved") resolved += 1;
    else unmatched += 1;
  }
  return { matched, pendingReview, discrepancy, duplicate, unmatched, resolved, total: payments.length };
}

export {
  computeFinanceOverview,
  currentMonthlyPeriod,
  inFinanceDateRange,
  type BusinessCommissionRow,
  type FinanceAttentionItem,
  type FinanceFeedItem,
  type FinanceOverviewResult,
} from "./finance-overview";
