import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, AppData, Role } from "../types";
import type { Command } from "./actions";
import type {
  CommissionBaseConfig,
  DisputeStatus,
  PayoutRun,
  PayoutRunStatus,
  Refund,
} from "./types";
import {
  DEFAULT_SETTLEMENT_POLICY,
  canTransitionPayout,
  computeNetPayoutBreakdown,
  computeOrderCommission,
  computeRefundCap,
  currentMonthlyPeriod,
  deriveReconciliationStatus,
  fromSantim,
  getEffectiveCommissionBase,
  getEffectiveSettlementPolicy,
  getSettledOrderIds,
  normalizeRefundStatus,
  sumSantim,
  toSantim,
} from "./finance-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : fallback;
const bool = (v: unknown, fallback = false) => (typeof v === "boolean" ? v : fallback);

function isDisputeStatus(v: string): v is DisputeStatus {
  return (
    v === "open" ||
    v === "under_review" ||
    v === "investigating" ||
    v === "evidence_required" ||
    v === "awaiting_provider" ||
    v === "resolved" ||
    v === "rejected" ||
    v === "closed"
  );
}

function isPayoutStatus(v: string): v is PayoutRunStatus {
  return (
    v === "draft" ||
    v === "pending" ||
    v === "review" ||
    v === "approved" ||
    v === "processing" ||
    v === "paid" ||
    v === "failed" ||
    v === "held" ||
    v === "cancelled"
  );
}

function pushFinanceLog(d: AppData, account: Account, title: string, resource: string, before?: string, after?: string) {
  d.activityLogs.unshift({
    id: createId("log"),
    accountId: account.id,
    title: `${account.name}: ${title}`,
    resource,
    ...(before ? { before } : {}),
    ...(after ? { after } : {}),
    date: new Date().toISOString(),
    demo: true,
  });
}

