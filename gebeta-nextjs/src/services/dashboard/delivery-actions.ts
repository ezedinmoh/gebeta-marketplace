import { updateAppData } from "../app-store";
import { createId } from "../storage";
import { orderNumber } from "@/lib/order-status";
import type { Account, AppData, DeliveryLifecycleStatus, Order } from "../types";
import type { Command } from "./actions";
import {
  deliveryNotificationPreview,
  evaluateRiderEligibility,
  isEligibleForDelivery,
  resolveDeliveryStatus,
} from "./delivery-rules";

function locateOrder(d: AppData, id: string | undefined): Order | undefined {
  if (!id) return undefined;
  return (
    d.orders.find((item) => item.id === id) ??
    d.demoOrders.find((item) => item.id === id) ??
    d.superAdmin.orders.find((item) => item.id === id)
  );
}

function logDeliveryAudit(
  d: AppData,
  account: Account,
  order: Order,
  title: string,
  before: string,
  after: string,
  notify?: { recipient: string; summary: string },
) {
  const now = new Date().toISOString();
  const logs = order.demo ? d.superAdmin.activityLogs : d.activityLogs;
  logs.unshift({
    id: createId("activity"),
    accountId: account.id,
    title,
    date: now,
    demo: Boolean(order.demo),
    resource: "delivery",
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
    const notifications = order.demo ? d.superAdmin.notifications : d.notifications;
    notifications.unshift({
      id: createId("notif"),
      accountId: account.id,
      title: `${orderNumber(order.id)} · ${notify.recipient}`,
      body: notify.summary,
      date: now,
      read: false,
      demo: Boolean(order.demo),
      kind: "update",
    });
  }
}

export function handleDeliveryCommand(account: Account, c: Command): { message: string } {
  const actionType =
    typeof c.payload?.["deliveryAction"] === "string"
      ? c.payload["deliveryAction"]
      : c.action === "assign"
        ? "assign"
        : "status";

  if (actionType === "assign" || actionType === "reassign") {
    const riderId = c.value?.trim() ?? "";
    const reason = typeof c.payload?.["reason"] === "string" ? c.payload["reason"].trim() : "";
    let msg = "Rider assigned";
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      if (!isEligibleForDelivery(target)) {
        throw new Error("Only accepted, ready, or active orders can enter delivery dispatch.");
      }
      const allOrders = [...d.orders, ...d.superAdmin.orders];
      const allRiders = [...d.riders, ...d.superAdmin.riders];
      const rider = allRiders.find((r) => r.id === riderId);
      if (!rider) throw new Error("Select a valid rider.");
      const check = evaluateRiderEligibility(rider, target, allOrders);
      if (!check.eligible) {
        throw new Error(check.reason ?? "This rider is not eligible for assignment.");
      }
      const isReassign = Boolean(target.rider_id);
      if (isReassign && reason.length < 3) {
        throw new Error("Provide a reason for reassigning this delivery.");
      }
      const previousRider = allRiders.find((r) => r.id === target.rider_id);
      const now = new Date().toISOString();
      target.assignmentHistory = [
        ...(target.assignmentHistory ?? []),
        {
          id: createId("assign"),
          riderId: rider.id,
          riderName: rider.name,
          ...(previousRider
            ? { previousRiderId: previousRider.id, previousRiderName: previousRider.name }
            : {}),
          ...(reason ? { reason } : {}),
          assignedBy: account.name,
          timestamp: now,
        },
      ];
      target.rider_id = rider.id;
      target.assignedBy = account.id;
      target.deliveryStatus =
        resolveDeliveryStatus(target) === "in_transit"
          ? "in_transit"
          : resolveDeliveryStatus(target) === "picked_up"
            ? "picked_up"
            : "assigned";
      target.status_times = { ...target.status_times, assigned: now };
      const preview = deliveryNotificationPreview(
        target.id,
        isReassign ? "reassigned" : "assigned",
      );
      logDeliveryAudit(
        d,
        account,
        target,
        isReassign
          ? `Reassigned ${orderNumber(target.id)}`
          : `Assigned ${orderNumber(target.id)}`,
        `Rider: ${previousRider?.name ?? "Unassigned"}`,
        `Rider: ${rider.name}${reason ? ` · ${reason}` : ""}`,
        preview,
      );
      msg = isReassign
        ? `Reassigned ${orderNumber(target.id)} to ${rider.name} (history preserved)`
        : `${rider.name} assigned to ${orderNumber(target.id)}`;
    });
    return { message: msg };
  }

  if (actionType === "issue") {
    const category =
      typeof c.payload?.["category"] === "string" ? c.payload["category"].trim() : "";
    const description =
      typeof c.payload?.["description"] === "string" ? c.payload["description"].trim() : "";
    const evidence =
      typeof c.payload?.["evidence"] === "string" ? c.payload["evidence"].trim() : "";
    const markFailed = Boolean(c.payload?.["markFailed"]);
    if (!category || description.length < 4) {
      throw new Error("Choose an issue category and enter a short description.");
    }
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      const now = new Date().toISOString();
      target.deliveryIssues = [
        {
          id: createId("issue"),
          category,
          description,
          ...(evidence ? { evidence } : {}),
          status: "open",
          reportedBy: account.name,
          timestamp: now,
        },
        ...(target.deliveryIssues ?? []),
      ];
      target.issue = `${category}: ${description}`;
      if (markFailed && !["delivered", "cancelled"].includes(resolveDeliveryStatus(target))) {
        target.deliveryStatus = "failed";
        target.deliveryFailedReason = `${category} · ${description}`;
      }
      const preview = deliveryNotificationPreview(
        target.id,
        markFailed ? "failed" : "delayed",
      );
      logDeliveryAudit(
        d,
        account,
        target,
        markFailed
          ? `Marked failed attempt · ${orderNumber(target.id)}`
          : `Reported issue · ${orderNumber(target.id)}`,
        `Issue queue`,
        `${category}: ${description}${markFailed ? " (order kept open for retry)" : ""}`,
        preview,
      );
    });
    return {
      message: markFailed
        ? "Failed delivery attempt recorded — order remains open for retry"
        : "Delivery issue recorded (demo)",
    };
  }

  if (actionType === "resolve_issue") {
    const issueId = typeof c.payload?.["issueId"] === "string" ? c.payload["issueId"] : "";
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      const issue = target.deliveryIssues?.find((item) => item.id === issueId);
      if (issue) issue.status = "resolved";
      const stillOpen = target.deliveryIssues?.some((item) => item.status === "open");
      if (!stillOpen) delete target.issue;
      logDeliveryAudit(
        d,
        account,
        target,
        `Resolved delivery issue · ${orderNumber(target.id)}`,
        issue?.category ?? "Open issue",
        "Resolved",
      );
    });
    return { message: "Delivery issue marked resolved" };
  }

  if (actionType === "retry") {
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      if (resolveDeliveryStatus(target) !== "failed") {
        throw new Error("Only failed delivery attempts can be retried.");
      }
      target.deliveryStatus = target.rider_id ? "assigned" : "unassigned";
      delete target.deliveryFailedReason;
      logDeliveryAudit(
        d,
        account,
        target,
        `Retrying delivery · ${orderNumber(target.id)}`,
        "Delivery status: failed",
        `Delivery status: ${target.deliveryStatus}`,
      );
    });
    return { message: "Delivery returned to dispatch queue for retry" };
  }

  if (actionType === "note") {
    const text = c.message?.trim() ?? "";
    if (text.length < 2) throw new Error("Enter at least 2 characters for the note.");
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      const now = new Date().toISOString();
      target.deliveryNotes = [
        { id: createId("dnote"), author: account.name, text, createdAt: now },
        ...(target.deliveryNotes ?? []),
      ];
      logDeliveryAudit(
        d,
        account,
        target,
        `Added delivery note · ${orderNumber(target.id)}`,
        "Delivery notes",
        text.slice(0, 120),
      );
    });
    return { message: "Delivery note saved" };
  }

  if (actionType === "cancel") {
    const reason = typeof c.payload?.["reason"] === "string" ? c.payload["reason"].trim() : "";
    const explanation =
      typeof c.payload?.["explanation"] === "string" ? c.payload["explanation"].trim() : "";
    if (reason.length < 3) throw new Error("Choose a cancellation reason.");
    updateAppData((d) => {
      const target = locateOrder(d, c.id);
      if (!target) throw new Error("Delivery record not found.");
      const current = resolveDeliveryStatus(target);
      if (current === "delivered" || current === "cancelled") {
        throw new Error("Completed or cancelled deliveries cannot be cancelled.");
      }
      const now = new Date().toISOString();
      target.deliveryStatus = "cancelled";
      target.status = "cancelled";
      target.cancelReason = reason;
      if (explanation) target.cancelNote = explanation;
      target.cancelledBy = account.name;
      target.status_times = { ...target.status_times, cancelled: now };
      const preview = deliveryNotificationPreview(target.id, "cancelled");
      logDeliveryAudit(
        d,
        account,
        target,
        `Cancelled delivery · ${orderNumber(target.id)}`,
        `Delivery status: ${current}`,
        `Cancelled (synced with order) · ${reason}`,
        preview,
      );
    });
    return { message: "Delivery and order cancelled (demo preview logged)" };
  }

  // Permitted status progression / correction (picked_up, in_transit, delivered)
  const rawNext = c.value;
  const next: DeliveryLifecycleStatus | null =
    rawNext === "picked_up" || rawNext === "in_transit" || rawNext === "delivered"
      ? rawNext
      : null;
  if (!next) throw new Error("Unsupported delivery status transition.");
  updateAppData((d) => {
    const target = locateOrder(d, c.id);
    if (!target) throw new Error("Delivery record not found.");
    const current = resolveDeliveryStatus(target);
    if (current === "cancelled" || target.status === "cancelled") {
      throw new Error("Cancelled orders cannot be marked delivered or progressed.");
    }
    if (!target.rider_id) {
      throw new Error("Assign a rider before progressing this delivery.");
    }
    const now = new Date().toISOString();
    target.deliveryStatus = next;
    if (next === "picked_up" || next === "in_transit") {
      target.status = "picked_up";
      target.status_times = { ...target.status_times, picked_up: target.status_times?.picked_up ?? now };
    } else if (next === "delivered") {
      target.status = "delivered";
      target.status_times = { ...target.status_times, delivered: now };
    }
    const preview = deliveryNotificationPreview(target.id, next);
    logDeliveryAudit(
      d,
      account,
      target,
      `Delivery ${next.replaceAll("_", " ")} · ${orderNumber(target.id)}`,
      `Delivery status: ${current}`,
      `Delivery status: ${next}`,
      preview,
    );
  });
  return { message: `Delivery marked ${next.replaceAll("_", " ")}` };
}
