"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowLeft, Printer, X } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import { collectOwnerBranches, resolveOrderBranchId } from "@/services/dashboard/business-dashboard-metrics";
import {
  BUSINESS_REJECTION_REASONS,
  deriveCancellationCategory,
} from "@/services/dashboard/business-order-rules";
import { orderGrandTotal, paymentReference } from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, OrderStatus } from "@/services/types";
import { useDashboardMutation } from "./hooks";
import { Badge, DemoBadge, OrderBadge, Panel } from "./shared";

const TIMELINE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "placed", label: "Order placed" },
  { key: "accepted", label: "Order accepted / preparing" },
  { key: "ready", label: "Ready for pickup" },
  { key: "picked_up", label: "Rider pickup" },
  { key: "delivered", label: "Delivered" },
];

const ORDER_RANK: Record<string, number> = {
  placed: 0,
  accepted: 1,
  ready: 2,
  picked_up: 3,
  delivered: 4,
};

function OrderDetailBody({ order, data }: { order: Order; data: DashboardData }) {
  const mutation = useDashboardMutation();
  const [note, setNote] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState<string>(BUSINESS_REJECTION_REASONS[0]);
  const [rejectNote, setRejectNote] = useState("");

  const branches = collectOwnerBranches(data.vendors);
  const branchId = resolveOrderBranchId(order, data.vendors, branches);
  const branchName = branches.find((b) => b.id === branchId)?.name ?? "Main Branch";
  const rider = data.riders.find((r) => r.id === order.rider_id);
  const refund = data.refunds.find((r) => r.orderId === order.id);
  const currentRank = ORDER_RANK[order.status] ?? -1;
  const isTerminal = order.status === "delivered" || order.status === "cancelled";

  function sendReject() {
    mutation.mutate(
      {
        resource: "orders",
        action: "update",
        id: order.id,
        status: "cancelled",
        payload: { reason: rejectReason, explanation: rejectNote },
      },
      {
        onSuccess: () => {
          setRejectOpen(false);
          setRejectNote("");
        },
      },
    );
  }

  return (
    <div className="gd-bo-ord-stack">
      <div className="gd-bb-pills">
        <OrderBadge order={order} />
        <Badge status={order.checkout?.paymentStatus ?? "PENDING"} />
        {order.demo && <DemoBadge />}
      </div>

      {/* Business-side permitted actions */}
      <div className="gd-bb-card-actions">
        {order.status === "placed" && (
          <button
            type="button"
            className="gd-primary"
            onClick={() => mutation.mutate({ resource: "orders", action: "update", id: order.id, status: "accepted" })}
          >
            Accept order
          </button>
        )}
        {order.status === "accepted" && (
          <button
            type="button"
            className="gd-primary"
            onClick={() => mutation.mutate({ resource: "orders", action: "update", id: order.id, status: "ready" })}
          >
            Mark ready for pickup
          </button>
        )}
        {(order.status === "placed" || order.status === "accepted") && (
          <button type="button" className="gd-secondary" onClick={() => setRejectOpen(true)}>
            {order.status === "placed" ? "Reject order" : "Cancel order"}
          </button>
        )}
        <button type="button" className="gd-secondary" onClick={() => window.print()}>
          <Printer size={14} aria-hidden="true" /> Print receipt
        </button>
        {order.status === "picked_up" && (
          <Link to="/dashboard/support" className="gd-secondary">Report delivery issue</Link>
        )}
      </div>

      {rejectOpen && (
        <div className="gd-bb-reject" style={{ color: "var(--gd-ink)" }}>
          <strong>{order.status === "placed" ? "Reject order (reason required)" : "Cancel order (reason required)"}</strong>
          <div className="gd-bb-form" style={{ marginTop: 8 }}>
            <select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} aria-label="Cancellation reason">
              {BUSINESS_REJECTION_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="Additional detail (optional)" />
            <div className="gd-bb-card-actions">
              <button type="button" className="gd-primary" onClick={sendReject}>Confirm</button>
              <button type="button" className="gd-secondary" onClick={() => setRejectOpen(false)}>Keep order</button>
            </div>
          </div>
        </div>
      )}

      <div className="gd-bb-grid-2">
        <Panel title="Overview & customer">
          <div className="gd-bb-meta-list">
            <div className="gd-bb-meta-row"><span>Order ID</span><strong>{orderNumber(order.id)}</strong></div>
            <div className="gd-bb-meta-row"><span>Branch</span><strong>{branchName}</strong></div>
            <div className="gd-bb-meta-row"><span>Date</span><strong>{new Date(order.created_at).toLocaleString()}</strong></div>
            <div className="gd-bb-meta-row"><span>Customer</span><strong>{order.demo ? "Demo Customer" : (order.checkout?.name ?? "Guest customer")}</strong></div>
            <div className="gd-bb-meta-row"><span>Phone</span><strong>{order.checkout?.phone || "Protected"}</strong></div>
            <div className="gd-bb-meta-row"><span>Address</span><strong>{order.address}</strong></div>
          </div>
        </Panel>

        <Panel title="Payment & delivery (read-only)">
          <div className="gd-bb-meta-list">
            <div className="gd-bb-meta-row"><span>Method</span><strong>{order.payment_method}</strong></div>
            <div className="gd-bb-meta-row"><span>Payment status</span><Badge status={order.checkout?.paymentStatus ?? "PENDING"} /></div>
            <div className="gd-bb-meta-row"><span>Reference</span><strong>{paymentReference(order)}</strong></div>
            <div className="gd-bb-meta-row"><span>Assigned rider</span><strong>{rider?.name ?? "Awaiting Gebeta dispatch"}</strong></div>
            <div className="gd-bb-meta-row"><span>Delivery zone</span><strong>{order.zone}</strong></div>
          </div>
          <p className="gd-bb-note" style={{ marginTop: 8 }}>
            Rider dispatch and delivery completion are managed by Gebeta delivery operations.
          </p>
        </Panel>
      </div>

      <Panel title="Ordered items">
        <div className="gd-bb-meta-list">
          {order.items.map((item, idx) => (
            <div className="gd-bb-meta-row" key={`${item.productId}-${idx}`}>
              <span>{item.name} ({item.size}) × {item.quantity}</span>
              <strong>{formatPrice(item.quantity * item.unitPrice)}</strong>
            </div>
          ))}
          <div className="gd-bb-meta-row"><span>Subtotal</span><strong>{formatPrice(order.subtotal)}</strong></div>
          <div className="gd-bb-meta-row"><span>Delivery fee</span><strong>{formatPrice(order.delivery_fee)}</strong></div>
          {(order.discount ?? 0) > 0 && (
            <div className="gd-bb-meta-row"><span>Discount</span><strong>− {formatPrice(order.discount ?? 0)}</strong></div>
          )}
          <div className="gd-bb-meta-row"><span>Total</span><strong>{formatPrice(orderGrandTotal(order))}</strong></div>
        </div>
        {isTerminal && <p className="gd-bb-note" style={{ marginTop: 8 }}>Historical orders are read-only and never change when catalog prices update.</p>}
      </Panel>

      <div className="gd-bb-grid-2">
        <Panel title="Order timeline">
          <div className="gd-bo-ord-timeline">
            {TIMELINE_STEPS.map((step, idx) => {
              const done = order.status !== "cancelled" && currentRank >= idx;
              const current = order.status !== "cancelled" && currentRank === idx;
              const ts = order.status_times?.[step.key];
              return (
                <div key={step.key} className={`gd-bo-ord-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}>
                  <span>{done ? "✓" : "○"} {step.label}</span>
                  <small>{ts ? new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : done ? "Completed" : "Pending"}</small>
                </div>
              );
            })}
            {order.status === "cancelled" && (
              <div className="gd-bo-ord-step is-current">
                <span>✕ Cancelled ({deriveCancellationCategory(order).replaceAll("_", " ")})</span>
                <small>{order.cancelReason || "Recorded"}</small>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Cancellation, refund & notes">
          {order.status === "cancelled" && (
            <div className="gd-bb-meta-list" style={{ marginBottom: 12 }}>
              <div className="gd-bb-meta-row"><span>Reason</span><strong>{order.cancelReason ?? "—"}</strong></div>
              <div className="gd-bb-meta-row"><span>Initiated by</span><strong>{order.cancelledBy ?? "—"}</strong></div>
            </div>
          )}
          {refund ? (
            <div className="gd-bb-meta-list" style={{ marginBottom: 12 }}>
              <div className="gd-bb-meta-row"><span>Refund amount</span><strong>{formatPrice(refund.amount)}</strong></div>
              <div className="gd-bb-meta-row"><span>Refund status (Finance)</span><Badge status={refund.status} /></div>
            </div>
          ) : (
            <p className="gd-bb-note" style={{ marginBottom: 10 }}>No refund record. Gebeta Finance retains refund approval authority.</p>
          )}
          <div className="gd-bb-form">
            <label className="gd-bb-field">
              Add operational note
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked for extra napkins" />
            </label>
            <button
              type="button"
              className="gd-secondary"
              onClick={() => {
                mutation.mutate(
                  { resource: "orders", action: "update", id: order.id, message: note },
                  { onSuccess: () => setNote("") },
                );
              }}
            >
              Save note
            </button>
          </div>
          {(order.notes ?? []).length > 0 && (
            <div className="gd-bb-meta-list" style={{ marginTop: 10 }}>
              {(order.notes ?? []).slice(0, 4).map((n) => (
                <div className="gd-bb-meta-row" key={n.id}><span>{n.text}</span><small>{n.author}</small></div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {(order.events ?? []).length > 0 && (
        <Panel title="Activity history">
          <div className="gd-bb-meta-list">
            {(order.events ?? []).toReversed().slice(0, 8).map((ev) => (
              <div className="gd-bb-meta-row" key={ev.id}>
                <span><strong>{ev.label}</strong> — {ev.description}</span>
                <small>{ev.actor}</small>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

export function BusinessOwnerOrderDetailDrawer({ order, data, onClose }: { order: Order; data: DashboardData; onClose: () => void }) {
  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={`${orderNumber(order.id)} details`}>
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <h2>{orderNumber(order.id)}</h2>
          <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close order details"><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="gd-bb-drawer-body"><OrderDetailBody order={order} data={data} /></div>
      </div>
    </div>
  );
}

export function BusinessOwnerOrderDetailPage({ order, data }: { order: Order; data: DashboardData }) {
  return (
    <div className="gd-bo-ord-stack">
      <Link className="gd-back-link" to="/dashboard/orders"><ArrowLeft size={16} aria-hidden="true" /> Back to Orders</Link>
      <h1>{orderNumber(order.id)}</h1>
      <OrderDetailBody order={order} data={data} />
    </div>
  );
}
