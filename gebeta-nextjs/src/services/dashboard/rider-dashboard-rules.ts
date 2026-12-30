import type { Vendor } from "@/lib/catalog";
import type { Order, Rider } from "../types";
import type { Notification, Review } from "./types";
import {
  getActiveVehicle,
  getEffectiveRiderZones,
  getRiderAccountStatus,
  isRiderDispatchEligible,
} from "./rider-rules";

export type RiderDatePreset = "today" | "7d" | "30d" | "this_month";
export type RiderAssignmentMode = "manual" | "automatic";
export type RiderDashboardStatus = "available" | "unavailable" | "on_delivery" | "suspended";

export type RiderDashboardInput = {
  rider: Rider;
  orders: Order[];
  vendors: Vendor[];
  reviews: Review[];
  notifications: Notification[];
  datePreset: RiderDatePreset;
  assignmentMode?: RiderAssignmentMode;
  maxActiveDeliveries?: number;
  nowMs: number;
};

const DAY_MS = 86_400_000;

function getPeriodStart(preset: RiderDatePreset, nowMs: number): number {
  const d = new Date(nowMs);
  if (preset === "today") {
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  if (preset === "7d") return nowMs - 7 * DAY_MS;
  if (preset === "this_month") {
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  }
  return nowMs - 30 * DAY_MS;
}

export function getRiderDashboardStatus(
  rider: Rider,
  activeCount: number,
): { status: RiderDashboardStatus; canGoOnline: boolean; reason?: string } {
  const acc = getRiderAccountStatus(rider);
  if (acc === "suspended" || acc === "deactivated" || rider.availabilityState === "restricted") {
    return { status: "suspended", canGoOnline: false, reason: "Your account is currently restricted by Gebeta Admin." };
  }
  const eligible = isRiderDispatchEligible(rider);
  if (!eligible.eligible) {
    return {
      status: activeCount > 0 ? "on_delivery" : "unavailable",
      canGoOnline: false,
      ...(eligible.reason ? { reason: eligible.reason } : {}),
    };
  }
  if (activeCount > 0) {
    return { status: "on_delivery", canGoOnline: true };
  }
  return { status: rider.online ? "available" : "unavailable", canGoOnline: true };
}

export function getNextDeliveryAction(order: Order): { label: string; nextStatus: "picked_up" | "delivered" | null } {
  if (order.status === "ready" || order.status === "accepted") {
    return { label: "Confirm Pickup", nextStatus: "picked_up" };
  }
  if (order.status === "picked_up") {
    return { label: "Confirm Delivery", nextStatus: "delivered" };
  }
  return { label: "View Details", nextStatus: null };
}

export function computeRiderDashboard(input: RiderDashboardInput) {
  const {
    rider,
    orders,
    vendors,
    reviews,
    notifications,
    datePreset,
    assignmentMode = "manual",
    maxActiveDeliveries = 3,
    nowMs,
  } = input;

  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const periodStart = getPeriodStart(datePreset, nowMs);

  // Strictly only this rider's own assignments & deliveries
  const myOrders = orders
    .filter((o) => o.rider_id === rider.id)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at));

  const periodOrders = myOrders.filter((o) => {
    const t = new Date(o.created_at).getTime();
    return Number.isFinite(t) && t >= periodStart && t <= nowMs;
  });

  const activeDeliveries = myOrders.filter(
    (o) =>
      o.status === "accepted" ||
      o.status === "ready" ||
      o.status === "picked_up",
  );

  // New assignments requiring acceptance (only in manual mode when order is newly placed/unstarted)
  const newAssignments =
    assignmentMode === "manual"
      ? myOrders.filter((o) => o.status === "placed" || (o.deliveryStatus === "assigned" && o.status === "ready" && !o.status_times?.picked_up))
      : [];

  const completedPeriod = periodOrders.filter((o) => o.status === "delivered");
  const failedPeriod = periodOrders.filter((o) => o.deliveryStatus === "failed");
  const cancelledPeriod = periodOrders.filter((o) => o.status === "cancelled");

  const avgDeliveryMinutes = completedPeriod.length
    ? Math.round(completedPeriod.reduce((s, o) => s + (o.delivery_minutes || 25), 0) / completedPeriod.length)
    : 0;

  const riderReviews = reviews.filter((r) => r.riderId === rider.id && r.status === "published");
  const avgRating = riderReviews.length
    ? Math.round((riderReviews.reduce((s, r) => s + r.rating, 0) / riderReviews.length) * 10) / 10
    : 0;

  const successDenom = completedPeriod.length + failedPeriod.length;
  const successRate = successDenom ? Math.round((completedPeriod.length / successDenom) * 100) : periodOrders.length ? Math.round((completedPeriod.length / periodOrders.length) * 100) : 0;

  const availabilityInfo = getRiderDashboardStatus(rider, activeDeliveries.length);
  const lastChangedAt = rider.history?.[0]?.timestamp ?? rider.createdAt ?? new Date(nowMs).toISOString();

  const recentActivity = myOrders
    .filter((o) => o.status === "delivered" || o.status === "cancelled" || o.deliveryStatus === "failed")
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      vendorName: vendorById.get(o.shop_id)?.name ?? o.shop_id,
      address: o.address,
      status: o.deliveryStatus === "failed" ? "failed" : o.status,
      durationMin: o.delivery_minutes || 25,
      createdAt: o.created_at,
      ...(o.issue ? { issue: o.issue } : {}),
    }));

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return {
    availability: {
      ...availabilityInfo,
      online: Boolean(rider.online),
      lastChangedAt,
      activeCount: activeDeliveries.length,
      maxActiveDeliveries,
    },
    assignmentMode,
    vehicle: getActiveVehicle(rider),
    zones: getEffectiveRiderZones(rider),
    verificationStatus: rider.verificationStatus ?? (rider.active ? "approved" : "pending"),
    kpis: {
      completed: completedPeriod.length,
      active: activeDeliveries.length,
      avgRating,
      avgDeliveryMinutes,
      totalAssignments: periodOrders.length,
      acceptedAssignments: periodOrders.filter((o) => o.status !== "cancelled").length,
      rejectedAssignments: cancelledPeriod.length,
      failedDeliveries: failedPeriod.length,
      successRate,
    },
    newAssignments: newAssignments.map((o) => ({
      order: o,
      vendorName: vendorById.get(o.shop_id)?.name ?? o.shop_id,
      pickupAddress: vendorById.get(o.shop_id)?.location ?? "Pickup location",
      mode: assignmentMode,
    })),
    activeDeliveries: activeDeliveries.map((o) => ({
      order: o,
      vendorName: vendorById.get(o.shop_id)?.name ?? o.shop_id,
      pickupAddress: vendorById.get(o.shop_id)?.location ?? "Pickup location",
      nextAction: getNextDeliveryAction(o),
    })),
    recentActivity,
    notifications: notifications.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    unreadNotifications,
  };
}
