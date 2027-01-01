export type OrderStatus = "placed" | "accepted" | "ready" | "picked_up" | "delivered" | "cancelled";

export type DeliveryStatus =
  | "unassigned"
  | "assigned"
  | "accepted"
  | "picked_up"
  | "in_transit"
  | "arriving"
  | "delivered"
  | "failed"
  | "returned"
  | "cancelled";

export type ItemFulfillmentStatus =
  | "pending"
  | "preparing"
  | "packing"
  | "ready"
  | "unavailable"
  | "cancelled";

export type AggregateTrackingStatus =
  | "PLACED"
  | "AWAITING_SELLERS"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "PARTIALLY_READY"
  | "READY_FOR_PICKUP"
  | "DELIVERY_ASSIGNED"
  | "PARTIALLY_PICKED_UP"
  | "IN_TRANSIT"
  | "PARTIALLY_DELIVERED"
  | "DELIVERED"
  | "ACTION_REQUIRED"
  | "CANCELLED";

export type LocationFreshness = "FRESH" | "DELAYED" | "STALE" | "UNAVAILABLE";

export const LOCATION_FRESH_MS = 60_000;
export const LOCATION_DELAYED_MS = 180_000;
export const MAX_PING_RATE_MS = 2_000;

export const ALLOWED_DELIVERY_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  unassigned: ["assigned", "cancelled"],
  assigned: ["accepted", "picked_up", "cancelled"],
  accepted: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "arriving", "delivered", "failed"],
  in_transit: ["arriving", "delivered", "failed"],
  arriving: ["delivered", "failed"],
  delivered: [],
  failed: ["returned", "assigned"],
  returned: [],
  cancelled: [],
};

export const TERMINAL_DELIVERY_STATUSES: ReadonlySet<string> = new Set([
  "delivered",
  "returned",
  "cancelled",
]);

export function canTransitionDelivery(from: string, to: DeliveryStatus): boolean {
  const allowed = ALLOWED_DELIVERY_TRANSITIONS[from as DeliveryStatus];
  return Boolean(allowed && allowed.includes(to));
}

