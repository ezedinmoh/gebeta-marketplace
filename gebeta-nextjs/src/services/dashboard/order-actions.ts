import { updateAppData } from "../app-store";
import { createId } from "../storage";
import { orderNumber } from "@/lib/order-status";
import type { Account, AppData, Order, OrderStatus } from "../types";
import type { Refund, StaffRole } from "./types";
import {
  canAssignRider,
  canRequestRefund,
  isValidOrderTransition,
  notificationPreviewForStatus,
  orderGrandTotal,
} from "./order-rules";
import type { Command } from "./actions";

function locateOrder(d: AppData, id: string | undefined): Order | undefined {
  if (!id) return undefined;
  return (
    d.orders.find((item) => item.id === id) ??
    d.demoOrders.find((item) => item.id === id) ??
    d.superAdmin.orders.find((item) => item.id === id)
  );
}

function recordAudit(
  d: AppData,
  account: Account,
  order: Order,
  title: string,
  before: string,
  after: string,
  notify?: { recipient: string; body: string },
) {
  const now = new Date().toISOString();
  const targetLogs = order.demo ? d.superAdmin.activityLogs : d.activityLogs;
  targetLogs.unshift({
    id: createId("activity"),
    accountId: account.id,
    title,
    date: now,
    demo: Boolean(order.demo),
    resource: "orders",
    before,
    after,
  });
  order.updatedAt = now;
  order.events = [
    ...(order.events ?? []),
    {
      id: createId("evt"),
      label: title,
      description: after,
      actor: account.name,
      timestamp: now,
      ...(notify ? { recipient: notify.recipient } : {}),
    },
  ];
  if (notify) {
    const targetNotifications = order.demo ? d.superAdmin.notifications : d.notifications;
    targetNotifications.unshift({
      id: createId("notif"),
      accountId: account.id,
      title: `${orderNumber(order.id)} · ${notify.recipient}`,
      body: notify.body,
      date: now,
      read: false,
      demo: Boolean(order.demo),
      kind: "update",
    });
  }
}

export function handleAdminOrderStatus(
  account: Account,
  role: StaffRole,
  orderId: string,
  nextStatus: OrderStatus,
  payload?: Record<string, string | number | boolean>,
): { message: string } {
  if (!["super_admin", "manager"].includes(role)) {
    throw new Error("Admin intervention requires a manager or super admin role.");
  }
  const reason = typeof payload?.["reason"] === "string" ? payload["reason"].trim() : "";
  const explanation =
    typeof payload?.["explanation"] === "string" ? payload["explanation"].trim() : "";

  if (nextStatus === "cancelled" && reason.length < 3) {
    throw new Error("Select a cancellation reason before cancelling this order.");
  }

  let resultMessage = "Order updated";
  updateAppData((d) => {
    const target = locateOrder(d, orderId);
    if (!target) throw new Error("Order not found.");
    if (!isValidOrderTransition(target.status, nextStatus)) {
      throw new Error(
        `A ${target.status.replaceAll("_", " ")} order cannot move to ${nextStatus.replaceAll("_", " ")}.`,
      );
    }
    const previous = target.status;
    target.status = nextStatus;
    target.status_times = { ...target.status_times, [nextStatus]: new Date().toISOString() };
    if (nextStatus === "cancelled") {
      target.cancelReason = reason;
      if (explanation) target.cancelNote = explanation;
      target.cancelledBy = account.name;
    }
    const preview = notificationPreviewForStatus(target, nextStatus);
    recordAudit(
      d,
      account,
      target,
      nextStatus === "cancelled"
        ? `Cancelled ${orderNumber(target.id)}`
        : `Updated ${orderNumber(target.id)} to ${nextStatus.replaceAll("_", " ")}`,
      `Status: ${previous}`,
      nextStatus === "cancelled"
        ? `Status: cancelled · Reason: ${reason}${explanation ? ` (${explanation})` : ""}`
        : `Status: ${nextStatus}`,
      { recipient: preview.recipient, body: preview.summary },
    );
    resultMessage =
      nextStatus === "cancelled"
        ? `${orderNumber(target.id)} cancelled (demo preview logged)`
        : `${orderNumber(target.id)} moved to ${nextStatus.replaceAll("_", " ")}`;
  });
  return { message: resultMessage };
}

export function handleAdminAssignRider(
  account: Account,
  orderId: string,
  riderId: string,
  reason = "",
): { message: string } {
  let resultMessage = "Rider assigned";
  updateAppData((d) => {
    const target = locateOrder(d, orderId);
    if (!target) throw new Error("Order not found.");
    if (!canAssignRider(target)) {
      throw new Error("Riders can only be assigned while an order is accepted, ready, or picked up.");
    }
    const allRiders = [...d.riders, ...d.superAdmin.riders];
    const rider = allRiders.find((item) => item.id === riderId && item.active);
    if (!rider) throw new Error("Choose an active rider.");
    const previousRider = allRiders.find((item) => item.id === target.rider_id)?.name ?? "Unassigned";
    const isReassign = Boolean(target.rider_id && target.rider_id !== riderId);
    if (isReassign && target.status === "picked_up" && reason.trim().length < 3) {
      throw new Error("Provide a reason when reassigning an order that is already picked up.");
    }
    target.rider_id = rider.id;
    target.assignedBy = account.id;
    target.status_times = { ...target.status_times, assigned: new Date().toISOString() };
    recordAudit(
      d,
      account,
      target,
      isReassign ? `Reassigned rider for ${orderNumber(target.id)}` : `Assigned rider to ${orderNumber(target.id)}`,
      `Rider: ${previousRider}`,
      `Rider: ${rider.name}${reason.trim() ? ` · ${reason.trim()}` : ""}`,
      {
        recipient: "Customer",
        body: `${rider.name} assigned to ${orderNumber(target.id)} (demo preview).`,
      },
    );
    resultMessage = `${rider.name} assigned to ${orderNumber(target.id)}`;
  });
  return { message: resultMessage };
}