export function handleFinanceCommand(account: Account, role: Role, c: Command): { message: string } {
  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();
  let message = "Finance record updated locally (demo)";

  if (mode === "reconcile_auto") {
    if (role !== "super_admin" && role !== "manager") {
      throw new Error("Only Finance admins can run payment reconciliation.");
    }
    updateAppData((d) => {
      const orders = [...d.orders, ...d.superAdmin.orders];
      const payments = [...d.payments.filter((item) => !item.demo), ...d.superAdmin.payments];
      let matched = 0;
      let flagged = 0;
      for (const p of payments) {
        const { reconciliationStatus: _drop, ...clean } = p;
        const nextStatus = deriveReconciliationStatus(clean, orders, payments);
        p.reconciliationStatus = nextStatus;
        p.reconciledAt = now;
        p.reconciledBy = `${account.name} (auto demo)`;
        if (nextStatus === "matched") matched += 1;
        else if (nextStatus === "discrepancy") flagged += 1;
      }
      pushFinanceLog(d, account, "ran demo payment reconciliation", "payments", undefined, `matched=${matched}, discrepancy=${flagged}`);
      message = `Reconciled ${payments.length} payment(s): ${matched} matched, ${flagged} discrepancy(ies) (demo)`;
    });
    return { message };
  }

  if (mode === "reconcile_manual" || mode === "verify_payment" || mode === "payment_note" || mode === "mark_payment_status" || mode === "flag_suspicious") {
    if (role !== "super_admin" && role !== "manager") {
      throw new Error("Only Finance admins can update payment records.");
    }
    updateAppData((d) => {
      const p = [...d.payments, ...d.superAdmin.payments].find((item) => item.id === c.id);
      if (!p) throw new Error("Payment transaction not found.");
      const order = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === p.orderId);
      if (mode === "payment_note") {
        const note = str(c.message ?? payload["note"]);
        if (note.length < 2) throw new Error("Write a short internal note.");
        p.notes = [{ id: createId("fnote"), author: account.name, text: note, createdAt: now }, ...(p.notes ?? [])];
        pushFinanceLog(d, account, `added note to payment ${p.id}`, p.id);
        message = "Payment note saved locally (demo)";
      } else if (mode === "reconcile_manual") {
        const ref = str(payload["providerRef"] ?? c.name);
        if (ref.length < 3) throw new Error("Enter a provider or bank reference to reconcile manually.");
        const prev = p.reconciliationStatus ?? "unmatched";
        p.providerRef = ref;
        p.reconciliationStatus = "matched";
        p.reconciledAt = now;
        p.reconciledBy = account.name;
        if (str(payload["providerNote"])) p.providerNote = str(payload["providerNote"]);
        pushFinanceLog(d, account, `manually reconciled payment ${p.id}`, p.id, prev, `matched (${ref})`);
        message = "Payment manually reconciled locally (demo — no provider queried)";
      } else if (mode === "flag_suspicious") {
        const reason = str(payload["reason"] ?? c.message);
        if (reason.length < 3) throw new Error("Provide a reason to flag this payment as suspicious.");
        p.suspicious = !p.suspicious;
        p.suspiciousReason = p.suspicious ? reason : "";
        pushFinanceLog(d, account, `${p.suspicious ? "flagged suspicious" : "cleared flag on"} payment ${p.id}`, p.id, undefined, reason);
        message = p.suspicious ? "Payment flagged for investigation (demo)" : "Suspicious flag cleared (demo)";
      } else if (mode === "verify_payment") {
        const ref = str(payload["providerRef"], p.providerRef ?? "");
        const evidence = str(payload["evidence"]);
        if (ref.length < 3 && evidence.length < 3) {
          throw new Error("Manual verification requires a provider reference or receiving-account evidence.");
        }
        const prev = p.status;
        if (ref) p.providerRef = ref;
        if (evidence) p.verificationEvidence = evidence;
        p.status = "PAID";
        p.reconciliationStatus = "matched";
        p.reconciledAt = now;
        p.reconciledBy = account.name;
        if (order?.checkout) order.checkout.paymentStatus = "PAID";
        pushFinanceLog(d, account, `verified demo payment ${p.id}`, p.id, prev, `PAID (${ref || evidence})`);
        message = "Payment verified locally with evidence · no live provider confirmation";
      } else {
        const nextRaw = str(payload["status"]).toUpperCase();
        const allowed = ["PENDING", "PENDING_VERIFICATION", "PAID", "FAILED", "CANCELLED", "EXPIRED", "REVERSED"];
        if (!allowed.includes(nextRaw)) throw new Error("Select a valid payment status.");
        const prev = p.status;
        p.status = nextRaw;
        if (str(payload["reason"])) {
          p.notes = [
            { id: createId("fnote"), author: account.name, text: `Status ${prev} → ${nextRaw}: ${str(payload["reason"])}`, createdAt: now },
            ...(p.notes ?? []),
          ];
        }
        if (order?.checkout && (nextRaw === "PENDING" || nextRaw === "PENDING_VERIFICATION" || nextRaw === "PAID" || nextRaw === "FAILED" || nextRaw === "CANCELLED")) {
          order.checkout.paymentStatus = nextRaw;
        }
        pushFinanceLog(d, account, `updated payment ${p.id} status`, p.id, prev, nextRaw);
        message = `Payment status set to ${nextRaw} locally (demo)`;
      }
    });
    return { message };
  }

  if (mode === "refund_create" || mode === "refund_status" || mode === "refund_note") {
    if (role !== "super_admin" && role !== "manager") {
      throw new Error("Only authorized Finance admins can manage refunds.");
    }
    updateAppData((d) => {
      const allRefunds = [...d.refunds, ...d.superAdmin.refunds];
      if (mode === "refund_create") {
        const orderId = str(payload["orderId"] ?? c.id);
        const order = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === orderId);
        if (!order) throw new Error("Select a valid order for the refund.");
        const payment = [...d.payments, ...d.superAdmin.payments].find((p) => p.orderId === order.id);
        const eligibleTotal = payment ? payment.amount : order.subtotal + order.delivery_fee - (order.discount ?? 0);
        const cap = computeRefundCap(eligibleTotal, order.id, allRefunds);
        const refundType = payload["refundType"] === "partial" ? "partial" : "full";
        const amount = refundType === "full" ? cap.remainingRefundable : fromSantim(toSantim(num(c.amount ?? payload["amount"])));
        const reason = str(payload["reason"] ?? c.message);
        if (reason.length < 3) throw new Error("Provide a refund reason.");
        if (cap.remainingRefundable <= 0) {
          throw new Error("This payment has already been fully refunded or has an active full refund.");
        }
        if (amount <= 0 || toSantim(amount) > toSantim(cap.remainingRefundable)) {
          throw new Error(`Refund amount must be between 0.01 and ${cap.remainingRefundable.toFixed(2)} ETB.`);
        }
        const newRefund: Refund = {
          id: createId("refund"),
          orderId: order.id,
          shopId: order.shop_id,
          ...(payment ? { paymentId: payment.id } : {}),
          amount,
          reason,
          status: "requested",
          refundType,
          requestedBy: account.name,
          date: now,
          demo: Boolean(order.demo),
        };
        if (order.demo) d.superAdmin.refunds.unshift(newRefund);
        else d.refunds.unshift(newRefund);
        pushFinanceLog(d, account, `created ${refundType} refund request`, newRefund.id, "none", `${amount} ETB · ${reason}`);
        message = `${refundType === "partial" ? "Partial" : "Full"} refund request recorded (order status unchanged · demo)`;
        return;
      }

      const r = allRefunds.find((item) => item.id === c.id);
      if (!r) throw new Error("Refund record not found.");
      if (mode === "refund_note") {
        const note = str(c.message ?? payload["note"]);
        if (note.length < 2) throw new Error("Write a short note.");
        r.notes = [{ id: createId("fnote"), author: account.name, text: note, createdAt: now }, ...(r.notes ?? [])];
        r.updatedAt = now;
        pushFinanceLog(d, account, `added note to refund ${r.id}`, r.id);
        message = "Refund note saved (demo)";
        return;
      }

      const nextStatus = str(payload["status"]).toLowerCase();
      const reviewNote = str(payload["reviewNote"] ?? c.message);
      const allowed = ["requested", "under_review", "approved", "processing", "successful", "failed", "rejected"];
      if (!allowed.includes(nextStatus)) throw new Error("Invalid refund status.");
      const cur = normalizeRefundStatus(r.status);
      if (cur === "successful" && nextStatus !== "successful") {
        throw new Error("Completed refunds are immutable.");
      }
      if (nextStatus === "rejected" && reviewNote.length < 3) {
        throw new Error("Explain why this refund request is rejected.");
      }
      if (nextStatus === "approved" || nextStatus === "successful") {
        const payment = [...d.payments, ...d.superAdmin.payments].find((p) => p.orderId === r.orderId);
        const order = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === r.orderId);
        const eligibleTotal = payment
          ? payment.amount
          : order
            ? Math.max(0, order.subtotal + order.delivery_fee - (order.discount ?? 0))
            : r.amount;
        const cap = computeRefundCap(eligibleTotal, r.orderId, allRefunds, r.id);
        if (toSantim(r.amount) > toSantim(cap.remainingRefundable)) {
          throw new Error(`Cannot approve: exceeds remaining refundable balance (${cap.remainingRefundable.toFixed(2)} ETB).`);
        }
      }
      const prev = r.status;
      r.status = nextStatus;
      r.reviewedBy = account.name;
      if (reviewNote) r.reviewNote = reviewNote;
      if (str(payload["providerRef"])) r.providerRef = str(payload["providerRef"]);
      r.updatedAt = now;
      pushFinanceLog(d, account, `refund ${r.id} ${prev} → ${nextStatus}`, r.id, prev, `${nextStatus}${reviewNote ? ` · ${reviewNote}` : ""}`);
      message = `Refund marked ${nextStatus} locally (order unchanged · no provider refund sent)`;
    });
    return { message };
  }

  if (mode === "commission_config") {
    if (role !== "super_admin") {
      throw new Error("Only Super Admin can change the global commission rate or base.");
    }
    const newRate = num(payload["rate"], -1);
    const effectiveDate = str(payload["effectiveDate"], now.slice(0, 10));
    const reason = str(payload["reason"]);
    if (newRate < 0 || newRate > 50) throw new Error("Commission rate must be between 0% and 50%.");
    if (reason.length < 3) throw new Error("Record a reason for changing the global commission configuration.");
    const refundPolicyRaw = str(payload["refundCommissionPolicy"], "proportional");
    const refundCommissionPolicy: "proportional" | "retained" | "recalculated" =
      refundPolicyRaw === "retained" || refundPolicyRaw === "recalculated" ? refundPolicyRaw : "proportional";
    const newBase: CommissionBaseConfig = {
      includeItemSubtotal: bool(payload["includeItemSubtotal"], true),
      includeDeliveryFee: bool(payload["includeDeliveryFee"], false),
      deductDiscounts: bool(payload["deductDiscounts"], false),
      includeTax: bool(payload["includeTax"], false),
      taxRatePct: Math.max(0, Math.min(30, num(payload["taxRatePct"], 0))),
      includeOtherCharges: bool(payload["includeOtherCharges"], false),
      refundCommissionPolicy,
    };
    updateAppData((d) => {
      const prevRate = d.platformSettings.commission;
      const prevBase = getEffectiveCommissionBase(d.platformSettings);
      const entry = {
        id: createId("comm-cfg"),
        previousRate: prevRate,
        newRate,
        previousBase: prevBase,
        newBase,
        effectiveDate,
        actor: account.name,
        reason,
        createdAt: now,
      };
      d.platformSettings = {
        ...d.platformSettings,
        commission: newRate,
        commissionBase: newBase,
        commissionHistory: [entry, ...(d.platformSettings.commissionHistory ?? [])],
      };
      pushFinanceLog(
        d,
        account,
        "updated global commission configuration",
        "commission",
        `${prevRate}%`,
        `${newRate}% effective ${effectiveDate} (historical orders unchanged)`,
      );
      message = `Global commission set to ${newRate}% effective ${effectiveDate}. Historical snapshots preserved (demo).`;
    });
    return { message };
  }

  if (mode === "settlement_policy") {
    if (role !== "super_admin") throw new Error("Only Super Admin can update settlement policy.");
    const minThreshold = num(payload["minimumThreshold"], 500);
    const day = Math.round(num(payload["settlementDayOfMonth"], 28));
    if (minThreshold < 0) throw new Error("Minimum payout threshold cannot be negative.");
    if (day < 1 || day > 28) throw new Error("Monthly settlement day must be between 1 and 28.");
    const bank = bool(payload["allowBank"], true);
    const mobile = bool(payload["allowMobile"], true);
    if (!bank && !mobile) throw new Error("Enable at least one payout destination (bank or mobile money).");
    const allowedDestinations: Array<"bank" | "mobile_money"> = [
      ...(bank ? (["bank"] as const) : []),
      ...(mobile ? (["mobile_money"] as const) : []),
    ];
    updateAppData((d) => {
      d.platformSettings = {
        ...d.platformSettings,
        settlementPolicy: {
          ...DEFAULT_SETTLEMENT_POLICY,
          ...getEffectiveSettlementPolicy(d.platformSettings),
          frequency: "monthly",
          processingMode: "manual",
          minimumThreshold: minThreshold,
          settlementDayOfMonth: day,
          allowedDestinations,
          updatedAt: now,
          updatedBy: account.name,
        },
      };
      pushFinanceLog(d, account, "updated monthly settlement policy", "payouts", undefined, `min=${minThreshold} ETB, day=${day}`);
      message = "Monthly manual settlement policy saved (demo)";
    });
    return { message };
  }

  // Fallback to legacy finance settlement/refund toggle
  updateAppData((d) => {
    const s = [...d.settlements, ...d.superAdmin.settlements].find((item) => item.id === c.id);
    const r = [...d.refunds, ...d.superAdmin.refunds].find((item) => item.id === c.id);
    if (s) {
      if (s.status !== "pending") throw new Error("Already settled.");
      s.status = "paid";
    } else if (r) r.status = c.value === "reject" ? "rejected" : "approved";
    else throw new Error("Financial record not found.");
  });
  return { message };
}

