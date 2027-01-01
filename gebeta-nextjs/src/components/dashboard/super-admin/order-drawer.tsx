"use client";
import { Link } from "@/lib/navigation";
import {
  ArrowRight,
  Bike,
  Check,
  MessageSquarePlus,
  Printer,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { SafeImage } from "@/components/safe-image";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber, formatOrderDate } from "@/lib/order-status";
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
import { DetailDrawer, InlineNotice, RelativeTime, SectionPanel, Status } from "./ui";
import { DetailList } from "./page-utils";

export function OrderQuickViewDrawer({
  order,
  data,
  onClose,
  onAdvanceStatus,
  onAssignRider,
  onCancel,
  onAddNote,
  onRequestRefund,
  onPreviewReceipt,
  onReviewReceipt,
}: {
  order: Order;
  data: DashboardData;
  onClose: () => void;
  onAdvanceStatus: (next: OrderStatus) => void;
  onAssignRider: () => void;
  onCancel: () => void;
  onAddNote: () => void;
  onRequestRefund: () => void;
  onPreviewReceipt: () => void;
  onReviewReceipt: (approve: boolean) => void;
}) {
  const vendor = data.vendors.find((item) => item.id === order.shop_id);
  const siblings = order.checkout_id
    ? data.orders.filter((item) => item.checkout_id === order.checkout_id)
    : order.parent_code
      ? data.orders.filter((item) => item.parent_code === order.parent_code)
      : [order];
  const isMultiSeller = siblings.length > 1;
  const customer = data.accounts.find((item) => item.id === order.customer_id);
  const rider = data.riders.find((item) => item.id === order.rider_id);
  const refund = data.refunds.find((item) => item.orderId === order.id);
  const nextStatus = nextOrderStatus(order.status);
  const nextLabel = nextActionLabel(order.status);
  const paymentStatus = derivePaymentStatus(order);
  const deliveryStatus = deriveDeliveryStatus(order);
  const latestNote = order.notes?.[0];
  const notification = notificationPreviewForStatus(order, order.status);
  const total = orderGrandTotal(order);
  const totalItemCount = isMultiSeller
    ? siblings.reduce((sum, s) => sum + s.items.reduce((acc, i) => acc + i.quantity, 0), 0)
    : order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <DetailDrawer
      title={displayOrderNumber(order)}
      eyebrow="ORDER QUICK VIEW"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onPreviewReceipt}>
            <Printer size={15} aria-hidden="true" />
            Print receipt
          </button>
          <Link
            className="gd-primary"
            to="/dashboard/orders/$id"
            params={{ id: order.id }}
          >
            Open full details
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <div className="gd-sa-page-stack">
        {/* 1. Order summary */}
        <SectionPanel title="Order summary">
          <div className="gd-sa-badge-row">
            <Status value={order.status} domain="order" />
            <Status value={paymentStatus} domain="payment" />
            <Status value={deliveryStatus} domain="delivery" />
          </div>
          <div className="gd-sa-spacer-sm">
            <DetailList
              items={[
                ["Order number", displayOrderNumber(order)],
                ["Placed", formatOrderDate(order.created_at)],
                ["Source", orderSourceLabel(order)],
                ["Payment ref", paymentReference(order)],
              ]}
            />
          </div>
        </SectionPanel>

        {/* 2. Customer */}
        <SectionPanel
          title="Customer"
          action={
            customer && (
              <Link
                className="gd-text-btn"
                to="/dashboard/customers/$id"
                params={{ id: customer.id }}
              >
                Profile <ArrowRight size={13} aria-hidden="true" />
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
        </SectionPanel>

        {/* 3. Business / Sellers */}
        {isMultiSeller ? (
          <SectionPanel title={`Sellers in this order (${siblings.length})`}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {siblings.map((sib) => {
                const sibVendor = data.vendors.find((item) => item.id === sib.shop_id);
                return (
                  <div
                    key={sib.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: "1px solid var(--gd-line, #efe8f1)",
                    }}
                  >
                    <div>
                      <strong>{sibVendor?.name ?? sib.shop_id}</strong>
                      <div style={{ fontSize: 12, opacity: 0.72 }}>
                        {sib.items.reduce((s, i) => s + i.quantity, 0)} items · {formatPrice(sib.subtotal)}
                      </div>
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
                );
              })}
            </div>
          </SectionPanel>
        ) : (
          <SectionPanel
            title="Business"
            action={
              vendor && (
                <Link
                  className="gd-text-btn"
                  to="/dashboard/businesses/$id"
                  params={{ id: vendor.id }}
                >
                  Profile <ArrowRight size={13} aria-hidden="true" />
                </Link>
              )
            }
          >
            <DetailList
              items={[
                ["Name", vendor?.name ?? order.shop_id],
                ["Location", vendor?.location ?? order.zone],
              ]}
            />
          </SectionPanel>
        )}

        {/* 4. Order items */}
        <SectionPanel title={`Order items (${totalItemCount})`}>
          {isMultiSeller ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {siblings.map((sib) => {
                const sibVendor = data.vendors.find((item) => item.id === sib.shop_id);
                return (
                  <div key={sib.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5 }}>
                      <strong>{sibVendor?.name ?? sib.shop_id}</strong>
                      <Status value={sib.status} domain="order" />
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
                                {item.size} · {formatPrice(item.unitPrice)} × {item.quantity}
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
                        {item.size} · {formatPrice(item.unitPrice)} × {item.quantity}
                      </small>
                    </div>
                    <b>{formatPrice(item.unitPrice * item.quantity)}</b>
                  </div>
                );
              })}
            </div>
          )}
        </SectionPanel>

        {/* 5. Financial summary */}
        <SectionPanel title="Financial summary">
          <DetailList
            items={[
              ["Subtotal", formatPrice(order.subtotal)],
              ["Delivery fee", formatPrice(order.delivery_fee)],
              ...(order.discount ? [["Discount", `−${formatPrice(order.discount)}`] as [string, string]] : []),
              ["Grand total", formatPrice(total)],
              ["Payment method", order.payment_method],
            ]}
          />
          {paymentStatus === "PENDING_VERIFICATION" && (
            <div className="gd-sa-card-actions">
              <button
                type="button"
                className="gd-primary"
                onClick={() => onReviewReceipt(true)}
              >
                <Check size={14} aria-hidden="true" />
                Approve receipt
              </button>
              <button
                type="button"
                className="gd-sa-danger"
                onClick={() => onReviewReceipt(false)}
              >
                Reject receipt
              </button>
            </div>
          )}
          {refund && (
            <div className="gd-sa-spacer-sm">
              <InlineNotice tone="info" title={`Refund ${refund.status}`}>
                {formatPrice(refund.amount)} · {refund.reason}
              </InlineNotice>
            </div>
          )}
        </SectionPanel>

        {/* 6. Delivery */}
        <SectionPanel title="Delivery">
          <DetailList
            items={[
              ["Assigned rider", rider?.name ?? "Unassigned"],
              ["Estimated time", `${order.delivery_minutes} min`],
              ["Delivery status", <Status key="ds" value={deliveryStatus} domain="delivery" />],
            ]}
          />
        </SectionPanel>

        {/* Latest internal note + Add note action (no read-only textarea) */}
        <SectionPanel
          title="Internal note"
          action={
            <button type="button" className="gd-text-btn" onClick={onAddNote}>
              <MessageSquarePlus size={14} aria-hidden="true" />
              Add note
            </button>
          }
        >
          {latestNote ? (
            <div className="gd-sa-note-preview">
              <p>{latestNote.text}</p>
              <small>
                {latestNote.author} · <RelativeTime date={latestNote.createdAt} />
              </small>
            </div>
          ) : order.adminNote ? (
            <div className="gd-sa-note-preview">
              <p>{order.adminNote}</p>
              <small>Internal staff note</small>
            </div>
          ) : (
            <p className="gd-sa-kpi-note">No internal notes recorded yet.</p>
          )}
        </SectionPanel>

        <InlineNotice tone="info" title={`Notification preview · ${notification.recipient}`}>
          {notification.summary}
        </InlineNotice>

        {/* 7. Quick actions */}
        <div className="gd-sa-drawer-actions">
          {nextStatus && nextLabel && (
            <button
              type="button"
              className="gd-primary gd-full"
              onClick={() => onAdvanceStatus(nextStatus)}
            >
              <Check size={15} aria-hidden="true" />
              {nextLabel}
            </button>
          )}
          {canAssignRider(order) && (
            <button
              type="button"
              className="gd-secondary gd-full"
              onClick={onAssignRider}
            >
              <Bike size={15} aria-hidden="true" />
              {rider ? "Reassign rider" : "Assign rider"}
            </button>
          )}
          {canCancelOrder(order) && (
            <button
              type="button"
              className="gd-secondary gd-full gd-sa-text-danger"
              onClick={onCancel}
            >
              <XCircle size={15} aria-hidden="true" />
              Cancel order
            </button>
          )}
          {canRequestRefund(order) && !refund && (
            <button
              type="button"
              className="gd-secondary gd-full"
              onClick={onRequestRefund}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Request refund
            </button>
          )}
        </div>
      </div>
    </DetailDrawer>
  );
}
