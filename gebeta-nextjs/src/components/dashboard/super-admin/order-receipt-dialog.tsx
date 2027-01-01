import { ArrowRight, Printer } from "lucide-react";
import { GebetaLogo } from "@/components/gebeta-logo";
import { formatPrice } from "@/lib/catalog";
import { formatOrderDate, displayOrderNumber } from "@/lib/order-status";
import {
  derivePaymentStatus,
  orderGrandTotal,
  paymentReference,
} from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, OrderStatus } from "@/services/types";
import { ModalDialog } from "./controls";
import { InlineNotice, LoadingButton, Status } from "./ui";

/** 5. Receipt Preview Modal (printable). */
export function ReceiptPreviewModal({
  order,
  data,
  onClose,
}: {
  order: Order;
  data: DashboardData;
  onClose: () => void;
}) {
  const vendor = data.vendors.find((item) => item.id === order.shop_id);
  const customer = data.accounts.find((item) => item.id === order.customer_id);
  const total = orderGrandTotal(order);

  return (
    <ModalDialog
      title={`Receipt · ${displayOrderNumber(order)}`}
      description="Printable order summary (demo workspace record)."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>
            Close
          </button>
          <button type="button" className="gd-primary" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            Print receipt
          </button>
        </>
      }
    >
      <div className="gd-sa-receipt">
        <div className="gd-sa-receipt-head">
          <GebetaLogo />
          <div>
            <strong>{displayOrderNumber(order)}</strong>
            <small>{formatOrderDate(order.created_at)}</small>
          </div>
        </div>
        <div className="gd-sa-receipt-parties">
          <div>
            <span>Customer</span>
            <strong>{order.checkout?.name ?? customer?.name ?? "Guest customer"}</strong>
            <small>{order.checkout?.phone ?? customer?.phone ?? "—"}</small>
            <small>{order.address}</small>
          </div>
          <div>
            <span>Business</span>
            <strong>{vendor?.name ?? order.shop_id}</strong>
            <small>{vendor?.location ?? order.zone}</small>
          </div>
        </div>
        <table className="gd-sa-receipt-items">
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th className="gd-sa-align-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, idx) => (
              <tr key={`${item.productId}-${item.size}-${idx}`}>
                <td>
                  {item.name} <small>({item.size})</small>
                </td>
                <td>{item.quantity}</td>
                <td className="gd-sa-align-right">{formatPrice(item.unitPrice * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="gd-sa-receipt-totals">
          <div>
            <span>Subtotal</span>
            <strong>{formatPrice(order.subtotal)}</strong>
          </div>
          <div>
            <span>Delivery fee</span>
            <strong>{formatPrice(order.delivery_fee)}</strong>
          </div>
          {order.discount ? (
            <div>
              <span>Discount</span>
              <strong>−{formatPrice(order.discount)}</strong>
            </div>
          ) : null}
          <div className="is-grand">
            <span>Grand total</span>
            <strong>{formatPrice(total)}</strong>
          </div>
        </div>
        <div className="gd-sa-receipt-foot">
          <div>
            <small>Method: {order.payment_method}</small>
            <small>Reference: {paymentReference(order)}</small>
          </div>
          <Status value={derivePaymentStatus(order)} domain="payment" />
        </div>
      </div>
    </ModalDialog>
  );
}

/** 6. Reusable Order Status Confirmation Dialog. */
export function OrderStatusConfirmDialog({
  order,
  nextStatus,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  order: Order;
  nextStatus: OrderStatus;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalDialog
      title={`Update ${displayOrderNumber(order)}?`}
      description="Confirm this order lifecycle transition. The change and actor will be recorded in the Activity Log."
      pending={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <LoadingButton type="button" pending={pending} className="gd-primary" onClick={onConfirm}>
            Confirm update
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        <div className="gd-sa-transition-preview">
          <div>
            <small>Current status</small>
            <Status value={order.status} domain="order" />
          </div>
          <ArrowRight size={18} aria-hidden="true" />
          <div>
            <small>Next status</small>
            <Status value={nextStatus} domain="order" />
          </div>
        </div>
        <InlineNotice tone="info">
          Demo mode: notification event preview is logged without sending a live message.
        </InlineNotice>
      </div>
    </ModalDialog>
  );
}
