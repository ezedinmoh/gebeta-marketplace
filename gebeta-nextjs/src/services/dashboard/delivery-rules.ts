import type { Vendor } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import type { DeliveryLifecycleStatus, Order, Rider } from "../types";

export const MAX_RIDER_WORKLOAD = 4;
export const UNASSIGNED_WAIT_ALERT_MINUTES = 15;

export type DeliveryTab = "all" | DeliveryLifecycleStatus;

export const DELIVERY_TABS: Array<{ id: DeliveryTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "unassigned", label: "Unassigned" },
  { id: "assigned", label: "Assigned" },
  { id: "picked_up", label: "Picked up" },
  { id: "in_transit", label: "In transit" },
  { id: "delivered", label: "Delivered" },
  { id: "failed", label: "Failed" },
  { id: "cancelled", label: "Cancelled" },
];

export const DELIVERY_ISSUE_CATEGORIES = [
  "Customer unavailable",
  "Incorrect address",
  "Delayed delivery",
  "Rider unable to complete delivery",
  "Order damaged during transit",
  "Traffic / roadblock delay",
  "Other delivery issue",
] as const;

export const DELIVERY_CANCEL_REASONS = [
  "Customer requested cancellation",
  "Unable to find delivery partner",
  "Address unreachable",
  "Duplicate delivery record",
  "Business cancelled order",
  "Safety or weather interruption",
] as const;

export type DeliveryFilters = {
  tab: DeliveryTab;
  q: string;
  riderId: string;
  zone: string;
  businessId: string;
  assignment: "all" | "assigned" | "unassigned";
  delayedOnly: boolean;
  periodDays: number;
};

export const DEFAULT_DELIVERY_FILTERS: Omit<DeliveryFilters, "periodDays"> = {
  tab: "all",
  q: "",
  riderId: "all",
  zone: "all",
  businessId: "all",
  assignment: "all",
  delayedOnly: false,
};

/** Distinct delivery lifecycle status derived safely without mutating order status. */
export function resolveDeliveryStatus(order: Order): DeliveryLifecycleStatus {
  if (order.deliveryStatus) return order.deliveryStatus;
  if (order.status === "cancelled") return "cancelled";
  if (order.status === "delivered") return "delivered";
  if (order.status === "picked_up") return "in_transit";
  if (order.rider_id) return "assigned";
  return "unassigned";
}

export function deliveryId(orderId: string): string {
  const clean = orderId.replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase();
  return `DLV-${clean}`;
}

export function isEligibleForDelivery(order: Pick<Order, "status">): boolean {
  return order.status !== "placed" && order.status !== "cancelled";
}

export function riderWorkload(orders: Order[], riderId: string): number {
  return orders.filter((order) => {
    const status = resolveDeliveryStatus(order);
    return (
      order.rider_id === riderId &&
      (status === "assigned" || status === "picked_up" || status === "in_transit")
    );
  }).length;
}

export type RiderEligibility = {
  eligible: boolean;
  reason?: string;
  load: number;
  zoneMatch: boolean;
  online: boolean;
};

export function evaluateRiderEligibility(
  rider: Rider,
  order: Order,
  orders: Order[],
): RiderEligibility {
  const load = riderWorkload(orders, rider.id);
  const online = Boolean(rider.online);
  const zoneMatch = !rider.zone || rider.zone.toLowerCase() === order.zone.toLowerCase();

  if (!rider.active) {
    return { eligible: false, reason: "Rider account is inactive.", load, zoneMatch, online };
  }
  if (!online) {
    return { eligible: false, reason: "Offline riders cannot receive new assignments.", load, zoneMatch, online };
  }
  if (order.rider_id === rider.id) {
    return { eligible: false, reason: "Already assigned to this order.", load, zoneMatch, online };
  }
  if (load >= MAX_RIDER_WORKLOAD) {
    return {
      eligible: false,
      reason: `At maximum active workload (${load}/${MAX_RIDER_WORKLOAD}).`,
      load,
      zoneMatch,
      online,
    };
  }
  if (!zoneMatch) {
    return {
      eligible: false,
      reason: `Assigned to ${rider.zone ?? "another zone"} (order is in ${order.zone}).`,
      load,
      zoneMatch,
      online,
    };
  }
  return { eligible: true, load, zoneMatch, online };
}

