import type { Order, OrderStatus } from "@/services/types";

/** The order number customers see and type, e.g. #GBT1A2B3C4D5E. */
export function orderNumber(id: string) {
  return `#GBT${/^\d{11}$/.test(id) ? id : id.slice(-10).toUpperCase()}`;
}

/**
 * Authoritative unified order number for customer, seller, admin, and rider views.
 * Always prefers the parent Checkout `parent_code` so every screen matches
 * notifications, `/track`, and `PAY-<parentCode>`.
 */
export function displayOrderNumber(order: Pick<Order, "id" | "parent_code">) {
  const code = order.parent_code?.trim();
  if (code) return code.toUpperCase().startsWith("#GBT") ? code.toUpperCase() : `#GBT${code.toUpperCase()}`;
  return orderNumber(order.id);
}

/** Resolves an order ID string against loaded orders so parentCode is always preferred. */
export function orderNumberForId(
  id: string,
  orders: ReadonlyArray<Pick<Order, "id" | "parent_code">>,
) {
  const match = orders.find((o) => o.id === id);
  return match ? displayOrderNumber(match) : orderNumber(id);
}

/** Reduces whatever a customer typed to the comparable part of an order number. */
export function normalizeOrderCode(input: string) {
  const code = input.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return code.startsWith("GBT") ? code.slice(3) : code;
}

export function matchesOrderCode(id: string, input: string) {
  const code = normalizeOrderCode(input);
  return code.length >= 6 && (/^\d{11}$/.test(id) ? id : id.slice(-10).toUpperCase()) === code;
}

export const trackingSteps = [
  "Order Placed",
  "Preparing Your Order",
  "Delivery Partner Assigned",
  "On the Way",
  "Delivered",
] as const;

type Trackable = Pick<Order, "status" | "rider_id">;

/** 0 placed · 1 preparing · 2 partner assigned · 3 on the way · 4 delivered · -1 cancelled. */
export function trackingStage(order: Trackable): number {
  if (order.status === "cancelled") return -1;
  if (order.status === "delivered") return 4;
  if (order.status === "picked_up") return 3;
  if (order.status === "placed") return 0;
  return order.rider_id ? 2 : 1;
}

export type StatusTone = "placed" | "preparing" | "assigned" | "onway" | "delivered" | "cancelled";

export function statusBadge(order: Trackable): { label: string; tone: StatusTone } {
  const stage = trackingStage(order);
  if (stage === -1) return { label: "Cancelled", tone: "cancelled" };
  return (
    [
      { label: "Order Placed", tone: "placed" },
      { label: "Preparing", tone: "preparing" },
      { label: "Partner Assigned", tone: "assigned" },
      { label: "On the Way", tone: "onway" },
      { label: "Delivered", tone: "delivered" },
    ] as const
  )[stage]!;
}

export const historyFilters = ["all", "delivered", "preparing", "on-the-way"] as const;
export type HistoryFilter = (typeof historyFilters)[number];

export function matchesHistoryFilter(order: Trackable, filter: HistoryFilter) {
  const stage = trackingStage(order);
  if (filter === "delivered") return stage === 4;
  if (filter === "on-the-way") return stage === 3;
  if (filter === "preparing") return stage >= 0 && stage <= 2;
  return true;
}

export type StatusTimes = Partial<Record<OrderStatus | "assigned", string>>;

/** When each timeline step was reached; undefined when it has not happened or was not recorded. */
export function stepTime(order: Pick<Order, "created_at" | "status_times">, step: number) {
  const times = order.status_times ?? {};
  return [order.created_at, times.accepted, times.assigned, times.picked_up, times.delivered][step];
}

/** Minutes left for an order that is on the way, never below 1. */
export function minutesRemaining(order: Pick<Order, "delivery_minutes" | "status_times">, now: number) {
  const started = order.status_times?.picked_up;
  if (!started) return order.delivery_minutes;
  const elapsed = (now - new Date(started).getTime()) / 60000;
  return Math.max(1, Math.round(order.delivery_minutes - Math.max(0, elapsed)));
}

/** Estimated share of the trip covered, for placing the rider on the map. */
export function tripProgress(order: Pick<Order, "delivery_minutes" | "status_times">, now: number) {
  const started = order.status_times?.picked_up;
  if (!started || order.delivery_minutes <= 0) return 0.12;
  const share = (now - new Date(started).getTime()) / 60000 / order.delivery_minutes;
  return Math.min(0.92, Math.max(0.08, share));
}

export function formatOrderDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${day} • ${time}`;
}

export function formatStepTime(iso: string | undefined, now: number) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const today = new Date(now).toDateString() === date.toDateString();
  return today ? `Today, ${time}` : `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}
