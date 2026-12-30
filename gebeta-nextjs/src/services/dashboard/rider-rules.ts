import type { Order, Rider, RiderAvailabilityState, RiderDocument, RiderVehicle } from "@/services/types";
import type { Review } from "./types";

export const RIDER_DOC_TYPES: ReadonlyArray<{ type: RiderDocument["type"]; label: string; mandatory: boolean }> = [
  { type: "national_id", label: "National identity document", mandatory: true },
  { type: "driving_licence", label: "Driving licence", mandatory: true },
  { type: "vehicle_registration", label: "Vehicle registration certificate", mandatory: true },
  { type: "vehicle_insurance", label: "Vehicle insurance", mandatory: false },
  { type: "profile_photo", label: "Profile photo", mandatory: true },
];

export function getRiderAccountStatus(rider: Rider): "active" | "suspended" | "pending" | "deactivated" {
  if (rider.accountStatus) return rider.accountStatus;
  return rider.active ? "active" : "deactivated";
}

export function getEffectiveRiderZones(rider: Rider): string[] {
  if (rider.zones && rider.zones.length > 0) return rider.zones;
  return rider.zone ? [rider.zone] : [];
}

export function getEffectiveRiderVehicles(rider: Rider): RiderVehicle[] {
  if (rider.vehicles && rider.vehicles.length > 0) return rider.vehicles;
  return [
    {
      id: `veh-${rider.id}-default`,
      type: "motorcycle",
      brandModel: "Standard Delivery Bike",
      plateNumber: `AA-${rider.id.slice(-4).toUpperCase()}`,
      active: true,
      verified: rider.verificationStatus !== "pending",
      addedAt: rider.createdAt ?? new Date().toISOString(),
    },
  ];
}

export function getActiveVehicle(rider: Rider): RiderVehicle | undefined {
  return getEffectiveRiderVehicles(rider).find((v) => v.active);
}

export function getEffectiveRiderDocuments(rider: Rider): RiderDocument[] {
  const existing = new Map((rider.documents ?? []).map((d) => [d.type, d]));
  const approved = rider.verificationStatus === "approved" || (!rider.verificationStatus && rider.active);
  return RIDER_DOC_TYPES.map(({ type, label }) => {
    const found = existing.get(type);
    if (found) return found;
    return {
      id: `rdoc-${rider.id}-${type}`,
      type,
      label,
      status: approved ? "verified" : "pending",
    };
  });
}

/** Dispatch eligibility strictly requires active account + all mandatory docs verified. */
export function isRiderDispatchEligible(rider: Rider): { eligible: boolean; reason?: string } {
  const acc = getRiderAccountStatus(rider);
  if (acc === "suspended") return { eligible: false, reason: "Rider account is suspended." };
  if (acc === "deactivated") return { eligible: false, reason: "Rider account is deactivated." };
  if (rider.verificationStatus === "rejected") return { eligible: false, reason: "Rider verification was rejected." };
  const docs = getEffectiveRiderDocuments(rider);
  const missingMandatory = RIDER_DOC_TYPES.filter((def) => def.mandatory).filter((def) => {
    const d = docs.find((item) => item.type === def.type);
    return !d || d.status !== "verified";
  });
  if (missingMandatory.length > 0) {
    return {
      eligible: false,
      reason: `Pending mandatory document(s): ${missingMandatory.map((m) => m.label).join(", ")}.`,
    };
  }
  return { eligible: true };
}

export function getRiderOperationalStatus(rider: Rider, orders: Order[]): RiderAvailabilityState {
  const acc = getRiderAccountStatus(rider);
  if (acc === "suspended" || acc === "deactivated") return "restricted";
  if (rider.availabilityState === "temporarily_unavailable" || rider.availabilityState === "restricted") {
    return rider.availabilityState;
  }
  const activeDeliveries = orders.filter(
    (o) => o.rider_id === rider.id && (o.status === "accepted" || o.status === "ready" || o.status === "picked_up"),
  ).length;
  if (activeDeliveries > 0) return "on_delivery";
  if (rider.availabilityState === "offline") return "offline";
  return rider.online ? "available" : "offline";
}

