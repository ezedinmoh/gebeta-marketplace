import type { Order, OrderStatus, Rider } from "../types";
import type { Vendor } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";

export type OrderTab = "all" | "new" | "preparing" | "in_delivery" | "completed" | "cancelled";

export type DatePreset = "period" | "today" | "yesterday" | "7d" | "custom";

export type OrderFilters = {
  tab: OrderTab;
  q: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  businessId: string;
  zone: string;
  riderFilter: string;
  datePreset: DatePreset;
  dateFrom: string;
  dateTo: string;
  periodDays: number;
};

export const DEFAULT_ORDER_FILTERS: Omit<OrderFilters, "periodDays"> = {
  tab: "all",
  q: "",
  orderStatus: "all",
  paymentStatus: "all",
  paymentMethod: "all",
  businessId: "all",
  zone: "all",
  riderFilter: "all",
  datePreset: "period",
  dateFrom: "",
  dateTo: "",
};

export const ORDER_TAB_LABELS: Array<{ id: OrderTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "preparing", label: "Preparing" },
  { id: "in_delivery", label: "In delivery" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export const CANCELLATION_REASONS = [
  "Customer requested cancellation",
  "Item out of stock",
  "Business unavailable / closed",
  "Delivery partner unavailable",
  "Duplicate order",
  "Payment issue / failed verification",
  "Unable to reach customer",
  "Other operational reason",
] as const;

export const REFUND_REASONS = [
  "Order cancelled after payment",
  "Missing or wrong items",
  "Food quality issue",
  "Excessive delivery delay",
  "Duplicate charge reported",
  "Other customer issue",
] as const;

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: ["picked_up", "cancelled"],
  picked_up: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function isValidOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  switch (status) {
    case "placed":
      return "accepted";
    case "accepted":
      return "ready";
    case "ready":
      return "picked_up";
    case "picked_up":
      return "delivered";
    default:
      return null;
  }
}

export function nextActionLabel(status: OrderStatus): string | null {
  switch (status) {
    case "placed":
      return "Accept order";
    case "accepted":
      return "Mark ready for pickup";
    case "ready":
      return "Confirm pickup";
    case "picked_up":
      return "Confirm delivery";
    default:
      return null;
  }
}

export function canCancelOrder(order: Pick<Order, "status">): boolean {
  return order.status !== "delivered" && order.status !== "cancelled";
}

export function canAssignRider(order: Pick<Order, "status">): boolean {
  return order.status === "accepted" || order.status === "ready" || order.status === "picked_up";
}

export function canRequestRefund(order: Pick<Order, "status">): boolean {
  return order.status === "delivered" || order.status === "cancelled";
}

export function orderGrandTotal(order: Pick<Order, "subtotal" | "delivery_fee" | "discount">): number {
  return Math.max(0, order.subtotal + order.delivery_fee - (order.discount ?? 0));
}

export function orderItemCount(order: Pick<Order, "items">): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

const UNIFIED_STATUS_RANK: Record<Order["status"], number> = {
  placed: 0,
  accepted: 1,
  ready: 2,
  picked_up: 3,
  delivered: 4,
  cancelled: 5,
};

export interface UnifiedOrderSummary extends Order {
  sellerOrderCount: number;
  sellerShopIds: string[];
  hasMixedStatuses: boolean;
}

/**
 * Group child seller Order rows sharing the same checkout_id / parent_code into one
 * unified order row for the Super Admin dashboard so each `#GBT...` order ID appears once,
 * with combined item count, combined totals, and all seller shop IDs.
 */
