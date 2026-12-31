import { orderNumber } from "@/lib/order-status";
import { gebetaApi } from "@/lib/gebeta-api";
import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, Order, OrderStatus } from "../types";
import type { Command } from "./actions";
import { canOwnerTransitionOrder } from "./business-order-rules";

/**
 * Security-hardened order mutations for Business Owners (Task 17).
 * Enforces:
 *  - Own business scope only.
 *  - Permitted business-side transitions only: placed -> accepted|cancelled, accepted -> ready|cancelled.
 *  - Blocks rider dispatch, picked_up, delivered, refund approval, and editing completed/cancelled orders.
 *  - Requires a reason when rejecting or cancelling an order and records audit history.
 *  - Syncs non-demo orders with the shared backend via /api/v1/orders/:id/status before mirroring locally.
 */
export async function handleBusinessOrderCommand(
  account: Account,
  shopIds: Set<string>,
  order: Order,
  c: Command,
): Promise<{ message: string }> {
  if (!shopIds.has(order.shop_id)) {
    throw new Error("You can only manage your own business orders.");
  }

  // Internal note (business-side operational note)
  if (!c.status && c.message !== undefined) {
    const cleaned = c.message.trim();
    if (cleaned.length < 2) throw new Error("Enter at least 2 characters for an internal note.");
    updateAppData((d) => {
      const target = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === order.id);
      if (!target) throw new Error("Order not found.");
      const now = new Date().toISOString();
      target.adminNote = cleaned;
      target.notes = [
        { id: createId("note"), author: `${account.name} (Business Owner)`, text: cleaned, createdAt: now },
        ...(target.notes ?? []),
      ];
      target.events = [
        ...(target.events ?? []),
        { id: createId("evt"), label: "Added operational note", description: cleaned.slice(0, 100), actor: `${account.name} (Business Owner)`, timestamp: now },
      ];
      target.updatedAt = now;
    });
    return { message: "Operational note saved locally (demo)" };
  }

  const nextStatus: OrderStatus | undefined = c.status;
  if (!nextStatus) throw new Error("Select a permitted order action.");

  if (nextStatus === "picked_up" || nextStatus === "delivered") {
    throw new Error("Delivery pickup and completion are managed by Gebeta delivery operations, not Business Owners.");
  }
  if (!canOwnerTransitionOrder(order.status, nextStatus)) {
    throw new Error(`A ${order.status.replaceAll("_", " ")} order cannot move to ${nextStatus.replaceAll("_", " ")} by the Business Owner.`);
  }

  const reason = typeof c.payload?.["reason"] === "string" ? c.payload["reason"].trim() : "";
  const explanation = typeof c.payload?.["explanation"] === "string" ? c.payload["explanation"].trim() : "";
  if (nextStatus === "cancelled" && reason.length < 3) {
    throw new Error("Provide a reason before rejecting or cancelling this order.");
  }

  let syncedWithBackend = false;
  if (!order.demo) {
    await gebetaApi.orders.transitionStatus(order.id, {
      status: nextStatus,
      ...(reason ? { reason } : {}),
      ...(explanation ? { note: explanation } : {}),
    });
    syncedWithBackend = true;
  }

  let message = "Order updated";
  updateAppData((d) => {
    const target = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === order.id);
    if (!target) throw new Error("Order not found.");
    const now = new Date().toISOString();
    const prev = target.status;
    target.status = nextStatus;
    target.status_times = { ...target.status_times, [nextStatus]: now };
    target.updatedAt = now;

    const actor = `${account.name} (Business Owner)`;
    if (nextStatus === "cancelled") {
      target.cancelReason = reason;
      if (explanation) target.cancelNote = explanation;
      target.cancelledBy = actor;
    }

    const label =
      nextStatus === "cancelled"
        ? prev === "placed"
          ? `Rejected ${orderNumber(target.id)}`
          : `Cancelled ${orderNumber(target.id)}`
        : nextStatus === "accepted"
          ? `Accepted ${orderNumber(target.id)}`
          : `Marked ${orderNumber(target.id)} ready for pickup`;

    target.events = [
      ...(target.events ?? []),
      {
        id: createId("evt"),
        label,
        description: nextStatus === "cancelled" ? `Reason: ${reason}${explanation ? ` (${explanation})` : ""}` : `${prev} → ${nextStatus}`,
        actor,
        timestamp: now,
      },
    ];
    d.activityLogs.unshift({
      id: createId("log"),
      accountId: account.id,
      title: `${actor}: ${label}`,
      resource: "orders",
      before: prev,
      after: nextStatus === "cancelled" ? `${nextStatus} (${reason})` : nextStatus,
      date: now,
      demo: Boolean(target.demo),
    });
    message = syncedWithBackend ? label : `${label} (demo)`;
  });
  return { message };
}