export function handleOrderNote(account: Account, orderId: string, noteText: string): { message: string } {
  const cleaned = noteText.trim();
  if (cleaned.length < 2) throw new Error("Enter at least 2 characters for an internal note.");
  updateAppData((d) => {
    const target = locateOrder(d, orderId);
    if (!target) throw new Error("Order not found.");
    const now = new Date().toISOString();
    target.adminNote = cleaned;
    target.notes = [
      { id: createId("note"), author: account.name, text: cleaned, createdAt: now },
      ...(target.notes ?? []),
    ];
    recordAudit(
      d,
      account,
      target,
      `Added internal note to ${orderNumber(target.id)}`,
      "Internal notes",
      cleaned.slice(0, 120),
    );
  });
  return { message: "Internal note saved" };
}

export function handleOrderRefundRequest(
  account: Account,
  c: Command,
): { message: string } {
  const reason = typeof c.payload?.["reason"] === "string" ? c.payload["reason"].trim() : (c.message?.trim() ?? "");
  const explanation =
    typeof c.payload?.["explanation"] === "string" ? c.payload["explanation"].trim() : "";
  const evidence =
    typeof c.payload?.["evidence"] === "string" ? c.payload["evidence"].trim() : "";
  if (reason.length < 3) throw new Error("Select or explain a refund reason.");

  updateAppData((d) => {
    const target = locateOrder(d, c.id);
    if (!target) throw new Error("Order not found.");
    if (!canRequestRefund(target)) {
      throw new Error("Refund requests require a delivered or cancelled order.");
    }
    const existing = [...d.refunds, ...d.superAdmin.refunds].some(
      (refund) => refund.orderId === target.id && refund.status !== "rejected",
    );
    if (existing) throw new Error("A refund request already exists for this order.");
    const maxAmount = orderGrandTotal(target);
    const amount = c.amount !== undefined && Number.isFinite(c.amount) ? Math.round(c.amount) : target.subtotal;
    if (amount < 1 || amount > maxAmount) {
      throw new Error(`Refund amount must be between 1 and ${maxAmount.toLocaleString("en-US")} ETB.`);
    }
    const combinedReason = [reason, explanation, evidence ? `Evidence: ${evidence}` : ""]
      .filter(Boolean)
      .join(" · ");
    const record: Refund = {
      id: createId("refund"),
      orderId: target.id,
      shopId: target.shop_id,
      amount,
      reason: combinedReason,
      status: "requested",
      date: new Date().toISOString(),
      demo: Boolean(target.demo),
    };
    if (target.demo) d.superAdmin.refunds.unshift(record);
    else d.refunds.unshift(record);
    recordAudit(
      d,
      account,
      target,
      `Requested refund for ${orderNumber(target.id)}`,
      "No refund request",
      `${amount.toLocaleString("en-US")} ETB · ${reason}`,
      {
        recipient: "Finance team",
        body: `Refund request of ${amount.toLocaleString("en-US")} ETB for ${orderNumber(target.id)} awaiting review (demo preview).`,
      },
    );
  });
  return { message: "Refund request sent to Finance review queue (demo)" };
}

export function handleAdminReceiptReview(
  account: Account,
  orderId: string,
  approve: boolean,
): { message: string } {
  updateAppData((d) => {
    const target = locateOrder(d, orderId);
    if (!target) throw new Error("Order not found.");
    if (target.checkout?.paymentStatus !== "PENDING_VERIFICATION") {
      throw new Error("This receipt is not awaiting verification.");
    }
    const next = approve ? "PAID" : "REJECTED";
    target.checkout.paymentStatus = next;
    const payment = [...d.payments, ...d.superAdmin.payments].find((item) => item.orderId === target.id);
    if (payment) payment.status = next;
    recordAudit(
      d,
      account,
      target,
      approve ? `Approved receipt for ${orderNumber(target.id)}` : `Rejected receipt for ${orderNumber(target.id)}`,
      "Payment status: PENDING_VERIFICATION",
      `Payment status: ${next}`,
      {
        recipient: "Customer",
        body: approve
          ? `Payment receipt approved for ${orderNumber(target.id)} (demo preview).`
          : `Payment receipt rejected for ${orderNumber(target.id)} (demo preview).`,
      },
    );
  });
  return { message: approve ? "Demo receipt approved" : "Demo receipt rejected" };
}