export function handlePayoutSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const payload = c.payload ?? {};
  const now = new Date().toISOString();

  if (c.action === "create") {
    const shopId = str(payload["shopId"] ?? c.shopId);
    const period = str(payload["period"], currentMonthlyPeriod());
    const destType: "bank" | "mobile_money" = payload["destinationType"] === "mobile_money" ? "mobile_money" : "bank";
    const destAccount = str(payload["destinationAccount"]);
    const otherAdjustments = Math.max(0, num(payload["otherAdjustments"], 0));
    const approvedCredits = Math.max(0, num(payload["approvedCredits"], 0));

    if (shopId && shopId !== "batch") {
      const duplicate = s.payoutRuns.some(
        (run) => run.shopId === shopId && run.period === period && run.status !== "failed" && run.status !== "cancelled",
      );
      if (duplicate) {
        throw new Error(`A payout run for this business already exists for period ${period}.`);
      }
      if (destAccount.length < 4) {
        throw new Error("Enter the registered bank or mobile money destination account.");
      }
      const settledIds = getSettledOrderIds(s.payoutRuns);
      const allOrders = [...d.orders, ...s.orders];
      const delivered = allOrders.filter(
        (o) => o.shop_id === shopId && o.status === "delivered" && !settledIds.has(o.id),
      );
      const base = getEffectiveCommissionBase(d.platformSettings);
      const calcs = delivered.map((o) => computeOrderCommission(o, d.platformSettings.commission, base));
      const eligibleGross = fromSantim(sumSantim(calcs.map((item) => item.eligibleAmount)));
      const commissionDeducted = fromSantim(sumSantim(calcs.map((item) => item.commissionAmount)));
      const businessEarnings = fromSantim(sumSantim(calcs.map((item) => item.businessEarnings)));
      const refundDeductions = fromSantim(
        [...d.refunds.filter((r) => !r.demo), ...s.refunds]
          .filter((r) => r.shopId === shopId && ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status)))
          .reduce((acc, r) => acc + toSantim(r.amount), 0),
      );
      const breakdown = computeNetPayoutBreakdown({
        eligibleGross,
        commissionDeducted,
        eligibleEarnings: businessEarnings,
        refundDeductions,
        otherAdjustments,
        approvedCredits,
      });
      const amount = breakdown.netPayable;
      if (amount <= 0) {
        throw new Error("No unsettled eligible earnings remain (net payable is 0 ETB).");
      }
      const id = createId("payout-run");
      const run: PayoutRun = {
        id,
        period,
        shopId,
        ...(str(payload["branchId"]) ? { branchId: str(payload["branchId"]) } : {}),
        businessCount: 1,
        amount,
        status: "review",
        createdAt: now,
        orderIds: delivered.map((o) => o.id),
        eligibleGross: breakdown.eligibleGross,
        eligibleEarnings: breakdown.eligibleEarnings,
        commissionDeducted: breakdown.commissionDeducted,
        refundDeductions: breakdown.refundDeductions,
        otherAdjustments: breakdown.otherAdjustments,
        approvedCredits: breakdown.approvedCredits,
        destinationType: destType,
        destinationAccount: destAccount,
        demo: true,
      };
      s.payoutRuns.unshift(run);
      pushFinanceLog(d, account, `created manual payout ${id}`, id, undefined, `${amount} ETB · ${destType} · ${period}`);
      return `Manual monthly payout ${id} created for review (demo — nothing transferred)`;
    }

    const pending = s.settlements.filter((settlement) => settlement.status === "pending");
    if (!pending.length) throw new Error("There are no pending settlements for a demo payout run.");
    const amount = fromSantim(sumSantim(pending.map((settlement) => settlement.amount)));
    const id = createId("payout-run");
    s.payoutRuns.unshift({
      id,
      period,
      businessCount: pending.length,
      amount,
      status: "review",
      createdAt: now,
      destinationType: destType,
      demo: true,
    });
    pending.forEach((settlement) => {
      settlement.status = "review";
    });
    pushFinanceLog(d, account, `created batch payout run ${id}`, id, undefined, `${amount} ETB · ${pending.length} businesses`);
    return `Demo monthly payout batch ${id} created · no transfer sent`;
  }

  const run = s.payoutRuns.find((item) => item.id === c.id);
  if (!run) throw new Error("Payout run not found.");

  if (c.value === "note") {
    const note = str(c.message ?? payload["note"]);
    if (note.length < 2) throw new Error("Enter a short internal note.");
    run.notes = [{ id: createId("fnote"), author: account.name, text: note, createdAt: now }, ...(run.notes ?? [])];
    return "Payout note saved (demo)";
  }

  const rawNext = str(c.value);
  if (!isPayoutStatus(rawNext)) throw new Error("Invalid payout status action.");
  if (!canTransitionPayout(run.status, rawNext)) {
    throw new Error(`Cannot move payout from ${run.status} to ${rawNext}.`);
  }
  const reason = str(payload["reason"] ?? c.message);
  const providerRef = str(payload["providerRef"]);
  if (rawNext === "held" && reason.length < 3) {
    throw new Error("Enter a reason before holding a payout.");
  }
  if (rawNext === "paid" && providerRef.length < 3) {
    throw new Error("Enter a bank or provider reference before marking a payout successful.");
  }
  const prev = run.status;
  run.status = rawNext;
  if (rawNext === "approved") run.approvedBy = account.name;
  if (rawNext === "held") run.holdReason = reason;
  if (rawNext === "paid") {
    run.providerRef = providerRef;
    run.paidAt = now;
    if (run.shopId) {
      s.settlements.filter((st) => st.shopId === run.shopId && st.status !== "paid").forEach((st) => {
        st.status = "paid";
        st.bankRef = providerRef;
      });
    }
  }
  if (reason) {
    run.notes = [{ id: createId("fnote"), author: account.name, text: `${prev} → ${rawNext}: ${reason}`, createdAt: now }, ...(run.notes ?? [])];
  }
  pushFinanceLog(d, account, `payout ${run.id} ${prev} → ${rawNext}`, run.id, prev, `${rawNext}${providerRef ? ` (${providerRef})` : ""}`);
  return rawNext === "paid"
    ? "Demo payout marked paid locally with reference · no real money sent"
    : `Demo payout moved to ${rawNext}`;
}