export function groupUnifiedOrders(orders: Order[]): UnifiedOrderSummary[] {
  const buckets = new Map<string, Order[]>();
  for (const order of orders) {
    const key = order.checkout_id ?? order.parent_code ?? order.id;
    const existing = buckets.get(key);
    if (existing) existing.push(order);
    else buckets.set(key, [order]);
  }
  const result: UnifiedOrderSummary[] = [];
  for (const group of buckets.values()) {
    const lead = group[0]!;
    const active = group.filter((o) => o.status !== "cancelled");
    const basis = active.length > 0 ? active : group;
    const uniqueStatuses = new Set(basis.map((o) => o.status));
    const unifiedStatus = basis.reduce<Order["status"]>((lowest, current) => {
      return UNIFIED_STATUS_RANK[current.status] < UNIFIED_STATUS_RANK[lowest]
        ? current.status
        : lowest;
    }, basis[0]!.status);
    const sellerShopIds = Array.from(new Set(group.map((o) => o.shop_id)));
    result.push({
      ...lead,
      status: unifiedStatus,
      items: group.flatMap((o) => o.items),
      subtotal: group.reduce((sum, o) => sum + (o.subtotal ?? 0), 0),
      delivery_fee: group.reduce((sum, o) => sum + (o.delivery_fee ?? 0), 0),
      discount: group.reduce((sum, o) => sum + (o.discount ?? 0), 0),
      payment_method:
        lead.payment_method ||
        group.find((o) => o.payment_method)?.payment_method ||
        lead.checkout?.provider ||
        "transfer",
      sellerOrderCount: group.length,
      sellerShopIds,
      hasMixedStatuses: uniqueStatuses.size > 1,
    });
  }
  return result.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export function orderSourceLabel(order: Pick<Order, "demo" | "source">): string {
  if (order.source === "demo" || order.demo) return "Demo marketplace";
  return "Gebeta marketplace";
}

export function paymentReference(order: Pick<Order, "id" | "paymentReference">): string {
  if (order.paymentReference) return order.paymentReference;
  const suffix = order.id.replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase();
  return `PAY-${suffix}`;
}

export function derivePaymentStatus(order: Order): string {
  return order.checkout?.paymentStatus ?? "PENDING";
}

export function deriveDeliveryStatus(order: Order): string {
  if (order.status === "delivered") return "delivered";
  if (order.status === "picked_up") return "picked_up";
  if (order.status === "cancelled") return "offline";
  if (order.issue) return "delayed";
  if (order.rider_id) return "assigned";
  return "offline";
}

export function orderMatchesTab(order: Pick<Order, "status">, tab: OrderTab): boolean {
  switch (tab) {
    case "new":
      return order.status === "placed";
    case "preparing":
      return order.status === "accepted" || order.status === "ready";
    case "in_delivery":
      return order.status === "picked_up";
    case "completed":
      return order.status === "delivered";
    case "cancelled":
      return order.status === "cancelled";
    default:
      return true;
  }
}

export function getTabCounts(orders: Order[]): Record<OrderTab, number> {
  return {
    all: orders.length,
    new: orders.filter((order) => orderMatchesTab(order, "new")).length,
    preparing: orders.filter((order) => orderMatchesTab(order, "preparing")).length,
    in_delivery: orders.filter((order) => orderMatchesTab(order, "in_delivery")).length,
    completed: orders.filter((order) => orderMatchesTab(order, "completed")).length,
    cancelled: orders.filter((order) => orderMatchesTab(order, "cancelled")).length,
  };
}

export function riderActiveLoad(orders: Order[], riderId: string): number {
  return orders.filter(
    (order) =>
      order.rider_id === riderId &&
      (order.status === "accepted" || order.status === "ready" || order.status === "picked_up"),
  ).length;
}

export function eligibleRiders(riders: Rider[]): Rider[] {
  return riders
    .filter((rider) => rider.active)
    .toSorted((a, b) => Number(Boolean(b.online)) - Number(Boolean(a.online)) || a.name.localeCompare(b.name));
}

export type NotificationPreview = {
  event: string;
  recipient: string;
  summary: string;
};

export function notificationPreviewForStatus(
  order: Pick<Order, "id">,
  status: OrderStatus,
): NotificationPreview {
  const code = orderNumber(order.id);
  switch (status) {
    case "placed":
      return { event: "New order", recipient: "Business", summary: `${code} awaiting acceptance (demo preview).` };
    case "accepted":
      return { event: "Order accepted", recipient: "Customer", summary: `${code} is now being prepared (demo preview).` };
    case "ready":
      return { event: "Order ready", recipient: "Customer / delivery operations", summary: `${code} is ready for pickup (demo preview).` };
    case "picked_up":
      return { event: "Order picked up", recipient: "Customer", summary: `${code} is on the way (demo preview).` };
    case "delivered":
      return { event: "Order delivered", recipient: "Customer", summary: `${code} marked delivered (demo preview).` };
    case "cancelled":
      return { event: "Order cancelled", recipient: "Customer and business", summary: `${code} was cancelled (demo preview).` };
  }
}

export function matchesOrderDate(order: Pick<Order, "created_at">, filters: OrderFilters, nowMs: number): boolean {
  const created = new Date(order.created_at).getTime();
  if (Number.isNaN(created)) return false;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const dayMs = 86400000;

  switch (filters.datePreset) {
    case "today":
      return created >= todayMs;
    case "yesterday":
      return created >= todayMs - dayMs && created < todayMs;
    case "7d":
      return created >= nowMs - 7 * dayMs;
    case "custom": {
      const fromOk = !filters.dateFrom || created >= new Date(`${filters.dateFrom}T00:00:00`).getTime();
      const toOk = !filters.dateTo || created <= new Date(`${filters.dateTo}T23:59:59.999`).getTime();
      return fromOk && toOk;
    }
    default:
      return created >= nowMs - filters.periodDays * dayMs;
  }
}

export function filterOrders(
  orders: Order[],
  vendors: Vendor[],
  accounts: Array<{ id: string; name: string; phone: string }>,
  filters: OrderFilters,
  nowMs: number,
  options?: { ignoreTab?: boolean },
): Order[] {
  const query = filters.q.trim().toLowerCase();
  return orders.filter((order) => {
    if (!matchesOrderDate(order, filters, nowMs)) return false;
    if (!options?.ignoreTab && !orderMatchesTab(order, filters.tab)) return false;
    if (filters.orderStatus !== "all" && order.status !== filters.orderStatus) return false;
    if (filters.paymentStatus !== "all" && derivePaymentStatus(order) !== filters.paymentStatus) {
      return false;
    }
    if (filters.paymentMethod !== "all" && order.payment_method !== filters.paymentMethod) {
      return false;
    }
    if (filters.businessId !== "all" && order.shop_id !== filters.businessId) return false;
    if (filters.zone !== "all" && order.zone !== filters.zone) return false;
    if (filters.riderFilter === "assigned" && !order.rider_id) return false;
    if (filters.riderFilter === "unassigned" && order.rider_id) return false;
    if (
      filters.riderFilter !== "all" &&
      filters.riderFilter !== "assigned" &&
      filters.riderFilter !== "unassigned" &&
      order.rider_id !== filters.riderFilter
    ) {
      return false;
    }
    if (!query) return true;
    const customer = accounts.find((item) => item.id === order.customer_id);
    const vendor = vendors.find((item) => item.id === order.shop_id);
    const haystack = [
      order.id,
      orderNumber(order.id),
      order.checkout?.name,
      order.checkout?.phone,
      customer?.name,
      customer?.phone,
      vendor?.name,
      paymentReference(order),
      order.zone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function countActiveOrderFilters(filters: Omit<OrderFilters, "periodDays">): number {
  let count = 0;
  if (filters.orderStatus !== "all") count += 1;
  if (filters.paymentStatus !== "all") count += 1;
  if (filters.paymentMethod !== "all") count += 1;
  if (filters.businessId !== "all") count += 1;
  if (filters.zone !== "all") count += 1;
  if (filters.riderFilter !== "all") count += 1;
  if (filters.datePreset !== "period") count += 1;
  return count;
}