export function isDelayedDelivery(order: Order, nowMs: number): boolean {
  const status = resolveDeliveryStatus(order);
  if (status === "delivered" || status === "cancelled") return false;
  if (order.issue) return true;
  if (order.deliveryIssues?.some((issue) => issue.status === "open")) return true;
  const startIso = order.status_times?.picked_up ?? order.status_times?.assigned ?? order.created_at;
  const elapsedMin = (nowMs - new Date(startIso).getTime()) / 60000;
  return Number.isFinite(elapsedMin) && elapsedMin > order.delivery_minutes + 15;
}

export function isWaitingTooLong(order: Order, nowMs: number): boolean {
  const status = resolveDeliveryStatus(order);
  if (status !== "unassigned" || !isEligibleForDelivery(order)) return false;
  const startIso = order.status_times?.accepted ?? order.created_at;
  const waitedMin = (nowMs - new Date(startIso).getTime()) / 60000;
  return Number.isFinite(waitedMin) && waitedMin > UNASSIGNED_WAIT_ALERT_MINUTES;
}

export function getDeliveryTabCounts(orders: Order[]): Record<DeliveryTab, number> {
  const counts: Record<DeliveryTab, number> = {
    all: orders.length,
    unassigned: 0,
    assigned: 0,
    picked_up: 0,
    in_transit: 0,
    delivered: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const order of orders) {
    counts[resolveDeliveryStatus(order)] += 1;
  }
  return counts;
}

