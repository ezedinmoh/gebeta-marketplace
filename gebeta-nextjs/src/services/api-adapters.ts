/**
 * Adapters that map API response shapes (ApiCheckout / ApiSellerOrder) into the
 * legacy UI `Order` type so existing components keep working unchanged.
 */
import type { ApiCheckout, ApiSellerOrder } from "@/lib/gebeta-api";
import type { Order } from "./types";

type PaymentStatus = NonNullable<Order["checkout"]>["paymentStatus"];

function mapPaymentStatus(raw: string): PaymentStatus {
  if (raw === "PAID") return "PAID";
  if (raw === "PENDING_VERIFICATION") return "PENDING_VERIFICATION";
  if (raw === "REJECTED") return "REJECTED";
  if (raw === "REFUNDED" || raw === "PARTIALLY_REFUNDED") return "PAID"; // treat as paid for UI
  if (raw === "FAILED" || raw === "CANCELLED") return "FAILED";
  return "PENDING";
}

/** Convert a single seller Order row (with checkout summary) into the UI Order type. */
export function sellerOrderToUi(order: ApiSellerOrder, checkout?: ApiCheckout | null): Order {
  const co = checkout ?? order.checkout ?? null;
  // Build status_times from statusEvents
  const status_times: Order["status_times"] = {};
  if (order.statusEvents) {
    for (const ev of order.statusEvents) {
      const key = ev.status as keyof NonNullable<Order["status_times"]>;
      if (!status_times[key]) status_times[key] = ev.createdAt;
    }
  }
  return {
    id: order.id,
    parent_code: co?.parentCode ?? order.checkout?.parentCode,
    checkout_id: order.checkoutId ?? undefined,
    customer_id: order.customerId,
    shop_id: order.businessId,
    items: (order.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      size: (item.size ?? "M") as "S" | "M" | "L",
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    status: order.status,
    address: order.address,
    zone: order.zone,
    payment_method: order.paymentMethod || co?.paymentProvider || "transfer",
    subtotal: order.subtotal ?? 0,
    delivery_fee: order.deliveryFee ?? 0,
    discount: order.discount ?? 0,
    delivery_minutes: order.deliveryMinutes ?? 25,
    rider_id: order.riderId ?? null,
    request_id: order.requestId,
    created_at: order.createdAt,
    status_times,
    cancelReason: order.cancelReason ?? undefined,
    cancelledBy: order.cancelledBy ?? undefined,
    ...(co
      ? {
          checkout: {
            name: co.customerName,
            phone: co.customerPhone,
            location: null,
            provider: co.paymentProvider ?? null,
            receipt: null, // receipt stored server-side, not returned to client
            paymentStatus: mapPaymentStatus(co.paymentStatus),
          },
        }
      : {}),
  };
}

/** Convert a full parent checkout into a list of UI Orders (one per seller). */
export function checkoutToUiOrders(checkout: ApiCheckout): Order[] {
  return (checkout.orders ?? []).map((order) => sellerOrderToUi(order, checkout));
}

/** Derive the UI Order that best represents the whole checkout (the first seller order). */
export function checkoutToLeadOrder(checkout: ApiCheckout): Order | null {
  if (!checkout.orders?.length) return null;
  return sellerOrderToUi(checkout.orders[0]!, checkout);
}
