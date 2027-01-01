"use client";
import { useEffect, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  MessageSquarePlus,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { SafeImage } from "@/components/safe-image";
import { LiveDeliveryMap } from "@/components/tracking/live-delivery-map";
import { formatPrice } from "@/lib/catalog";
import { formatOrderDate, displayOrderNumber, stepTime, trackingStage, trackingSteps } from "@/lib/order-status";
import {
  canAssignRider,
  canCancelOrder,
  canRequestRefund,
  deriveDeliveryStatus,
  derivePaymentStatus,
  nextActionLabel,
  nextOrderStatus,
  notificationPreviewForStatus,
  orderGrandTotal,
  orderSourceLabel,
  paymentReference,
} from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, OrderStatus } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import {
  AddNoteModal,
  AssignRiderModal,
  CancelOrderModal,
  OrderStatusConfirmDialog,
  ReceiptPreviewModal,
  RefundRequestModal,
} from "./order-dialogs";
import { DetailList } from "./page-utils";
import {
  ConfirmDialog,
  EmptyState,
  InlineNotice,
  PageHeader,
  RelativeTime,
  SectionPanel,
  Status,
} from "./ui";

const STEP_DESCRIPTIONS = [
  "Customer submitted the order.",
  "Business accepted the order for preparation.",
  "Business finished preparing the order.",
  "Rider collected the order for delivery.",
  "Customer received the order.",
];