export function handleDisputeSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const payload = c.payload ?? {};
  const now = new Date().toISOString();

  if (c.action === "create") {
    const orderId = str(payload["orderId"]);
    const reason = str(payload["reason"] ?? c.message);
    const amount = fromSantim(toSantim(num(c.amount ?? payload["amount"])));
    if (!orderId || reason.length < 3 || amount <= 0) {
      throw new Error("Select an order, enter a dispute reason, and provide a positive claimed amount.");
    }
    const order = [...d.orders, ...d.demoOrders, ...s.orders].find((o) => o.id === orderId);
    if (!order) throw new Error("Order not found.");
    const payment = [...d.payments, ...s.payments].find((p) => p.orderId === order.id);
    const id = createId("dispute");
    s.disputes.unshift({
      id,
      orderId: order.id,
      customerId: order.customer_id,
      shopId: order.shop_id,
      ...(payment ? { paymentId: payment.id } : {}),
      amount,
      type: str(payload["type"], "Customer payment complaint"),
      status: "open",
      priority: str(payload["priority"], "normal"),
      evidence: str(payload["evidence"], "Submitted locally · demo evidence"),
      reason,
      financialImpact: "No automatic business deduction",
      date: now,
      demo: true,
    });
    pushFinanceLog(d, account, `opened dispute ${id}`, id, undefined, `${amount} ETB · ${reason}`);
    return `Dispute ${id} created (no automatic deduction · demo)`;
  }

  const dispute = s.disputes.find((item) => item.id === c.id);
  if (!dispute) throw new Error("Dispute not found.");

  if (c.value === "note") {
    const note = str(c.message ?? payload["note"]);
    if (note.length < 2) throw new Error("Enter an investigation note.");
    dispute.notes = [{ id: createId("fnote"), author: account.name, text: note, createdAt: now }, ...(dispute.notes ?? [])];
    dispute.updatedAt = now;
    pushFinanceLog(d, account, `added investigation note on ${dispute.id}`, dispute.id);
    return "Investigation note saved (demo)";
  }

  if (c.value === "assign") {
    dispute.assignedTo = str(c.name ?? payload["assignedTo"], account.name);
    dispute.updatedAt = now;
    pushFinanceLog(d, account, `assigned dispute ${dispute.id}`, dispute.id, undefined, dispute.assignedTo);
    return `Dispute assigned to ${dispute.assignedTo} (demo)`;
  }

  if (c.value === "escalate") {
    dispute.priority = "high";
    dispute.status = "under_review";
    dispute.updatedAt = now;
    pushFinanceLog(d, account, `escalated dispute ${dispute.id}`, dispute.id, undefined, "high / under_review");
    return "Dispute escalated to high priority (demo)";
  }

  const raw = str(c.value);
  const mapped = raw === "resolve" ? "resolved" : raw === "investigate" ? "investigating" : raw;
  if (!isDisputeStatus(mapped)) throw new Error("Select a valid dispute status.");
  const resolution = str(payload["resolution"] ?? c.message);
  if ((mapped === "resolved" || mapped === "rejected") && resolution.length < 3) {
    throw new Error("Record a resolution or rejection explanation.");
  }
  const prev = dispute.status;
  dispute.status = mapped;
  dispute.updatedAt = now;
  if (resolution) dispute.resolution = resolution;
  if (str(payload["financialImpact"])) dispute.financialImpact = str(payload["financialImpact"]);
  pushFinanceLog(d, account, `dispute ${dispute.id} ${prev} → ${mapped}`, dispute.id, prev, `${mapped}${resolution ? ` · ${resolution}` : ""}`);
  return `Dispute marked ${mapped} locally · no automatic refund or business deduction`;
}
