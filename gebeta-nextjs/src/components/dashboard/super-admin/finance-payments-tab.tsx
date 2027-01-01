"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Landmark,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Wallet,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumberForId } from "@/lib/order-status";
import type { Payment } from "@/services/dashboard/types";
import {
  computeOrderCommission,
  deriveReconciliationStatus,
  getEffectiveCommissionBase,
  inFinanceDateRange,
  normalizePaymentChannel,
  normalizePaymentStatus,
  paymentChannelLabel,
  paymentStatusLabel,
  type FinanceFilters,
  type FinanceOverviewResult,
} from "@/services/dashboard/finance-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { ConfirmDialog, DetailDrawer, InlineNotice, LoadingButton, MetricCard, RelativeTime, SectionPanel, Status } from "./ui";

const contains = (q: string, ...vals: Array<string | number | undefined>) =>
  vals.join(" ").toLowerCase().includes(q.trim().toLowerCase());

export function FinancePaymentsTab({
  data,
  overview,
  filters,
  nowMs,
  receiptsOnly,
}: {
  data: SuperAdminPageProps["data"];
  overview: FinanceOverviewResult;
  filters: FinanceFilters;
  nowMs: number;
  receiptsOnly?: boolean;
}) {
  const mutation = useDashboardMutation();
  const [selected, setSelected] = useState<Payment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Payment | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<Payment | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<Payment | null>(null);
  const [verifyEvidence, setVerifyEvidence] = useState("");
  const [flagTarget, setFlagTarget] = useState<Payment | null>(null);
  const [flagReason, setFlagReason] = useState("");
  const [providerRef, setProviderRef] = useState("");
  const [providerNote, setProviderNote] = useState("");
  const [noteText, setNoteText] = useState("");
  const [nextStatus, setNextStatus] = useState("PAID");

  const payments = useMemo(() => {
    return data.payments
      .filter((p) => {
        if (!inFinanceDateRange(p.date, filters.days, nowMs)) return false;
        if (filters.businessId !== "all" && p.shopId !== filters.businessId) return false;
        if (filters.method !== "all" && normalizePaymentChannel(p.method) !== filters.method) return false;
        const norm = normalizePaymentStatus(p.status);
        if (receiptsOnly && norm !== "pending_verification") return false;
        if (filters.status !== "all" && norm !== filters.status) return false;
        const bizName = data.vendors.find((v) => v.id === p.shopId)?.name ?? "";
        const order = data.orders.find((o) => o.id === p.orderId);
        const cust = data.accounts.find((a) => a.id === order?.customer_id)?.name ?? "";
        return contains(filters.q, p.id, p.orderId, p.providerRef, p.method, bizName, cust);
      })
      .toSorted((a, b) => b.date.localeCompare(a.date));
  }, [data.payments, data.vendors, data.orders, data.accounts, filters, nowMs, receiptsOnly]);

  const chapaPayments = payments.filter((p) => normalizePaymentChannel(p.method) === "chapa");
  const transferPayments = payments.filter((p) => normalizePaymentChannel(p.method) === "direct_transfer");
  const selectedOrder = selected ? data.orders.find((o) => o.id === selected.orderId) : undefined;
  const selectedCustomer = selectedOrder ? data.accounts.find((a) => a.id === selectedOrder.customer_id) : undefined;
  const selectedVendor = selected ? data.vendors.find((v) => v.id === selected.shopId) : undefined;
  const selectedRefunds = selected ? data.refunds.filter((r) => r.orderId === selected.orderId) : [];
  const selectedComm = selectedOrder
    ? computeOrderCommission(
        selectedOrder,
        data.platformSettings?.commission ?? 10,
        getEffectiveCommissionBase(data.platformSettings),
      )
    : undefined;

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Payment volume" value={overview.paymentStats.volume} icon={Wallet} tone="green" format={(v) => formatPrice(Math.round(v))} detail={`${overview.paymentStats.total} recorded txns`} />
        <MetricCard label="Success rate" value={overview.paymentStats.successRate} icon={CheckCircle2} tone="plum" format={(v) => `${Math.round(v)}%`} detail={`${overview.paymentStats.successful} successful`} />
        <MetricCard label="Pending / Review" value={overview.paymentStats.pending + overview.paymentStats.pendingVerification} icon={Clock3} tone="orange" detail={`${overview.paymentStats.pendingVerification} awaiting receipt check`} />
        <MetricCard label="Failed / Reversed" value={overview.paymentStats.failed + overview.paymentStats.cancelled + overview.paymentStats.expired + overview.paymentStats.reversed} icon={XCircle} tone="red" detail={`${overview.paymentStats.failed} failed · ${overview.paymentStats.reversed} reversed`} />
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Supported payment channels"
          description="Existing Gebeta payment methods with demo reconciliation status."
        >
          <div className="gd-sa-grid-2">
            <div className="gd-sa-mini-stat">
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <CreditCard size={14} /> Chapa
              </span>
              <strong>{formatPrice(chapaPayments.reduce((s, p) => s + p.amount, 0))}</strong>
              <small>{chapaPayments.length} txns · Demo mode</small>
            </div>
            <div className="gd-sa-mini-stat">
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Landmark size={14} /> Direct Money Transfer
              </span>
              <strong>{formatPrice(transferPayments.reduce((s, p) => s + p.amount, 0))}</strong>
              <small>{transferPayments.length} txns · Receipt fallback</small>
            </div>
          </div>
        </SectionPanel>

        <SectionPanel
          title="Reconciliation status"
          description="Automatic local comparison with manual fallback review."
          action={
            <LoadingButton
              className="gd-secondary"
              pending={mutation.isPending}
              onClick={() => mutation.mutate({ resource: "finance", action: "update", value: "reconcile_auto" })}
            >
              <RefreshCw size={14} /> Run auto check
            </LoadingButton>
          }
        >
          <div className="gd-sa-grid-4">
            <div className="gd-sa-mini-stat"><span>Matched</span><strong>{overview.reconciliation.matched}</strong></div>
            <div className="gd-sa-mini-stat"><span>Pending</span><strong>{overview.reconciliation.pendingReview}</strong></div>
            <div className="gd-sa-mini-stat"><span>Mismatch</span><strong>{overview.reconciliation.discrepancy}</strong></div>
            <div className="gd-sa-mini-stat"><span>Duplicate / Unmatched</span><strong>{overview.reconciliation.duplicate} / {overview.reconciliation.unmatched}</strong></div>
          </div>
        </SectionPanel>
      </div>

      <DataTable
        rows={payments}
        viewKey={receiptsOnly ? "finance-receipts-v2" : "finance-payments-v2"}
        getId={(p) => p.id}
        onRowClick={(p) => {
          setSelected(p);
          setNextStatus(p.status.toUpperCase());
        }}
        columns={[
          {
            id: "payment",
            label: "Transaction",
            sortValue: (p) => p.id,
            exportValue: (p) => p.id,
            render: (p) => (
              <>
                <strong>{p.id.replace("payment-demo-order-", "PAY-")}</strong>
                <small>{p.providerRef ?? "No provider ref"} · <RelativeTime date={p.date} /></small>
              </>
            ),
          },
          {
            id: "order",
            label: "Order",
            sortValue: (p) => p.orderId,
            render: (p) => (
              <Link to="/dashboard/orders/$id" params={{ id: p.orderId }} onClick={(e) => e.stopPropagation()}>
                {orderNumberForId(p.orderId, data.orders)}
              </Link>
            ),
          },
          {
            id: "customer",
            label: "Customer",
            sortValue: (p) => {
              const o = data.orders.find((item) => item.id === p.orderId);
              return data.accounts.find((a) => a.id === o?.customer_id)?.name ?? "";
            },
            render: (p) => {
              const o = data.orders.find((item) => item.id === p.orderId);
              return data.accounts.find((a) => a.id === o?.customer_id)?.name ?? "Guest / Demo";
            },
          },
          {
            id: "business",
            label: "Business",
            sortValue: (p) => data.vendors.find((v) => v.id === p.shopId)?.name ?? "",
            render: (p) => data.vendors.find((v) => v.id === p.shopId)?.name ?? p.shopId,
          },
          {
            id: "method",
            label: "Method",
            sortValue: (p) => p.method,
            render: (p) => paymentChannelLabel(p.method),
          },
          {
            id: "amount",
            label: "Amount",
            sortValue: (p) => p.amount,
            exportValue: (p) => p.amount,
            render: (p) => <strong>{formatPrice(p.amount)}</strong>,
          },
          {
            id: "reconcile",
            label: "Reconcile",
            sortValue: (p) => deriveReconciliationStatus(p, data.orders, data.payments),
            render: (p) => <Status value={deriveReconciliationStatus(p, data.orders, data.payments)} />,
          },
          {
            id: "status",
            label: "Status",
            sortValue: (p) => paymentStatusLabel(p.status),
            render: (p) => <Status value={paymentStatusLabel(p.status)} />,
          },
        ]}
      />

      {selected && (
        <DetailDrawer
          title={selected.id.replace("payment-demo-order-", "PAY-")}
          eyebrow="PAYMENT DETAILS"
          onClose={() => setSelected(null)}
          footer={
            <>
              {normalizePaymentStatus(selected.status) === "pending_verification" ? (
                <>
                  <button className="gd-sa-danger" onClick={() => setRejectTarget(selected)}>Reject receipt</button>
                  <button
                    className="gd-primary"
                    onClick={() => {
                      mutation.mutate({ resource: "finance", action: "review", id: selected.orderId, value: "approve" });
                      setSelected(null);
                    }}
                  >
                    <Check size={15} /> Approve receipt
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="gd-secondary"
                    onClick={() => {
                      setReconcileTarget(selected);
                      setProviderRef(selected.providerRef ?? "");
                      setProviderNote(selected.providerNote ?? "");
                    }}
                  >
                    <ReceiptText size={14} /> Manual reconcile
                  </button>
                  {normalizePaymentStatus(selected.status) !== "successful" && (
                    <button
                      className="gd-primary"
                      onClick={() => {
                        setVerifyTarget(selected);
                        setProviderRef(selected.providerRef ?? "");
                        setVerifyEvidence(selected.verificationEvidence ?? "");
                      }}
                    >
                      Verify w/ evidence
                    </button>
                  )}
                  <button
                    className="gd-secondary"
                    onClick={() => {
                      setFlagTarget(selected);
                      setFlagReason(selected.suspiciousReason ?? "");
                    }}
                  >
                    {selected.suspicious ? "Clear flag" : "Flag suspicious"}
                  </button>
                </>
              )}
            </>
          }
        >
          <div className="gd-sa-page-stack">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Status value={paymentStatusLabel(selected.status)} />
              <Status value={deriveReconciliationStatus(selected, data.orders, data.payments)} />
              {selected.suspicious && <Status value="suspicious" />}
            </div>
            <InlineNotice tone="warning" title="Demo verification only">
              No live Chapa or bank API is queried. Actions update local demonstration state only.
            </InlineNotice>
            <DetailList
              items={[
                ["Payment ID", selected.id],
                ["Provider ref", selected.providerRef ?? "Not recorded"],
                ["Order", orderNumberForId(selected.orderId, data.orders)],
                ["Customer", selectedCustomer?.name ?? "Unknown"],
                ["Business", selectedVendor?.name ?? selected.shopId],
                ["Channel", paymentChannelLabel(selected.method)],
                ["Amount", formatPrice(selected.amount)],
                ["Currency", "ETB"],
                ["Recorded", dateLabel(selected.date)],
                ["Reconciled by", selected.reconciledBy ?? "Not yet reconciled"],
              ]}
            />
            {selectedOrder && (
              <SectionPanel title="Payment breakdown">
                <DetailList
                  items={[
                    ["Item subtotal", formatPrice(selectedOrder.subtotal)],
                    ["Discounts", `- ${formatPrice(selectedOrder.discount ?? 0)}`],
                    ["Delivery fee", formatPrice(selectedOrder.delivery_fee)],
                    ["Total charged", formatPrice(selected.amount)],
                  ]}
                />
              </SectionPanel>
            )}
            {selectedComm && (
              <SectionPanel title="Commission & earnings snapshot">
                <DetailList
                  items={[
                    ["Eligible base", formatPrice(selectedComm.eligibleAmount)],
                    ["Rate applied", `${selectedComm.commissionRate}%${selectedComm.usedSnapshotRate ? " (snapshotted)" : " (global)"}`],
                    ["Platform commission", formatPrice(selectedComm.commissionAmount)],
                    ["Business earnings", formatPrice(selectedComm.businessEarnings)],
                  ]}
                />
              </SectionPanel>
            )}
            {selectedRefunds.length > 0 && (
              <SectionPanel title={`Related refunds (${selectedRefunds.length})`}>
                <div className="gd-sa-form-stack">
                  {selectedRefunds.map((r) => (
                    <div key={r.id} className="gd-sa-mini-stat">
                      <span>{r.id} · {r.refundType ?? "refund"}</span>
                      <strong>{formatPrice(r.amount)} · {r.status}</strong>
                    </div>
                  ))}
                </div>
              </SectionPanel>
            )}
            <SectionPanel title="Update payment status">
              <div className="gd-sa-form-grid">
                <select aria-label="Next payment status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  <option value="PENDING">Pending</option>
                  <option value="PENDING_VERIFICATION">Pending Verification</option>
                  <option value="PAID">Successful (Paid)</option>
                  <option value="FAILED">Failed</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="REVERSED">Reversed</option>
                </select>
                <button
                  className="gd-secondary"
                  onClick={() => {
                    mutation.mutate({
                      resource: "finance",
                      action: "update",
                      id: selected.id,
                      value: "mark_payment_status",
                      payload: { status: nextStatus },
                    });
                    setSelected(null);
                  }}
                >
                  Apply status
                </button>
              </div>
            </SectionPanel>
            <SectionPanel title="Internal notes">
              <form
                className="gd-sa-form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (noteText.trim().length < 2) return;
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    id: selected.id,
                    value: "payment_note",
                    message: noteText.trim(),
                  });
                  setNoteText("");
                }}
              >
                <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal audit note…" />
                <button className="gd-secondary" type="submit">Save note</button>
              </form>
              {(selected.notes ?? []).map((n) => (
                <div key={n.id} className="gd-sa-mini-stat">
                  <span>{n.author} · {dateLabel(n.createdAt)}</span>
                  <small>{n.text}</small>
                </div>
              ))}
            </SectionPanel>
            <Link className="gd-secondary" to="/dashboard/orders/$id" params={{ id: selected.orderId }}>
              Open full order <ArrowRight size={14} />
            </Link>
          </div>
        </DetailDrawer>
      )}

      {rejectTarget && (
        <ConfirmDialog
          title="Reject this demo receipt?"
          description="Updates local payment status to REJECTED. No customer or provider is contacted."
          confirmLabel="Reject receipt"
          destructive
          onClose={() => setRejectTarget(null)}
          onConfirm={() => {
            mutation.mutate({ resource: "finance", action: "review", id: rejectTarget.orderId, value: "reject" });
            setRejectTarget(null);
            setSelected(null);
          }}
        />
      )}

      {reconcileTarget && (
        <ModalDialog
          title="Manual payment reconciliation"
          description="Fallback reconciliation when automatic provider verification is unavailable."
          onClose={() => setReconcileTarget(null)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setReconcileTarget(null)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    id: reconcileTarget.id,
                    value: "reconcile_manual",
                    payload: { providerRef, providerNote },
                  });
                  setReconcileTarget(null);
                  setSelected(null);
                }}
              >
                <ShieldAlert size={14} /> Confirm reconciliation
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>
              Provider / Bank reference
              <input value={providerRef} onChange={(e) => setProviderRef(e.target.value)} placeholder="e.g. CHAPA-TX-90218 or CBE-FT2401" />
            </label>
            <label>
              Verification note (optional)
              <textarea value={providerNote} onChange={(e) => setProviderNote(e.target.value)} placeholder="Matched against bank statement…" />
            </label>
          </div>
        </ModalDialog>
      )}

      {verifyTarget && (
        <ModalDialog
          title="Verify payment with evidence"
          description="Direct Money Transfer and manual verifications require a provider reference or receiving-account evidence (never screenshot alone)."
          onClose={() => setVerifyTarget(null)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setVerifyTarget(null)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    id: verifyTarget.id,
                    value: "verify_payment",
                    payload: { providerRef, evidence: verifyEvidence },
                  });
                  setVerifyTarget(null);
                  setSelected(null);
                }}
              >
                Confirm verified
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Provider / Bank reference<input value={providerRef} onChange={(e) => setProviderRef(e.target.value)} placeholder="e.g. CBE-FT261209 or CHAPA-TX" /></label>
            <label>Receiving-account evidence note<textarea value={verifyEvidence} onChange={(e) => setVerifyEvidence(e.target.value)} placeholder="Confirmed funds received on account statement…" /></label>
          </div>
        </ModalDialog>
      )}

      {flagTarget && (
        <ModalDialog
          title={flagTarget.suspicious ? "Clear suspicious flag" : "Flag suspicious transaction"}
          description="Logs an audit entry for Finance investigation."
          onClose={() => setFlagTarget(null)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setFlagTarget(null)}>Cancel</button>
              <button
                className="gd-sa-danger"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    id: flagTarget.id,
                    value: "flag_suspicious",
                    payload: { reason: flagReason },
                  });
                  setFlagTarget(null);
                  setSelected(null);
                }}
              >
                {flagTarget.suspicious ? "Clear flag" : "Flag payment"}
              </button>
            </>
          }
        >
          <label className="gd-sa-form-stack">
            Reason (required)
            <textarea value={flagReason} onChange={(e) => setFlagReason(e.target.value)} placeholder="e.g. Duplicate reference or unusual amount…" />
          </label>
        </ModalDialog>
      )}
    </div>
  );
}
