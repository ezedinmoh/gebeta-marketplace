import { getAppData, updateAppData } from "../app-store";
import { createId } from "../storage";
import type { Account, Order, Rider } from "../types";
import type { Command } from "./actions";
import {
  RIDER_ISSUE_CATEGORIES,
  computeSimulatedDistanceKm,
  formatProofReference,
} from "./rider-deliveries-rules";
import { getEffectiveRiderZones, isRiderDispatchEligible } from "./rider-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function findRiderByAccount(accountId: string, d: ReturnType<typeof getAppData>): Rider | undefined {
  return [...d.riders, ...d.superAdmin.riders].find((r) => r.accountId === accountId);
}

function findOrderMutable(d: ReturnType<typeof getAppData>, id?: string): Order | undefined {
  if (!id) return undefined;
  return [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === id);
}

export function handleRiderDeliveryCommand(account: Account, c: Command): { message: string } {
  const mode = c.value ?? "";
  const payload = c.payload ?? {};
  const now = new Date().toISOString();

  if (mode === "rider_gps_toggle") {
    const enabled = Boolean(payload["enabled"]);
    updateAppData((d) => {
      const rider = findRiderByAccount(account.id, d);
      if (!rider) throw new Error("Rider profile not found.");
      rider.history = [
        {
          id: createId("rh"),
          action: enabled ? "Live GPS sharing ON (simulated)" : "Live GPS sharing PAUSED (simulated)",
          actor: account.name,
          timestamp: now,
        },
        ...(rider.history ?? []),
      ].slice(0, 60);
    });
    return {
      message: enabled
        ? "Live GPS sharing enabled for active deliveries (simulated demo)."
        : "Live GPS sharing paused. Customer tracking is paused; active deliveries continue.",
    };
  }

  const snapshot = getAppData();
  const riderCheck = findRiderByAccount(account.id, snapshot);
  if (!riderCheck) throw new Error("Rider profile not found.");

  const cfg = snapshot.platformSettings?.configValues ?? {};
  const rawMax = Number(cfg["delivery.maxActivePerRider"]);
  const maxActive = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 3;
  const rawRadius = Number(cfg["delivery.searchRadiusKm"]);
  const searchRadiusKm = Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 10;

  if (mode === "rider_claim") {
    if (!c.id) throw new Error("Select a delivery order to claim.");
    const elig = isRiderDispatchEligible(riderCheck);
    if (!elig.eligible) throw new Error(elig.reason ?? "You are not eligible to claim deliveries.");
    if (!riderCheck.online) throw new Error("Go online before self-assigning a delivery.");

    let message = "";
    updateAppData((d) => {
      const rider = findRiderByAccount(account.id, d);
      const order = findOrderMutable(d, c.id);
      if (!rider || !order) throw new Error("Order not found.");
      if (order.rider_id) {
        throw new Error("This delivery has already been assigned.");
      }
      if (order.status !== "ready") {
        throw new Error("Only orders marked Ready for Pickup can be self-assigned.");
      }
      const activeCount = [...d.orders, ...d.superAdmin.orders].filter(
        (o) =>
          o.rider_id === rider.id &&
          ["accepted", "ready", "picked_up"].includes(o.status),
      ).length;
      if (activeCount >= maxActive) {
        throw new Error(`Active delivery limit reached (${activeCount}/${maxActive}). Complete a delivery first.`);
      }
      const zones = getEffectiveRiderZones(rider);
      const inZone = zones.length === 0 || zones.some((z) => z.toLowerCase() === order.zone.toLowerCase());
      if (!inZone) {
        throw new Error(`Order zone (${order.zone}) is outside your authorized delivery zone(s).`);
      }
      const distKm = computeSimulatedDistanceKm(order.id, zones, order.zone);
      if (distKm > searchRadiusKm) {
        throw new Error(`Order is ${distKm} km away (outside configured ${searchRadiusKm} km radius).`);
      }

      order.rider_id = rider.id;
      order.assignedBy = "self";
      order.deliveryStatus = "assigned";
      order.assignmentHistory = [
        {
          id: createId("asg"),
          riderId: rider.id,
          riderName: rider.name,
          reason: "Self-assigned by rider",
          assignedBy: "self",
          timestamp: now,
        },
        ...(order.assignmentHistory ?? []),
      ];
      order.events = [
        {
          id: createId("tl"),
          label: "Rider self-assigned",
          description: `${rider.name} claimed this ready order (${distKm} km est., simulated).`,
          actor: rider.name,
          timestamp: now,
          recipient: "Customer",
        },
        ...(order.events ?? []),
      ];
      message = `Assigned #${order.id.slice(-6).toUpperCase()} to you.`;
    });
    return { message };
  }

  // All remaining commands require ownership of the delivery.
  if (!c.id) throw new Error("Delivery order ID is required.");
  let out = "";

  updateAppData((d) => {
    const rider = findRiderByAccount(account.id, d);
    const order = findOrderMutable(d, c.id);
    if (!rider || !order) throw new Error("Delivery not found.");
    if (order.rider_id !== rider.id) {
      throw new Error("This delivery is not assigned to you.");
    }

    if (mode === "rider_pickup") {
      if (order.status !== "ready" && order.status !== "accepted") {
        throw new Error("Only assigned or ready orders can be confirmed as picked up.");
      }
      order.status = "picked_up";
      order.deliveryStatus = "picked_up";
      order.status_times = { ...order.status_times, picked_up: now };
      order.events = [
        {
          id: createId("tl"),
          label: "Order picked up",
          description: `${rider.name} confirmed pickup from the business.`,
          actor: rider.name,
          timestamp: now,
          recipient: "Customer",
        },
        ...(order.events ?? []),
      ];
      out = `Pickup confirmed for #${order.id.slice(-6).toUpperCase()}.`;
      return;
    }

    if (mode === "rider_transit") {
      if (order.status !== "picked_up") {
        throw new Error("Confirm pickup before starting transit.");
      }
      order.deliveryStatus = "in_transit";
      order.events = [
        {
          id: createId("tl"),
          label: "In transit",
          description: `${rider.name} is on the way to the customer.`,
          actor: rider.name,
          timestamp: now,
          recipient: "Customer",
        },
        ...(order.events ?? []),
      ];
      out = `Marked #${order.id.slice(-6).toUpperCase()} as in transit.`;
      return;
    }

    if (mode === "rider_deliver") {
      if (order.status !== "picked_up") {
        throw new Error("Confirm pickup before marking delivery completed.");
      }
      if (!payload["confirmed"]) {
        throw new Error("Confirm handover before completing this delivery.");
      }
      const podNote = str(payload["proofNote"]);
      const podRef = formatProofReference(order.id, now);
      order.status = "delivered";
      order.deliveryStatus = "delivered";
      order.status_times = { ...order.status_times, delivered: now };
      order.events = [
        {
          id: createId("tl"),
          label: "Delivery completed",
          description: `Confirmed by ${rider.name}. Proof ref: ${podRef}${podNote ? ` · ${podNote}` : ""}`,
          actor: rider.name,
          timestamp: now,
          recipient: "Customer",
        },
        ...(order.events ?? []),
      ];
      out = `Delivered #${order.id.slice(-6).toUpperCase()} · Ref ${podRef}`;
      return;
    }

    if (mode === "rider_report_issue") {
      const category = str(payload["category"]);
      const detail = str(payload["detail"] ?? c.message);
      if (!RIDER_ISSUE_CATEGORIES.some((cat) => cat === category)) {
        throw new Error("Select a valid delivery issue category.");
      }
      if (detail.length < 5) {
        throw new Error("Provide a short explanation of the delivery problem.");
      }
      // Important rule: reporting an issue does NOT cancel the customer order or approve a refund.
      order.deliveryStatus = "failed";
      order.issue = `${category}: ${detail}`;
      order.deliveryIssues = [
        {
          id: createId("iss"),
          category,
          description: detail,
          reportedBy: rider.name,
          timestamp: now,
          status: "open",
        },
        ...(order.deliveryIssues ?? []),
      ];
      order.events = [
        {
          id: createId("tl"),
          label: "Delivery issue reported",
          description: `${category} — ${detail} (awaiting platform resolution; order not cancelled).`,
          actor: rider.name,
          timestamp: now,
          recipient: "Operations",
        },
        ...(order.events ?? []),
      ];
      out = `Issue reported for #${order.id.slice(-6).toUpperCase()} · awaiting Gebeta review.`;
      return;
    }

    if (mode === "rider_chat") {
      const text = str(c.message ?? payload["text"]);
      if (!text) throw new Error("Enter a message before sending.");
      order.notes = [
        ...(order.notes ?? []),
        { id: createId("chat"), author: rider.name, text: `[Chat] ${text}`, createdAt: now },
      ];
      out = "Message sent (demo in-app chat).";
      return;
    }

    throw new Error("Unsupported delivery partner action.");
  });

  return { message: out };
}
