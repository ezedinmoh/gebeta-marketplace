"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber, orderNumberForId } from "@/lib/order-status";
import type { Dispute, DisputeStatus, Refund } from "@/services/dashboard/types";
import {
  computeRefundCap,
  disputeStatusLabel,
  inFinanceDateRange,
  isDisputeOpen,
  normalizeRefundStatus,
  refundStatusLabel,
  type FinanceFilters,
} from "@/services/dashboard/finance-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { DetailDrawer, InlineNotice, MetricCard, RelativeTime, SectionPanel, Status } from "./ui";

const contains = (q: string, ...vals: Array<string | number | undefined>) =>
  vals.join(" ").toLowerCase().includes(q.trim().toLowerCase());

const DISPUTE_STATUSES: DisputeStatus[] = [
  "open",
  "under_review",
  "investigating",
  "evidence_required",
  "awaiting_provider",
  "resolved",
  "rejected",
  "closed",
];

export function FinanceRefundsTab({
  data,
  filters,
  nowMs,
}: {
  data: SuperAdminPageProps["data"];
  filters: FinanceFilters;
  nowMs: number;
}) {
  const mutation = useDashboardMutation();
  const isSuper = Boolean(data.superAdmin);
  const [subTab, setSubTab] = useState<"refunds" | "disputes">("refunds");
  const [selectedRefund, setSelectedRefund] = useState<Refund | null>(null);
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [showNewRefund, setShowNewRefund] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [disputeNote, setDisputeNote] = useState("");
  const [nextDisputeStatus, setNextDisputeStatus] = useState<DisputeStatus>("under_review");
  const [resolutionText, setResolutionText] = useState("");

  // New refund form
  const [refundOrderId, setRefundOrderId] = useState(data.orders[0]?.id ?? "");
  const [refundType, setRefundType] = useState<"full" | "partial">("partial");
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundReason, setRefundReason] = useState("");

  const refunds = useMemo(() => {
    return data.refunds
      .filter((r) => {
        if (!inFinanceDateRange(r.date, filters.days, nowMs)) return false;
        if (filters.businessId !== "all" && r.shopId !== filters.businessId) return false;
        if (filters.status !== "all" && normalizeRefundStatus(r.status) !== filters.status) return false;
        const biz = data.vendors.find((v) => v.id === r.shopId)?.name ?? "";
        return contains(filters.q, r.id, r.orderId, r.reason, r.status, biz);
      })
      .toSorted((a, b) => b.date.localeCompare(a.date));
  }, [data.refunds, data.vendors, filters, nowMs]);

  const disputes = useMemo(() => {
    return (data.superAdmin?.disputes ?? [])
      .filter((d) => {
        const order = data.orders.find((o) => o.id === d.orderId);
        if (filters.businessId !== "all" && (d.shopId ?? order?.shop_id) !== filters.businessId) return false;
        if (filters.status !== "all" && d.status !== filters.status) return false;
        const cust = data.accounts.find((a) => a.id === d.customerId)?.name ?? "";
        return contains(filters.q, d.id, d.orderId, d.type, d.status, d.priority, cust);
      })
      .toSorted((a, b) => b.date.localeCompare(a.date));
  }, [data.superAdmin?.disputes, data.orders, data.accounts, filters]);

  const refundCapPreview = useMemo(() => {
    const order = data.orders.find((o) => o.id === refundOrderId);
    if (!order) return null;
    const pay = data.payments.find((p) => p.orderId === order.id);
    const total = pay ? pay.amount : order.subtotal + order.delivery_fee - (order.discount ?? 0);
    return computeRefundCap(total, order.id, data.refunds);
  }, [refundOrderId, data.orders, data.payments, data.refunds]);

  const pendingRefunds = data.refunds.filter((r) => normalizeRefundStatus(r.status) === "pending").length;
  const approvedRefunds = data.refunds.filter((r) => ["approved", "processing"].includes(normalizeRefundStatus(r.status))).length;
  const successfulRefundValue = data.refunds
    .filter((r) => normalizeRefundStatus(r.status) === "successful")
    .reduce((s, r) => s + r.amount, 0);
  const openDisputes = (data.superAdmin?.disputes ?? []).filter((d) => isDisputeOpen(d.status));

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Total refunds value" value={data.refunds.reduce((s, r) => s + r.amount, 0)} icon={RotateCcw} tone="blue" format={(v) => formatPrice(Math.round(v))} detail={`${formatPrice(successfulRefundValue)} completed`} />
        <MetricCard label="Pending review" value={pendingRefunds} icon={Clock3} tone="orange" detail={`${approvedRefunds} approved / processing`} />
        <MetricCard label="Open disputes" value={openDisputes.length} icon={ShieldAlert} tone="red" detail="No auto business deductions" />
        <MetricCard label="Dispute claim value" value={openDisputes.reduce((s, d) => s + d.amount, 0)} icon={Wallet} tone="plum" format={(v) => formatPrice(Math.round(v))} detail="Active investigations" />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div className="gd-sa-tabs">
          <button className={subTab === "refunds" ? "active" : ""} onClick={() => setSubTab("refunds")}>
            Refunds ({refunds.length})
          </button>
          <button className={subTab === "disputes" ? "active" : ""} onClick={() => setSubTab("disputes")}>
            Disputes ({disputes.length})
          </button>
        </div>
        {subTab === "refunds" && (
          <button
            className="gd-primary"
            onClick={() => {
              setRefundReason("");
              setRefundType("partial");
              setRefundAmount(refundCapPreview ? Math.min(100, refundCapPreview.remainingRefundable) : 0);
              setShowNewRefund(true);
            }}
          >
            <Plus size={14} /> New refund request
          </button>
        )}
      </div>

      <InlineNotice tone="info" title="Financial safeguards">
        Approving a refund never automatically cancels an order. Opening or resolving a dispute never automatically deducts money from a business.
      </InlineNotice>

      {subTab === "refunds" && (
        <DataTable
          rows={refunds}
          viewKey="finance-refunds-v2"
          getId={(r) => r.id}
          onRowClick={(r) => {
            setSelectedRefund(r);
            setReviewNote("");
          }}
          columns={[
            {
              id: "id",
              label: "Refund ID",
              sortValue: (r) => r.id,
              exportValue: (r) => r.id,
              render: (r) => (
                <>
                  <strong>{r.id}</strong>
                  <small>{r.refundType === "partial" ? "Partial" : "Full / Request"} · <RelativeTime date={r.date} /></small>
                </>
              ),
            },
            {
              id: "order",
              label: "Order",
              sortValue: (r) => r.orderId,
              render: (r) => (
                <Link to="/dashboard/orders/$id" params={{ id: r.orderId }} onClick={(e) => e.stopPropagation()}>
                  {orderNumberForId(r.orderId, data.orders)}
                </Link>
              ),
            },
            {
              id: "biz",
              label: "Business",
              sortValue: (r) => data.vendors.find((v) => v.id === r.shopId)?.name ?? "",
              render: (r) => data.vendors.find((v) => v.id === r.shopId)?.name ?? r.shopId,
            },
            {
              id: "amount",
              label: "Amount",
              sortValue: (r) => r.amount,
              exportValue: (r) => r.amount,
              render: (r) => <strong>{formatPrice(r.amount)}</strong>,
            },
            {
              id: "reason",
              label: "Reason",
              sortValue: (r) => r.reason,
              render: (r) => r.reason,
            },
            {
              id: "status",
              label: "Status",
              sortValue: (r) => refundStatusLabel(r.status),
              render: (r) => <Status value={refundStatusLabel(r.status)} />,
            },
          ]}
        />
      )}

      {subTab === "disputes" && (
        isSuper ? (
          <DataTable
            rows={disputes}
            viewKey="finance-disputes-v2"
            getId={(d) => d.id}
            onRowClick={(d) => {
              setSelectedDispute(d);
              setNextDisputeStatus(d.status);
              setResolutionText(d.resolution ?? "");
              setDisputeNote("");
            }}
            columns={[
              {
                id: "case",
                label: "Dispute",
                sortValue: (d) => d.id,
                exportValue: (d) => d.id,
                render: (d) => (
                  <>
                    <strong>{d.id}</strong>
                    <small>{d.type} · <RelativeTime date={d.date} /></small>
                  </>
                ),
              },
              {
                id: "order",
                label: "Order",
                sortValue: (d) => d.orderId,
                render: (d) => (
                  <Link to="/dashboard/orders/$id" params={{ id: d.orderId }} onClick={(e) => e.stopPropagation()}>
                    {orderNumberForId(d.orderId, data.orders)}
                  </Link>
                ),
              },
              {
                id: "customer",
                label: "Customer",
                sortValue: (d) => data.accounts.find((a) => a.id === d.customerId)?.name ?? "",
                render: (d) => data.accounts.find((a) => a.id === d.customerId)?.name ?? d.customerId,
              },
              {
                id: "amount",
                label: "Claimed",
                sortValue: (d) => d.amount,
                exportValue: (d) => d.amount,
                render: (d) => <strong>{formatPrice(d.amount)}</strong>,
              },
              {
                id: "priority",
                label: "Priority",
                sortValue: (d) => d.priority,
                render: (d) => <Status value={d.priority} />,
              },
              {
                id: "status",
                label: "Status",
                sortValue: (d) => disputeStatusLabel(d.status),
                render: (d) => <Status value={disputeStatusLabel(d.status)} />,
              },
            ]}
          />
        ) : (
          <InlineNotice tone="warning" title="Super Admin disputes workspace">
            Dispute case investigation requires Super Admin access.
          </InlineNotice>
        )
      )}

      {selectedRefund && (
        <DetailDrawer
          title={selectedRefund.id}
          eyebrow="REFUND REVIEW"
          onClose={() => setSelectedRefund(null)}
          footer={
            normalizeRefundStatus(selectedRefund.status) !== "successful" ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(normalizeRefundStatus(selectedRefund.status) === "pending" || normalizeRefundStatus(selectedRefund.status) === "under_review") && (
                  <>
                    <button className="gd-sa-danger" onClick={() => { mutation.mutate({ resource: "finance", action: "refund", id: selectedRefund.id, value: "refund_status", payload: { status: "rejected", reviewNote } }); setSelectedRefund(null); }}>Reject</button>
                    {normalizeRefundStatus(selectedRefund.status) === "pending" && (
                      <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "finance", action: "refund", id: selectedRefund.id, value: "refund_status", payload: { status: "under_review", reviewNote } }); setSelectedRefund(null); }}>Under review</button>
                    )}
                    <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "finance", action: "refund", id: selectedRefund.id, value: "refund_status", payload: { status: "approved", reviewNote } }); setSelectedRefund(null); }}><CheckCircle2 size={14} /> Approve</button>
                  </>
                )}
                {normalizeRefundStatus(selectedRefund.status) === "failed" && (
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "finance", action: "refund", id: selectedRefund.id, value: "refund_status", payload: { status: "processing", reviewNote } }); setSelectedRefund(null); }}>Retry refund</button>
                )}
                {normalizeRefundStatus(selectedRefund.status) === "processing" && (
                  <button className="gd-sa-danger" onClick={() => { mutation.mutate({ resource: "finance", action: "refund", id: selectedRefund.id, value: "refund_status", payload: { status: "failed", reviewNote } }); setSelectedRefund(null); }}>Mark failed</button>
                )}
                {normalizeRefundStatus(selectedRefund.status) === "approved" && (
                  <button
                    className="gd-primary"
                    onClick={() => {
                      mutation.mutate({
                        resource: "finance",
                        action: "refund",
                        id: selectedRefund.id,
                        value: "refund_status",
                        payload: { status: "processing", reviewNote },
                      });
                      setSelectedRefund(null);
                    }}
                  >
                    Send to processing
                  </button>
                )}
                {(normalizeRefundStatus(selectedRefund.status) === "approved" || normalizeRefundStatus(selectedRefund.status) === "processing") && (
                  <button
                    className="gd-primary"
                    onClick={() => {
                      mutation.mutate({
                        resource: "finance",
                        action: "refund",
                        id: selectedRefund.id,
                        value: "refund_status",
                        payload: { status: "successful", reviewNote },
                      });
                      setSelectedRefund(null);
                    }}
                  >
                    Mark successful
                  </button>
                )}
              </div>
            ) : undefined
          }
        >
          <div className="gd-sa-page-stack">
            <Status value={refundStatusLabel(selectedRefund.status)} />
            <DetailList
              items={[
                ["Order", orderNumberForId(selectedRefund.orderId, data.orders)],
                ["Original payment", selectedRefund.paymentId ?? "Linked via order"],
                ["Business", data.vendors.find((v) => v.id === selectedRefund.shopId)?.name ?? selectedRefund.shopId],
                ["Type", selectedRefund.refundType === "partial" ? "Partial refund" : "Full / Request"],
                ["Amount", formatPrice(selectedRefund.amount)],
                ["Reason", selectedRefund.reason],
                ["Requested by", selectedRefund.requestedBy ?? "Operations"],
                ["Reviewed by", selectedRefund.reviewedBy ?? "Pending"],
                ["Date", dateLabel(selectedRefund.date)],
              ]}
            />
            {normalizeRefundStatus(selectedRefund.status) !== "successful" && (
              <label className="gd-sa-form-stack">
                Review note (required when rejecting)
                <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Explain approval, rejection, or provider update…" />
              </label>
            )}
          </div>
        </DetailDrawer>
      )}

      {selectedDispute && (
        <DetailDrawer
          title={selectedDispute.id}
          eyebrow="DISPUTE WORKSPACE"
          onClose={() => setSelectedDispute(null)}
        >
          <div className="gd-sa-page-stack">
            <Status value={disputeStatusLabel(selectedDispute.status)} />
            <DetailList
              items={[
                ["Type", selectedDispute.type],
                ["Order", orderNumberForId(selectedDispute.orderId, data.orders)],
                ["Customer", data.accounts.find((a) => a.id === selectedDispute.customerId)?.name ?? selectedDispute.customerId],
                ["Claimed amount", formatPrice(selectedDispute.amount)],
                ["Priority", selectedDispute.priority],
                ["Assigned admin", selectedDispute.assignedTo ?? "Unassigned"],
                ["Financial impact", selectedDispute.financialImpact ?? "No automatic business deduction"],
                ["Resolution", selectedDispute.resolution ?? "Pending decision"],
                ["Opened", dateLabel(selectedDispute.date)],
              ]}
            />
            <SectionPanel title="Evidence">
              <div className="gd-sa-evidence">
                <FileCheck2 size={22} />
                <div>
                  <strong>{selectedDispute.evidence}</strong>
                  <p>Demo evidence bundle · no external file storage connected.</p>
                </div>
              </div>
            </SectionPanel>
            <SectionPanel title="Update dispute status">
              <div className="gd-sa-form-stack">
                <select value={nextDisputeStatus} onChange={(e) => {
                  const found = DISPUTE_STATUSES.find((st) => st === e.target.value);
                  if (found) setNextDisputeStatus(found);
                }}>
                  {DISPUTE_STATUSES.map((st) => (
                    <option key={st} value={st}>{disputeStatusLabel(st)}</option>
                  ))}
                </select>
                <textarea
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder="Resolution or status explanation (required for Resolved / Rejected)…"
                />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "disputes", action: "update", id: selectedDispute.id, value: nextDisputeStatus, payload: { resolution: resolutionText } }); setSelectedDispute(null); }}>Save status</button>
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "disputes", action: "update", id: selectedDispute.id, value: "escalate" }); setSelectedDispute(null); }}>Escalate</button>
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "disputes", action: "update", id: selectedDispute.id, value: "assign", name: data.account.name }); setSelectedDispute(null); }}>Assign to me</button>
                </div>
              </div>
            </SectionPanel>
            <SectionPanel title="Investigation notes">
              <form
                className="gd-sa-form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (disputeNote.trim().length < 2) return;
                  mutation.mutate({
                    resource: "disputes",
                    action: "update",
                    id: selectedDispute.id,
                    value: "note",
                    message: disputeNote.trim(),
                  });
                  setDisputeNote("");
                }}
              >
                <textarea value={disputeNote} onChange={(e) => setDisputeNote(e.target.value)} placeholder="Log evidence review or provider follow-up…" />
                <button className="gd-secondary" type="submit">Add note</button>
              </form>
              {(selectedDispute.notes ?? []).map((n) => (
                <div key={n.id} className="gd-sa-mini-stat">
                  <span>{n.author} · {dateLabel(n.createdAt)}</span>
                  <small>{n.text}</small>
                </div>
              ))}
            </SectionPanel>
          </div>
        </DetailDrawer>
      )}

      {showNewRefund && (
        <ModalDialog
          title="Create full or partial refund request"
          description="Prevents total refunds from exceeding the eligible original payment. Does not cancel the order."
          onClose={() => setShowNewRefund(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowNewRefund(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    value: "refund_create",
                    amount: refundType === "full" ? refundCapPreview?.remainingRefundable ?? 0 : refundAmount,
                    payload: {
                      orderId: refundOrderId,
                      refundType,
                      amount: refundAmount,
                      reason: refundReason,
                    },
                  });
                  setShowNewRefund(false);
                }}
              >
                Submit request
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>
              Order
              <select value={refundOrderId} onChange={(e) => setRefundOrderId(e.target.value)}>
                {data.orders.slice(0, 40).map((o) => (
                  <option key={o.id} value={o.id}>{displayOrderNumber(o)} · {formatPrice(o.subtotal + o.delivery_fee)}</option>
                ))}
              </select>
            </label>
            {refundCapPreview && (
              <div className="gd-sa-grid-3">
                <div className="gd-sa-mini-stat"><span>Eligible payment</span><strong>{formatPrice(refundCapPreview.eligibleTotal)}</strong></div>
                <div className="gd-sa-mini-stat"><span>Already refunded</span><strong>{formatPrice(refundCapPreview.committedRefunds)}</strong></div>
                <div className="gd-sa-mini-stat"><span>Remaining cap</span><strong>{formatPrice(refundCapPreview.remainingRefundable)}</strong></div>
              </div>
            )}
            <div className="gd-sa-form-grid">
              <label>
                Refund type
                <select value={refundType} onChange={(e) => setRefundType(e.target.value === "full" ? "full" : "partial")}>
                  <option value="partial">Partial refund</option>
                  <option value="full">Full remaining balance</option>
                </select>
              </label>
              {refundType === "partial" && (
                <label>
                  Amount (ETB)
                  <input
                    type="number"
                    min={1}
                    max={refundCapPreview?.remainingRefundable ?? 999999}
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                  />
                </label>
              )}
            </div>
            <label>
              Refund reason (required)
              <textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="e.g. Missing item, duplicate charge, quality issue…" />
            </label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
