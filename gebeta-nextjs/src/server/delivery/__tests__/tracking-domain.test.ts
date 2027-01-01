import { describe, expect, it } from "vitest";
import {
  calculateLocationFreshness,
  canTransitionDelivery,
  deriveAggregateCheckoutStatus,
  deriveLegacyCheckoutStatus,
  isValidCoordinatePair,
} from "../tracking-domain";

describe("tracking-domain aggregation", () => {
  it("never marks parent READY when Seller A is ready, B is accepted, and C is placed", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "ready" },
      { status: "accepted" },
      { status: "placed" },
    ]);
    expect(result.aggregateStatus).toBe("PARTIALLY_READY");
    expect(result.status).toBe("accepted");
    expect(result.status).not.toBe("ready");
    expect(result.counts.ready).toBe(1);
    expect(result.counts.accepted).toBe(1);
    expect(result.counts.placed).toBe(1);
  });

  it("never marks parent DELIVERED when Seller A is delivered and Seller B is in transit", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "delivered", deliveryStatus: "delivered" },
      { status: "picked_up", deliveryStatus: "in_transit" },
    ]);
    expect(result.aggregateStatus).toBe("PARTIALLY_DELIVERED");
    expect(result.status).toBe("picked_up");
    expect(result.status).not.toBe("delivered");
  });

  it("preserves Seller B progress when Seller A is cancelled", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "cancelled" },
      { status: "accepted" },
    ]);
    expect(result.aggregateStatus).toBe("IN_PROGRESS");
    expect(result.status).toBe("accepted");
    expect(result.hasIssue).toBe(true);
    expect(result.counts.cancelled).toBe(1);
    expect(result.counts.active).toBe(1);
  });

  it("marks parent READY_FOR_PICKUP when all active orders are ready and unassigned", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "ready" },
      { status: "ready" },
    ]);
    expect(result.aggregateStatus).toBe("READY_FOR_PICKUP");
    expect(result.status).toBe("ready");
  });

  it("marks parent DELIVERY_ASSIGNED when all active orders are ready and a rider is assigned", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "ready", deliveryStatus: "assigned", hasAssignedRider: true },
      { status: "ready", deliveryStatus: "assigned", hasAssignedRider: true },
    ]);
    expect(result.aggregateStatus).toBe("DELIVERY_ASSIGNED");
    expect(result.status).toBe("ready");
  });

  it("shows PARTIALLY_PICKED_UP when one assignment is picked up and another is assigned", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "picked_up", deliveryStatus: "picked_up", hasAssignedRider: true },
      { status: "ready", deliveryStatus: "assigned", hasAssignedRider: true },
    ]);
    expect(result.aggregateStatus).toBe("PARTIALLY_PICKED_UP");
    expect(result.status).toBe("accepted");
  });

  it("completes parent checkout once all remaining active orders are delivered", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "cancelled" },
      { status: "delivered", deliveryStatus: "delivered" },
      { status: "delivered", deliveryStatus: "delivered" },
    ]);
    expect(result.aggregateStatus).toBe("DELIVERED");
    expect(result.status).toBe("delivered");
    expect(result.hasIssue).toBe(true);
  });

  it("returns CANCELLED when every seller order is cancelled", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "cancelled" },
      { status: "cancelled" },
    ]);
    expect(result.aggregateStatus).toBe("CANCELLED");
    expect(result.status).toBe("cancelled");
    expect(result.hasIssue).toBe(true);
  });

  it("returns ACTION_REQUIRED on failed delivery without losing completed count", () => {
    const result = deriveAggregateCheckoutStatus([
      { status: "delivered", deliveryStatus: "delivered" },
      { status: "picked_up", deliveryStatus: "failed" },
    ]);
    expect(result.aggregateStatus).toBe("ACTION_REQUIRED");
    expect(result.hasIssue).toBe(true);
    expect(result.counts.failedDelivery).toBe(1);
    expect(result.counts.delivered).toBe(1);
  });

  it("keeps legacy deriveLegacyCheckoutStatus aligned", () => {
    expect(deriveLegacyCheckoutStatus(["placed", "accepted"])).toBe("placed");
    expect(deriveLegacyCheckoutStatus(["accepted", "accepted"])).toBe("accepted");
    expect(deriveLegacyCheckoutStatus(["ready", "ready"])).toBe("ready");
    expect(deriveLegacyCheckoutStatus(["picked_up", "picked_up"])).toBe("picked_up");
    expect(deriveLegacyCheckoutStatus(["delivered", "delivered"])).toBe("delivered");
    expect(deriveLegacyCheckoutStatus(["cancelled", "cancelled"])).toBe("cancelled");
  });
});

describe("tracking-domain delivery transitions & GPS", () => {
  it("validates delivery transitions", () => {
    expect(canTransitionDelivery("assigned", "accepted")).toBe(true);
    expect(canTransitionDelivery("assigned", "picked_up")).toBe(true);
    expect(canTransitionDelivery("picked_up", "in_transit")).toBe(true);
    expect(canTransitionDelivery("in_transit", "delivered")).toBe(true);
    expect(canTransitionDelivery("delivered", "assigned")).toBe(false);
    expect(canTransitionDelivery("cancelled", "picked_up")).toBe(false);
  });

  it("validates coordinate ranges", () => {
    expect(isValidCoordinatePair(9.03, 38.74)).toBe(true);
    expect(isValidCoordinatePair(-91, 38.74)).toBe(false);
    expect(isValidCoordinatePair(9.03, 181)).toBe(false);
    expect(isValidCoordinatePair(NaN, 38.74)).toBe(false);
    expect(isValidCoordinatePair(9.03, Infinity)).toBe(false);
  });

  it("computes location freshness accurately", () => {
    const now = Date.parse("2026-12-31T17:00:00.000Z");
    expect(calculateLocationFreshness(null, now)).toEqual({
      freshness: "UNAVAILABLE",
      isFresh: false,
      ageSeconds: null,
    });
    expect(calculateLocationFreshness(new Date(now - 20_000), now)).toEqual({
      freshness: "FRESH",
      isFresh: true,
      ageSeconds: 20,
    });
    expect(calculateLocationFreshness(new Date(now - 120_000), now)).toEqual({
      freshness: "DELAYED",
      isFresh: false,
      ageSeconds: 120,
    });
    expect(calculateLocationFreshness(new Date(now - 300_000), now)).toEqual({
      freshness: "STALE",
      isFresh: false,
      ageSeconds: 300,
    });
  });
});