export function computeRiderMetrics(rider: Rider, orders: Order[], reviews: Review[]) {
  const mine = orders.filter((o) => o.rider_id === rider.id);
  const delivered = mine.filter((o) => o.status === "delivered");
  const failed = mine.filter((o) => o.deliveryStatus === "failed");
  const cancelled = mine.filter((o) => o.status === "cancelled");
  const activeCount = mine.filter(
    (o) => o.status === "accepted" || o.status === "ready" || o.status === "picked_up",
  ).length;
  const avgDurationMin = delivered.length
    ? Math.round(delivered.reduce((s, o) => s + (o.delivery_minutes || 25), 0) / delivered.length)
    : 0;
  const successRate = mine.length ? Math.round((delivered.length / mine.length) * 100) : 0;
  const riderReviews = reviews.filter((r) => r.riderId === rider.id && r.status === "published");
  const avgRating = riderReviews.length
    ? Number((riderReviews.reduce((s, r) => s + r.rating, 0) / riderReviews.length).toFixed(1))
    : 0;

  return {
    totalAssigned: mine.length,
    completed: delivered.length,
    failed: failed.length,
    cancelled: cancelled.length,
    activeCount,
    avgDurationMin,
    successRate,
    reviewCount: riderReviews.length,
    avgRating,
  };
}

export function computeRiderKpis(riders: Rider[], orders: Order[]) {
  let active = 0;
  let available = 0;
  let onDelivery = 0;
  let offline = 0;
  let pendingVerification = 0;
  let suspended = 0;
  let unverified = 0;

  for (const r of riders) {
    const acc = getRiderAccountStatus(r);
    if (acc === "active") active++;
    if (acc === "suspended") suspended++;
    const op = getRiderOperationalStatus(r, orders);
    if (op === "available") available++;
    if (op === "on_delivery") onDelivery++;
    if (op === "offline" || op === "temporarily_unavailable") offline++;
    if (r.verificationStatus === "pending") pendingVerification++;
    if (!isRiderDispatchEligible(r).eligible) unverified++;
  }
  return { total: riders.length, active, available, onDelivery, offline, pendingVerification, suspended, unverified };
}

export type RiderAttentionFlag = {
  id: string;
  riderId: string;
  riderName: string;
  reason: string;
  severity: "high" | "medium" | "low";
};

export function detectRiderAttentionFlags(riders: Rider[], orders: Order[], reviews: Review[]): RiderAttentionFlag[] {
  const flags: RiderAttentionFlag[] = [];
  for (const r of riders) {
    const m = computeRiderMetrics(r, orders, reviews);
    const docs = getEffectiveRiderDocuments(r);
    const badDocs = docs.filter((d) => d.status === "rejected" || d.status === "expired").length;
    if (badDocs > 0) flags.push({ id: `doc-${r.id}`, riderId: r.id, riderName: r.name, reason: `${badDocs} rejected/expired document(s)`, severity: "high" });
    if (m.failed >= 2) flags.push({ id: `fail-${r.id}`, riderId: r.id, riderName: r.name, reason: `${m.failed} failed delivery attempts`, severity: "high" });
    if (m.reviewCount >= 2 && m.avgRating < 3.5) flags.push({ id: `rat-${r.id}`, riderId: r.id, riderName: r.name, reason: `Low rating (★ ${m.avgRating}) — review feedback`, severity: "medium" });
    if (!isRiderDispatchEligible(r).eligible && getRiderAccountStatus(r) === "active") {
      flags.push({ id: `elig-${r.id}`, riderId: r.id, riderName: r.name, reason: "Incomplete mandatory verification", severity: "medium" });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return flags.toSorted((a, b) => rank[a.severity] - rank[b.severity]);
}

export type RiderFilters = {
  q: string;
  tab: "overview" | "all" | "verification" | "availability" | "performance" | "zones" | "restrictions";
  status: "all" | "active" | "suspended" | "pending" | "deactivated";
  availability: "all" | RiderAvailabilityState;
  zone: string;
  vehicleType: "all" | "motorcycle" | "bicycle" | "car" | "other";
};

export function defaultRiderFilters(): RiderFilters {
  return { q: "", tab: "overview", status: "all", availability: "all", zone: "all", vehicleType: "all" };
}

export function filterRiders(riders: Rider[], orders: Order[], filters: RiderFilters): Rider[] {
  const q = filters.q.trim().toLowerCase();
  return riders.filter((r) => {
    const acc = getRiderAccountStatus(r);
    const op = getRiderOperationalStatus(r, orders);
    const zones = getEffectiveRiderZones(r);
    const activeVeh = getActiveVehicle(r);
    if (filters.tab === "restrictions" && acc !== "suspended" && !(r.restrictions?.length)) return false;
    if (filters.status !== "all" && acc !== filters.status) return false;
    if (filters.availability !== "all" && op !== filters.availability) return false;
    if (filters.zone !== "all" && !zones.some((z) => z.toLowerCase() === filters.zone.toLowerCase())) return false;
    if (filters.vehicleType !== "all" && activeVeh?.type !== filters.vehicleType) return false;
    if (q) {
      const plates = getEffectiveRiderVehicles(r).map((v) => v.plateNumber).join(" ");
      const hay = [r.name, r.id, r.email, r.phone ?? "", zones.join(" "), plates].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