export function validateCoordinates(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function calculateLocationFreshness(
  timestamp: Date | string | null | undefined,
  nowMs: number = Date.now(),
): { freshness: LocationFreshness; isFresh: boolean; ageSeconds: number | null } {
  if (!timestamp) {
    return { freshness: "UNAVAILABLE", isFresh: false, ageSeconds: null };
  }
  const date = typeof timestamp === "string" ? new Date(timestamp) : timestamp;
  const timeMs = date.getTime();
  if (!Number.isFinite(timeMs)) {
    return { freshness: "UNAVAILABLE", isFresh: false, ageSeconds: null };
  }
  const ageMs = Math.max(0, nowMs - timeMs);
  const ageSeconds = Math.floor(ageMs / 1000);
  if (ageMs <= LOCATION_FRESH_MS) {
    return { freshness: "FRESH", isFresh: true, ageSeconds };
  }
  if (ageMs <= LOCATION_DELAYED_MS) {
    return { freshness: "DELAYED", isFresh: false, ageSeconds };
  }
  return { freshness: "STALE", isFresh: false, ageSeconds };
}

export interface AggregatableSellerOrder {
  status: string;
  deliveryStatus?: string | null;
  requiresDelivery?: boolean;
  hasAssignedRider?: boolean;
}

export interface AggregateCheckoutResult {
  status: OrderStatus;
  aggregateStatus: AggregateTrackingStatus;
  label: string;
  summary: string;
  hasIssue: boolean;
  counts: {
    total: number;
    active: number;
    placed: number;
    accepted: number;
    ready: number;
    pickedUp: number;
    delivered: number;
    cancelled: number;
    failedDelivery: number;
    assignedDelivery: number;
  };
}

/**
 * Deterministic parent checkout status aggregator.
 * Guarantees a parent checkout is NEVER shown as fully READY or DELIVERED
 * while any active seller order or delivery assignment remains incomplete.
 */
export function deriveAggregateCheckoutStatus(
  orders: readonly AggregatableSellerOrder[],
): AggregateCheckoutResult {
  const counts = {
    total: orders.length,
    active: 0,
    placed: 0,
    accepted: 0,
    ready: 0,
    pickedUp: 0,
    delivered: 0,
    cancelled: 0,
    failedDelivery: 0,
    assignedDelivery: 0,
  };

  if (orders.length === 0) {
    return {
      status: "placed",
      aggregateStatus: "PLACED",
      label: "Order placed",
      summary: "Waiting for sellers to confirm your order.",
      hasIssue: false,
      counts,
    };
  }

  for (const order of orders) {
    const s = order.status;
    const d = order.deliveryStatus ?? null;
    if (s === "cancelled") {
      counts.cancelled += 1;
      continue;
    }
    counts.active += 1;
    if (d === "failed" || d === "returned") {
      counts.failedDelivery += 1;
    }
    if (
      order.hasAssignedRider ||
      (d && d !== "unassigned" && d !== "cancelled" && d !== "failed" && d !== "returned")
    ) {
      counts.assignedDelivery += 1;
    }
    if (s === "delivered" || d === "delivered") {
      counts.delivered += 1;
    } else if (s === "picked_up" || d === "picked_up" || d === "in_transit" || d === "arriving") {
      counts.pickedUp += 1;
    } else if (s === "ready") {
      counts.ready += 1;
    } else if (s === "accepted") {
      counts.accepted += 1;
    } else {
      counts.placed += 1;
    }
  }

  // All seller orders cancelled
  if (counts.active === 0) {
    return {
      status: "cancelled",
      aggregateStatus: "CANCELLED",
      label: "Cancelled",
      summary: "All seller orders in this checkout were cancelled.",
      hasIssue: true,
      counts,
    };
  }

  // Delivery failure requires attention while preserving remaining progress
  if (counts.failedDelivery > 0) {
    const legacyStatus: OrderStatus =
      counts.delivered > 0 || counts.pickedUp > 0
        ? "picked_up"
        : counts.ready > 0
          ? "ready"
          : counts.accepted > 0
            ? "accepted"
            : "placed";
    return {
      status: legacyStatus,
      aggregateStatus: "ACTION_REQUIRED",
      label: "Action required",
      summary:
        counts.delivered > 0
          ? `${counts.delivered} of ${counts.active} active deliveries completed; ${counts.failedDelivery} need attention.`
          : `${counts.failedDelivery} delivery assignment${counts.failedDelivery === 1 ? "" : "s"} need attention.`,
      hasIssue: true,
      counts,
    };
  }

  const hasCancelled = counts.cancelled > 0;
  const cancelledSuffix = hasCancelled
    ? ` (${counts.cancelled} cancelled)`
    : "";

  // Every active seller order is delivered
  if (counts.delivered === counts.active) {
    return {
      status: "delivered",
      aggregateStatus: "DELIVERED",
      label: hasCancelled ? "Delivered (partial cancellation)" : "Delivered",
      summary: hasCancelled
        ? `All remaining active seller orders have been delivered${cancelledSuffix}.`
        : "All seller orders have been delivered.",
      hasIssue: hasCancelled,
      counts,
    };
  }

  // Some active delivered, others still in progress
  if (counts.delivered > 0) {
    return {
      status: "picked_up",
      aggregateStatus: "PARTIALLY_DELIVERED",
      label: "Partially delivered",
      summary: `${counts.delivered} of ${counts.active} active seller orders delivered${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // All active picked up / in transit
  if (counts.pickedUp === counts.active) {
    return {
      status: "picked_up",
      aggregateStatus: "IN_TRANSIT",
      label: "In transit",
      summary: `All active seller orders are on the way to you${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // Some active picked up, others still waiting
  if (counts.pickedUp > 0) {
    return {
      status: "accepted",
      aggregateStatus: "PARTIALLY_PICKED_UP",
      label: "Partially picked up",
      summary: `${counts.pickedUp} of ${counts.active} active seller orders picked up${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // All active ready for pickup (or delivery assigned)
  if (counts.ready === counts.active) {
    if (counts.assignedDelivery > 0) {
      return {
        status: "ready",
        aggregateStatus: "DELIVERY_ASSIGNED",
        label: "Delivery assigned",
        summary: `Orders are ready and a delivery partner is assigned${cancelledSuffix}.`,
        hasIssue: hasCancelled,
        counts,
      };
    }
    return {
      status: "ready",
      aggregateStatus: "READY_FOR_PICKUP",
      label: "Ready for pickup",
      summary: `All active seller orders are ready for collection${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // Some active ready, others not yet ready
  if (counts.ready > 0) {
    return {
      status: "accepted",
      aggregateStatus: "PARTIALLY_READY",
      label: "Partially ready",
      summary: `${counts.ready} of ${counts.active} active seller orders ready${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // All active accepted (being prepared)
  if (counts.accepted === counts.active) {
    return {
      status: "accepted",
      aggregateStatus: "IN_PROGRESS",
      label: "Preparing",
      summary: `Sellers are preparing your order${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  // Some accepted, some still awaiting seller confirmation
  if (counts.accepted > 0 && counts.placed > 0) {
    return {
      status: "placed",
      aggregateStatus: "AWAITING_SELLERS",
      label: "Awaiting sellers",
      summary: `${counts.accepted} accepted, ${counts.placed} awaiting seller confirmation${cancelledSuffix}.`,
      hasIssue: hasCancelled,
      counts,
    };
  }

  return {
    status: "placed",
    aggregateStatus: "PLACED",
    label: "Order placed",
    summary: `Waiting for seller confirmation${cancelledSuffix}.`,
    hasIssue: hasCancelled,
    counts,
  };
}

/** Backwards-compatible helper returning only the legacy internal Checkout.status enum value. */
export function deriveLegacyCheckoutStatus(statuses: readonly string[]): OrderStatus {
  return deriveAggregateCheckoutStatus(statuses.map((status) => ({ status }))).status;
}

// ---------------------------------------------------------------------------
// Shared API Tracking DTOs (consumed by both Next.js and Flutter)
// ---------------------------------------------------------------------------

export interface TrackedLocationDTO {
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  recordedAt: string | null;
  receivedAt: string;
  freshness: LocationFreshness;
  isFresh: boolean;
  ageSeconds: number | null;
}

export interface TrackedDeliveryAssignmentDTO {
  id: string;
  orderId: string;
  status: string;
  assignedAt: string;
  acceptedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  failureReason: string | null;
  rider: {
    id: string;
    name: string;
    phone?: string | null;
  };
  latestLocation: TrackedLocationDTO | null;
}

export interface TrackedItemSummaryDTO {
  id: string;
  productId: string;
  name: string;
  image: string | null;
  size: string | null;
  quantity: number;
  unitPrice: number;
  finalPrice: number;
  fulfillmentStatus: string;
}

export interface TrackedSellerOrderDTO {
  id: string;
  businessId: string;
  businessName: string;
  businessAddress: string | null;
  pickupLocation: { lat: number; lng: number } | null;
  status: string;
  deliveryMinutes: number;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  cancelReason: string | null;
  cancelledBy: string | null;
  createdAt: string;
  updatedAt: string;
  items: TrackedItemSummaryDTO[];
  deliveryAssignment: TrackedDeliveryAssignmentDTO | null;
  statusEvents: Array<{
    id: string;
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}

export interface CheckoutTrackingSnapshotDTO {
  checkoutId: string;
  parentCode: string;
  orderNumber: string;
  status: OrderStatus;
  aggregateStatus: AggregateTrackingStatus;
  statusLabel: string;
  statusSummary: string;
  hasIssue: boolean;
  counts: AggregateCheckoutResult["counts"];
  payment: {
    status: string;
    method: string;
    provider: string | null;
    amount: number | null;
    reference: string | null;
  };
  destination: {
    address: string;
    zone: string;
    location: { lat: number; lng: number } | null;
  };
  totals: {
    subtotal: number;
    deliveryFee: number;
    discount: number;
    serviceFee: number;
    total: number;
  };
  estimatedDeliveryMinutes: number;
  createdAt: string;
  updatedAt: string;
  sellerOrders: TrackedSellerOrderDTO[];
  events: Array<{
    id: string;
    orderId: string;
    businessName: string;
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}