export function filterDeliveries(
  orders: Order[],
  vendors: Vendor[],
  accounts: Array<{ id: string; name: string; phone: string }>,
  riders: Rider[],
  filters: DeliveryFilters,
  nowMs: number,
  options?: { ignoreTab?: boolean },
): Order[] {
  const query = filters.q.trim().toLowerCase();
  const cutoff = nowMs - filters.periodDays * 86400000;

  return orders.filter((order) => {
    const created = new Date(order.created_at).getTime();
    if (!Number.isNaN(created) && created < cutoff) return false;
    const status = resolveDeliveryStatus(order);
    if (!options?.ignoreTab && filters.tab !== "all" && status !== filters.tab) return false;
    if (filters.zone !== "all" && order.zone !== filters.zone) return false;
    if (filters.businessId !== "all" && order.shop_id !== filters.businessId) return false;
    if (filters.assignment === "assigned" && !order.rider_id) return false;
    if (filters.assignment === "unassigned" && order.rider_id) return false;
    if (filters.riderId !== "all" && order.rider_id !== filters.riderId) return false;
    if (filters.delayedOnly && !isDelayedDelivery(order, nowMs)) return false;
    if (!query) return true;

    const vendor = vendors.find((v) => v.id === order.shop_id);
    const customer = accounts.find((a) => a.id === order.customer_id);
    const rider = riders.find((r) => r.id === order.rider_id);
    const haystack = [
      order.id,
      orderNumber(order.id),
      deliveryId(order.id),
      order.checkout?.name,
      order.checkout?.phone,
      customer?.name,
      customer?.phone,
      rider?.name,
      rider?.email,
      vendor?.name,
      order.zone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function computeDeliveryMetrics(orders: Order[], riders: Rider[], nowMs: number) {
  const activeDeliveries = orders.filter((o) => {
    const s = resolveDeliveryStatus(o);
    return s === "unassigned" || s === "assigned" || s === "picked_up" || s === "in_transit";
  });
  const unassigned = orders.filter((o) => resolveDeliveryStatus(o) === "unassigned" && isEligibleForDelivery(o));
  const availableRiders = riders.filter((r) => r.active && r.online);
  const startOfDay = new Date(nowMs);
  startOfDay.setHours(0, 0, 0, 0);
  const deliveredToday = orders.filter(
    (o) => resolveDeliveryStatus(o) === "delivered" && new Date(o.status_times?.delivered ?? o.created_at).getTime() >= startOfDay.getTime(),
  );
  const deliveredAll = orders.filter((o) => resolveDeliveryStatus(o) === "delivered");
  const avgMinutes = deliveredAll.length
    ? Math.round(deliveredAll.reduce((sum, o) => sum + o.delivery_minutes, 0) / deliveredAll.length)
    : 0;
  const delayedCount = orders.filter((o) => isDelayedDelivery(o, nowMs)).length;
  const failedCount = orders.filter((o) => resolveDeliveryStatus(o) === "failed").length;
  const activeLoad = riders
    .filter((r) => r.active)
    .reduce((sum, r) => sum + riderWorkload(orders, r.id), 0);
  const capacity = Math.max(1, availableRiders.length * MAX_RIDER_WORKLOAD);
  const utilization = Math.min(100, Math.round((activeLoad / capacity) * 100));

  return {
    activeCount: activeDeliveries.length,
    unassignedCount: unassigned.length,
    availableRiderCount: availableRiders.length,
    deliveredTodayCount: deliveredToday.length,
    avgMinutes,
    delayedCount,
    failedCount,
    utilization,
  };
}

export function deliveryNotificationPreview(
  orderId: string,
  event:
    | "assigned"
    | "reassigned"
    | "picked_up"
    | "in_transit"
    | "delayed"
    | "failed"
    | "delivered"
    | "cancelled",
): { event: string; recipient: string; summary: string } {
  const code = orderNumber(orderId);
  switch (event) {
    case "assigned":
      return { event: "Rider assigned", recipient: "Customer and rider", summary: `Rider assigned to ${code} (demo preview).` };
    case "reassigned":
      return { event: "Rider reassigned", recipient: "Customer and new rider", summary: `Replacement rider assigned to ${code} (demo preview).` };
    case "picked_up":
      return { event: "Order picked up", recipient: "Customer", summary: `${code} collected from store (demo preview).` };
    case "in_transit":
      return { event: "Delivery started", recipient: "Customer", summary: `${code} is now in transit (demo preview).` };
    case "delayed":
      return { event: "Delivery delayed", recipient: "Customer and operations", summary: `${code} flagged delayed (demo preview).` };
    case "failed":
      return { event: "Delivery failed", recipient: "Customer and operations", summary: `Failed attempt recorded for ${code} (demo preview).` };
    case "delivered":
      return { event: "Delivery completed", recipient: "Customer and business", summary: `${code} confirmed delivered (demo preview).` };
    case "cancelled":
      return { event: "Delivery cancelled", recipient: "Customer and business", summary: `Delivery cancelled for ${code} (demo preview).` };
  }
}

export type SampleCoord = { lat: number; lng: number };

const ZONE_CENTERS: Record<string, SampleCoord> = {
  Bole: { lat: 8.9971, lng: 38.7867 },
  Kazanchis: { lat: 9.0155, lng: 38.7652 },
  Piassa: { lat: 9.0352, lng: 38.7518 },
  CMC: { lat: 9.0205, lng: 38.8421 },
  Sarbet: { lat: 8.9998, lng: 38.7422 },
};

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 10000;
  }
  return hash / 10000;
}

export function zoneCenter(zone: string): SampleCoord {
  return ZONE_CENTERS[zone] ?? { lat: 9.0108, lng: 38.7613 };
}

/** Deterministic simulated coordinates inside Addis Ababa zones (never live GPS). */
export function sampleCoordsForEntity(id: string, zone: string, spread = 0.014): SampleCoord {
  const center = zoneCenter(zone);
  const dx = (hashSeed(`${id}-lat`) - 0.5) * spread;
  const dy = (hashSeed(`${id}-lng`) - 0.5) * spread * 1.2;
  return {
    lat: Number((center.lat + dx).toFixed(5)),
    lng: Number((center.lng + dy).toFixed(5)),
  };
}
