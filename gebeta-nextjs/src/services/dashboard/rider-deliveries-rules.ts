import type { Order, Rider } from "../types";
import { getEffectiveRiderZones, isRiderDispatchEligible } from "./rider-rules";

export type RiderDeliveryTab = "available" | "active" | "completed" | "failed" | "tracking";
export type RiderAssignmentMethod = "self_assigned" | "automatic" | "dispatcher";
export type RiderDeliverySort = "newest" | "oldest" | "nearest" | "status";

export const RIDER_ISSUE_CATEGORIES = [
  "Customer unreachable",
  "Customer unavailable",
  "Incorrect delivery address",
  "Customer location mismatch",
  "Business not ready",
  "Business closed",
  "Order unavailable",
  "Vehicle problem",
  "Accident or emergency",
  "Other issue",
] as const;

export const RIDER_QUICK_REPLIES = [
  "I'm on my way.",
  "I've arrived at the pickup location.",
  "Your order has been picked up.",
  "I'm approaching your location.",
  "Please share a nearby landmark.",
  "I'm having difficulty finding your address.",
  "Please come outside to receive your order.",
] as const;

/**
 * Deterministic simulated distance (km) between rider zone and target zone.
 * Always labeled as simulated until real device GPS / routing backend is connected.
 */
export function computeSimulatedDistanceKm(orderId: string, riderZones: string[], targetZone: string): number {
  let hash = 0;
  for (let i = 0; i < orderId.length; i += 1) {
    hash = (hash * 31 + orderId.charCodeAt(i)) % 1000;
  }
  const sameZone = riderZones.some((z) => z.toLowerCase() === targetZone.toLowerCase());
  const base = sameZone ? 0.6 : 3.2;
  const spread = sameZone ? 1.8 : 4.6;
  return Math.round((base + (hash / 1000) * spread) * 10) / 10;
}

export function getDeliveryAssignmentMethod(order: Order): RiderAssignmentMethod {
  if (order.assignedBy === "self") return "self_assigned";
  if (order.assignedBy === "auto" || order.assignedBy === "system") return "automatic";
  const first = order.assignmentHistory?.[0];
  if (first?.assignedBy === "self") return "self_assigned";
  if (first?.assignedBy === "auto" || first?.assignedBy === "system") return "automatic";
  return "dispatcher";
}

export function filterAvailableDeliveries(
  orders: Order[],
  rider: Rider,
  searchRadiusKm: number,
) {
  const zones = getEffectiveRiderZones(rider);
  const eligible = isRiderDispatchEligible(rider).eligible;
  if (!eligible || !rider.online) return [];

  return orders
    .filter((o) => !o.rider_id && o.status === "ready")
    .map((order) => ({
      order,
      pickupDistanceKm: computeSimulatedDistanceKm(order.id, zones, order.zone),
      deliveryDistanceKm: computeSimulatedDistanceKm(`${order.id}-drop`, [order.zone], order.zone),
      withinZone: zones.length === 0 || zones.some((z) => z.toLowerCase() === order.zone.toLowerCase()),
    }))
    .filter((item) => item.pickupDistanceKm <= searchRadiusKm && item.withinZone)
    .toSorted((a, b) => a.pickupDistanceKm - b.pickupDistanceKm);
}

export function formatProofReference(orderId: string, timestamp: string): string {
  const code = orderId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
  const day = timestamp.slice(0, 10).replaceAll("-", "");
  return `POD-${day}-${code}`;
}

export function buildAssistantSuggestions(order: Order, vendorName: string) {
  const items = order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ");
  const instructions = order.checkout?.location?.address || order.adminNote?.trim() || "No special delivery note provided.";
  const suggestedReply =
    order.status === "ready" || order.status === "accepted"
      ? "I've arrived at the pickup location."
      : order.status === "picked_up"
        ? "Your order has been picked up."
        : "I'm on my way.";
  return {
    summary: `Order #${order.id.slice(-6).toUpperCase()} from ${vendorName}: ${items}. Destination: ${order.address} (${order.zone}). Note: ${instructions}`,
    suggestedReply,
    guidance:
      order.status === "ready"
        ? "Verify item count at pickup, then confirm pickup before leaving the business."
        : "If you cannot reach the customer, send a quick reply or report a delivery issue instead of cancelling.",
  };
}

export function extractChatMessages(order: Order) {
  return (order.notes ?? [])
    .filter((n) => n.text.startsWith("[Chat] ") || n.text.startsWith("[Customer] "))
    .map((n) => {
      const fromCustomer = n.text.startsWith("[Customer] ");
      return {
        id: n.id,
        sender: fromCustomer ? "customer" : "rider",
        author: n.author,
        text: n.text.replace(/^\[(Chat|Customer)\]\s*/, ""),
        createdAt: n.createdAt,
      };
    });
}