export function SuperAdminOrderDetailPage({
  order,
  data,
}: {
  order: Order;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [nextStatusConfirm, setNextStatusConfirm] = useState<OrderStatus | null>(null);
  const [receiptDecision, setReceiptDecision] = useState<boolean | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setActionError("");
  }, [cancelOpen, assignOpen, noteOpen, refundOpen, nextStatusConfirm]);

  const vendor = data.vendors.find((item) => item.id === order.shop_id);
  const siblings = order.checkout_id
    ? data.orders.filter((item) => item.checkout_id === order.checkout_id)
    : order.parent_code
      ? data.orders.filter((item) => item.parent_code === order.parent_code)
      : [order];
  const isMultiSeller = siblings.length > 1;
  const combinedSubtotal = isMultiSeller
    ? siblings.reduce((sum, s) => sum + (s.subtotal ?? 0), 0)
    : order.subtotal;
  const combinedDeliveryFee = isMultiSeller
    ? siblings.reduce((sum, s) => sum + (s.delivery_fee ?? 0), 0)
    : order.delivery_fee;
  const combinedDiscount = isMultiSeller
    ? siblings.reduce((sum, s) => sum + (s.discount ?? 0), 0)
    : order.discount ?? 0;
  const total = isMultiSeller
    ? combinedSubtotal + combinedDeliveryFee - combinedDiscount
    : orderGrandTotal(order);
  const sellerNamesLabel = isMultiSeller
    ? Array.from(new Set(siblings.map((s) => data.vendors.find((v) => v.id === s.shop_id)?.name ?? s.shop_id))).join(", ")
    : vendor?.name ?? order.shop_id;
  const customer = data.accounts.find((item) => item.id === order.customer_id);
  const rider = data.riders.find((item) => item.id === order.rider_id);
  const refund = data.refunds.find((item) => item.orderId === order.id);
  const paymentStatus = derivePaymentStatus(order);
  const deliveryStatus = deriveDeliveryStatus(order);
  const nextStatus = nextOrderStatus(order.status);
  const nextLabel = nextActionLabel(order.status);
  const stage = trackingStage(order);
  const notification = notificationPreviewForStatus(order, order.status);
  const notes = order.notes ?? [];
  const events = order.events ?? [];

  return (
    <div className="gd-sa-page-stack">
      <Link className="gd-back-link" to="/dashboard/orders">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to orders
      </Link>

      {/* Section 1 — Order overview */}
      <PageHeader
        eyebrow="ORDER DETAILS"
        title={displayOrderNumber(order)}
        description={`Placed ${formatOrderDate(order.created_at)} · ${sellerNamesLabel} · ${orderSourceLabel(order)}`}
        actions={
          <>
            <button type="button" className="gd-secondary" onClick={() => setReceiptOpen(true)}>
              <Printer size={15} aria-hidden="true" />
              Print receipt
            </button>
            {nextStatus && nextLabel && (
              <button
                type="button"
                className="gd-primary"
                onClick={() => {
                  if (nextStatus === "picked_up" && !order.rider_id) {
                    setAssignOpen(true);
                    return;
                  }
                  setNextStatusConfirm(nextStatus);
                }}
              >
                <Check size={15} aria-hidden="true" />
                {nextLabel}
              </button>
            )}
            {canCancelOrder(order) && (
              <button
                type="button"
                className="gd-sa-danger"
                onClick={() => setCancelOpen(true)}
              >
                <XCircle size={15} aria-hidden="true" />
                Cancel order
              </button>
            )}
          </>
        }
      />

      <SectionPanel title="Overview">
        <div className="gd-sa-badge-row">
          <Status value={order.status} domain="order" />
          <Status value={paymentStatus} domain="payment" />
          <Status value={deliveryStatus} domain="delivery" />
        </div>
        <div className="gd-sa-spacer-sm">
          <div className="gd-sa-grid-2">
            <DetailList
              items={[
                ["Order number", displayOrderNumber(order)],
                ["Created", formatOrderDate(order.created_at)],
                ["Last updated", order.updatedAt ? formatOrderDate(order.updatedAt) : formatOrderDate(order.created_at)],
                ["Order source", orderSourceLabel(order)],
              ]}
            />
            <DetailList
              items={[
                ["Customer", order.checkout?.name ?? customer?.name ?? "Guest customer"],
                [isMultiSeller ? `Businesses (${siblings.length})` : "Business", sellerNamesLabel],
                ["Order total", formatPrice(total)],
                ["Payment reference", paymentReference(order)],
              ]}
            />
          </div>
        </div>
      </SectionPanel>

      <div className="gd-sa-grid-2-wide">
        <div className="gd-sa-page-stack">
          {/* Section 2 — Items and pricing */}
          <SectionPanel title={isMultiSeller ? `Items & pricing (${siblings.length} sellers)` : "Items & pricing"}>
            {isMultiSeller ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {siblings.map((sib) => {
                  const sibVendor = data.vendors.find((entry) => entry.id === sib.shop_id);
                  return (
                    <div
                      key={sib.id}
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        border: "1px solid var(--gd-line, #efe8f1)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <div>
                          <strong>{sibVendor?.name ?? sib.shop_id}</strong>
                          <small style={{ marginLeft: 8, opacity: 0.72 }}>
                            Subtotal: {formatPrice(sib.subtotal)}
                          </small>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <Status value={sib.status} domain="order" />
                          {sibVendor && (
                            <Link
                              className="gd-text-btn"
                              to="/dashboard/businesses/$id"
                              params={{ id: sibVendor.id }}
                            >
                              Profile <ArrowRight size={13} aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </div>
                      <div className="gd-sa-item-list">
                        {sib.items.map((item, idx) => {
                          const product = data.products.find((entry) => entry.id === item.productId);
                          return (
                            <div className="gd-sa-item-row" key={`${sib.id}-${item.productId}-${item.size}-${idx}`}>
                              <SafeImage
                                className="gd-thumb"
                                src={product?.image ?? sibVendor?.cover}
                                alt={item.name}
                              />
                              <div>
                                <strong>{item.name}</strong>
                                <small>
                                  Variation: {item.size} · {formatPrice(item.unitPrice)} × {item.quantity}
                                </small>
                              </div>
                              <b>{formatPrice(item.unitPrice * item.quantity)}</b>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="gd-sa-item-list">
                {order.items.map((item, idx) => {
                  const product = data.products.find((entry) => entry.id === item.productId);
                  return (
                    <div className="gd-sa-item-row" key={`${item.productId}-${item.size}-${idx}`}>
                      <SafeImage
                        className="gd-thumb"
                        src={product?.image ?? vendor?.cover}
                        alt={item.name}
                      />
                      <div>
                        <strong>{item.name}</strong>
                        <small>
                          Variation: {item.size} · {formatPrice(item.unitPrice)} × {item.quantity}
                        </small>
                      </div>
                      <b>{formatPrice(item.unitPrice * item.quantity)}</b>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="gd-sa-price-breakdown">
              <div><span>Subtotal</span><strong>{formatPrice(combinedSubtotal)}</strong></div>
              <div><span>Delivery fee</span><strong>{formatPrice(combinedDeliveryFee)}</strong></div>
              {combinedDiscount ? (
                <div><span>Discount</span><strong>−{formatPrice(combinedDiscount)}</strong></div>
              ) : null}
              <div className="is-grand"><span>Grand total</span><strong>{formatPrice(total)}</strong></div>
            </div>
          </SectionPanel>

          {/* Section 3 — Customer and business information */}
          <div className="gd-sa-grid-2">
            <SectionPanel
              title="Customer"
              action={
                customer && (
                  <Link className="gd-text-btn" to="/dashboard/customers/$id" params={{ id: customer.id }}>
                    Open profile <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                )
              }
            >
              <DetailList
                items={[
                  ["Name", order.checkout?.name ?? customer?.name ?? "Guest customer"],
                  ["Phone", order.checkout?.phone ?? customer?.phone ?? "Not provided"],
                  ["Address", order.address],
                ]}
              />
              {(order.checkout?.phone ?? customer?.phone) && (
                <div className="gd-sa-spacer-sm">
                  <a className="gd-secondary" href={`tel:${order.checkout?.phone ?? customer?.phone}`}>
                    <Phone size={14} aria-hidden="true" />
                    Call customer
                  </a>
                </div>
              )}
            </SectionPanel>

            <SectionPanel
              title="Business"
              action={
                vendor && (
                  <Link className="gd-text-btn" to="/dashboard/businesses/$id" params={{ id: vendor.id }}>
                    Open profile <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                )
              }
            >
              <DetailList
                items={[
                  ["Name", vendor?.name ?? order.shop_id],
                  ["Location", vendor?.location ?? order.zone],
                  ["Hours", vendor?.hours ?? "—"],
                ]}
              />
            </SectionPanel>
          </div>

          {/* Section 4 — Delivery information */}
          <SectionPanel
            title="Delivery information"
            action={
              canAssignRider(order) && (
                <button type="button" className="gd-secondary" onClick={() => setAssignOpen(true)}>
                  <Bike size={14} aria-hidden="true" />
                  {rider ? "Reassign rider" : "Assign rider"}
                </button>
              )
            }
          >
            <div className="gd-sa-grid-2">
              <DetailList
                items={[
                  ["Address", order.address],
                  ["Estimated time", `${order.delivery_minutes} min`],
                ]}
              />
              <DetailList
                items={[
                  ["Assigned rider", rider?.name ?? "Unassigned"],
                  ["Rider contact", rider?.email ?? "—"],
                  ["Delivery status", <Status key="ds" value={deliveryStatus} domain="delivery" />],
                ]}
              />
            </div>
            {order.issue && (
              <div className="gd-sa-spacer-sm">
                <InlineNotice tone="danger" title="Delivery exception">
                  {order.issue}
                </InlineNotice>
              </div>
            )}
            {["accepted", "ready", "picked_up"].includes(order.status) && (
              <div className="gd-sa-spacer-sm" style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--gd-line, #e8e0ea)" }}>
                <LiveDeliveryMap
                  destination={
                    order.checkout?.location
                      ? {
                          lat: order.checkout.location.lat,
                          lng: order.checkout.location.lng,
                          address: order.address,
                        }
                      : { lat: 9.0108, lng: 38.78, address: order.address }
                  }
                  height="280px"
                />
              </div>
            )}
          </SectionPanel>
        </div>

        <div className="gd-sa-page-stack">
          {/* Section 5 — Order timeline */}
          <SectionPanel title="Order timeline">
            <div className="gd-sa-timeline">
              {trackingSteps.map((step, index) => {
                const reached = stage >= 0 && index <= stage;
                const timeIso = stepTime(order, index);
                return (
                  <div className={`gd-sa-timeline-item ${reached ? "is-reached" : ""}`} key={step}>
                    <span className="gd-sa-timeline-dot">
                      {reached ? <CheckCircle2 size={11} aria-hidden="true" /> : null}
                    </span>
                    <div>
                      <strong>{step}</strong>
                      <small>
                        {timeIso
                          ? formatOrderDate(timeIso)
                          : reached
                            ? "Completed"
                            : "Upcoming"}
                      </small>
                      <p>{STEP_DESCRIPTIONS[index]}</p>
                    </div>
                  </div>
                );
              })}
              {order.status === "cancelled" && (
                <div className="gd-sa-timeline-item is-cancelled">
                  <span className="gd-sa-timeline-dot">
                    <CircleAlert size={11} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>Order cancelled</strong>
                    <small>
                      {order.status_times?.cancelled ? formatOrderDate(order.status_times.cancelled) : "—"}
                      {order.cancelledBy ? ` · by ${order.cancelledBy}` : ""}
                    </small>
                    <p>{order.cancelReason ?? "Cancelled without recorded reason."}</p>
                    {order.cancelNote && <p>{order.cancelNote}</p>}
                  </div>
                </div>
              )}
            </div>

            {events.length > 0 && (
              <div className="gd-sa-spacer-sm">
                <h3 className="gd-sa-subheading">Administrative history</h3>
                <div className="gd-sa-event-list">
                  {events.toReversed().map((event) => (
                    <div className="gd-sa-event-item" key={event.id}>
                      <strong>{event.label}</strong>
                      <p>{event.description}</p>
                      <small>
                        {event.actor} · <RelativeTime date={event.timestamp} />
                        {event.recipient ? ` · Notify: ${event.recipient}` : ""}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="gd-sa-spacer-sm">
              <InlineNotice tone="info" title={`Latest trigger · ${notification.recipient}`}>
                {notification.summary}
              </InlineNotice>
            </div>
          </SectionPanel>

          {/* Section 6 — Payment and administrative notes */}
          <SectionPanel title="Payment & receipt">
            <DetailList
              items={[
                ["Method", order.payment_method],
                ["Reference", paymentReference(order)],
                ["Payment status", <Status key="ps" value={paymentStatus} domain="payment" />],
                ["Amount paid", paymentStatus === "PAID" ? formatPrice(total) : formatPrice(0)],
                ["Receipt", order.checkout?.receipt ? "Attachment submitted" : "None attached"],
              ]}
            />
            {order.checkout?.receipt?.startsWith("data:image/") && (
              <div className="gd-sa-spacer-sm">
                <img
                  className="gd-sa-drawer-cover"
                  src={order.checkout.receipt}
                  alt="Submitted payment receipt"
                />
              </div>
            )}
            {paymentStatus === "PENDING_VERIFICATION" && (
              <div className="gd-sa-card-actions">
                <button type="button" className="gd-primary" onClick={() => setReceiptDecision(true)}>
                  <Check size={14} aria-hidden="true" />
                  Approve receipt
                </button>
                <button type="button" className="gd-sa-danger" onClick={() => setReceiptDecision(false)}>
                  Reject receipt
                </button>
              </div>
            )}
            {refund ? (
              <div className="gd-sa-spacer-sm">
                <InlineNotice tone="info" title={`Refund ${refund.status}`}>
                  {formatPrice(refund.amount)} · {refund.reason}
                </InlineNotice>
              </div>
            ) : (
              canRequestRefund(order) && (
                <div className="gd-sa-spacer-sm">
                  <button type="button" className="gd-secondary gd-full" onClick={() => setRefundOpen(true)}>
                    <RotateCcw size={14} aria-hidden="true" />
                    Request refund
                  </button>
                </div>
              )
            )}
            <p className="gd-sa-kpi-note gd-sa-spacer-sm">
              Delivery completion never auto-verifies payment. Refunds do not cancel orders automatically.
            </p>
          </SectionPanel>

          <SectionPanel
            title="Internal notes"
            description="Strictly internal — never visible to customers or business owners."
            action={
              <button type="button" className="gd-secondary" onClick={() => setNoteOpen(true)}>
                <MessageSquarePlus size={14} aria-hidden="true" />
                Add note
              </button>
            }
          >
            {notes.length > 0 ? (
              <div className="gd-sa-notes-list">
                {notes.map((note) => (
                  <article className="gd-sa-note-preview" key={note.id}>
                    <p>{note.text}</p>
                    <small>
                      <ShieldCheck size={12} aria-hidden="true" /> {note.author} ·{" "}
                      <Clock3 size={12} aria-hidden="true" /> {formatOrderDate(note.createdAt)}
                    </small>
                  </article>
                ))}
              </div>
            ) : order.adminNote ? (
              <article className="gd-sa-note-preview">
                <p>{order.adminNote}</p>
                <small>Legacy internal note</small>
              </article>
            ) : (
              <EmptyState compact title="No internal notes" text="Add an internal note to keep operations context attached to this order." />
            )}
          </SectionPanel>
        </div>
      </div>

      {cancelOpen && (
        <CancelOrderModal
          count={1}
          subjectLabel={displayOrderNumber(order)}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setCancelOpen(false)}
          onConfirm={(reason, explanation) =>
            mutation.mutate(
              {
                resource: "orders",
                action: "update",
                id: order.id,
                status: "cancelled",
                payload: { reason, explanation },
              },
              {
                onSuccess: () => setCancelOpen(false),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}
      {assignOpen && (
        <AssignRiderModal
          order={order}
          data={data}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setAssignOpen(false)}
          onConfirm={(riderId, reason, initialGps) =>
            mutation.mutate(
              {
                resource: "delivery",
                action: "assign",
                id: order.id,
                value: riderId,
                payload: {
                  reason,
                  ...(initialGps
                    ? {
                        lat: initialGps.lat,
                        lng: initialGps.lng,
                        ...(initialGps.accuracy !== null ? { accuracy: initialGps.accuracy } : {}),
                      }
                    : {}),
                },
              },
              {
                onSuccess: () => setAssignOpen(false),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}
      {noteOpen && (
        <AddNoteModal
          orderLabel={displayOrderNumber(order)}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setNoteOpen(false)}
          onConfirm={(text) =>
            mutation.mutate(
              { resource: "orders", action: "update", id: order.id, message: text },
              {
                onSuccess: () => setNoteOpen(false),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}
      {refundOpen && (
        <RefundRequestModal
          order={order}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setRefundOpen(false)}
          onConfirm={(payload) =>
            mutation.mutate(
              {
                resource: "finance",
                action: "refund",
                id: order.id,
                amount: payload.amount,
                message: payload.reason,
                payload,
              },
              {
                onSuccess: () => setRefundOpen(false),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}
      {receiptOpen && (
        <ReceiptPreviewModal order={order} data={data} onClose={() => setReceiptOpen(false)} />
      )}
      {nextStatusConfirm && (
        <OrderStatusConfirmDialog
          order={order}
          nextStatus={nextStatusConfirm}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setNextStatusConfirm(null)}
          onConfirm={() =>
            mutation.mutate(
              { resource: "orders", action: "update", id: order.id, status: nextStatusConfirm },
              {
                onSuccess: () => setNextStatusConfirm(null),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}
      {receiptDecision !== null && (
        <ConfirmDialog
          title={receiptDecision ? "Approve payment receipt?" : "Reject payment receipt?"}
          description="Updates the payment verification status for this order in Gebeta."
          confirmLabel={receiptDecision ? "Approve receipt" : "Reject receipt"}
          destructive={!receiptDecision}
          pending={mutation.isPending}
          onClose={() => setReceiptDecision(null)}
          onConfirm={() =>
            mutation.mutate(
              {
                resource: "finance",
                action: "review",
                id: order.id,
                value: receiptDecision ? "approve" : "reject",
              },
              { onSuccess: () => setReceiptDecision(null) },
            )
          }
        />
      )}
    </div>
  );
}
