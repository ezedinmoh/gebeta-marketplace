import { authorized, invalidateDashboardCache } from "./repository";
import { getAppData, updateAppData } from "../app-store";
import { createId } from "../storage";
import { progressOrder, assignRider } from "../order-service";
import type { Action, Resource } from "./types";
import { gebetaApi, type ApiRefund } from "@/lib/gebeta-api";
import { ApiClientError } from "@/lib/api-client";
import type { Order, OrderStatus } from "../types";
import { executeSuperAdmin } from "./super-admin-actions";
import { superAdminOnlyResources } from "./policy";
import {
  handleAdminOrderStatus,
  handleAdminReceiptReview,
  handleOrderNote,
  handleOrderRefundRequest,
} from "./order-actions";
import { handleDeliveryCommand } from "./delivery-actions";
import { handleRiderDeliveryCommand } from "./rider-deliveries-actions";
import { handleRiderSettingsCommand } from "./rider-settings-actions";
import { handleBusinessCommand } from "./business-actions";
import { handleBusinessOwnerCommand } from "./business-owner-actions";
import { handleBusinessOrderCommand } from "./business-order-actions";
import { handleBusinessCatalogOwnerCommand } from "./business-catalog-owner-actions";
import { handleBusinessFinanceOwnerCommand } from "./business-finance-actions";
import { handleBusinessPromoOwnerCommand } from "./business-promo-owner-actions";
import { handleCatalogCommand } from "./catalog-actions";
import { handleCustomerCommand } from "./customer-actions";
import { handleTeamCommand } from "./team-actions";
import { handleFinanceCommand } from "./finance-actions";
import { handlePromotionCommand } from "./growth-actions";
import { handleSettingsCommand } from "./settings-actions";
export type Command = {
  resource: Resource;
  action: Action;
  id?: string;
  value?: string;
  name?: string;
  amount?: number;
  shopId?: string;
  message?: string;
  status?: OrderStatus;
  payload?: Record<string, string | number | boolean>;
  undo?: Command;
};
export async function execute(c: Command) {
  try {
    if (superAdminOnlyResources.includes(c.resource)) return await executeSuperAdmin(c);
    return await executeInner(c);
  } finally {
    invalidateDashboardCache();
  }
}
async function executeInner(c: Command) {
  const { account, role } = await authorized(c.resource, c.action);
  const data = getAppData();
  const shopIds = new Set(data.vendors.filter((v) => v.ownerId === account.id).map((v) => v.id));
  const checkShop = (id: string) => {
    if (role === "seller" && !shopIds.has(id))
      throw new Error("You can only manage your own business.");
  };
  if (role === "delivery" && c.resource === "deliveries" && c.value?.startsWith("rider_")) {
    return handleRiderDeliveryCommand(account, c);
  }
  const order = [...data.orders, ...data.demoOrders, ...data.superAdmin.orders].find((o) => o.id === c.id);
  if (["orders", "deliveries"].includes(c.resource)) {
    if (!order) {
      if (!c.id) throw new Error("Order not found.");
      if (c.status) {
        const reason =
          typeof c.payload?.["reason"] === "string" ? c.payload["reason"] : undefined;
        await gebetaApi.orders.transitionStatus(c.id, {
          status: c.status,
          ...(c.message ? { note: c.message } : {}),
          ...(reason ? { reason } : {}),
        });
        return { message: `Order updated to ${c.status.replace("_", " ")}` };
      }
      throw new Error("Order not found.");
    }
    checkShop(order.shop_id);
    if (
      role === "delivery" &&
      !data.riders.some((r) => r.accountId === account.id && r.id === order.rider_id)
    )
      throw new Error("This delivery is not assigned to you.");
    if (role === "seller" && c.resource === "orders") {
      return handleBusinessOrderCommand(account, shopIds, order, c);
    }
    if (c.status) {
      if (["super_admin", "manager"].includes(role)) {
        return handleAdminOrderStatus(account, role, order.id, c.status, c.payload);
      }
      if (!order.demo) await progressOrder(account.id, order.id, c.status);
      else
        updateAppData((d) => {
          const o = [...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === c.id)!;
          const valid =
            role === "delivery"
              ? (o.status === "ready" && c.status === "picked_up" && Boolean(o.rider_id)) ||
              (o.status === "picked_up" && c.status === "delivered")
              : (o.status === "placed" && ["accepted", "cancelled"].includes(c.status ?? "")) ||
              (o.status === "accepted" && c.status === "ready");
          if (!valid) throw new Error("Follow the order sequence before updating.");
          o.status = c.status!;
          o.status_times = { ...o.status_times, [c.status!]: new Date().toISOString() };
        });
    } else if (c.message) {
      return handleOrderNote(account, order.id, c.message);
    }
  } else if (c.resource === "delivery" && ["super_admin", "manager"].includes(role)) {
    const actionType =
      typeof c.payload?.["deliveryAction"] === "string"
        ? c.payload["deliveryAction"]
        : c.action === "assign"
          ? "assign"
          : "status";
    if ((actionType === "assign" || actionType === "reassign") && !order) {
      if (!c.id || !c.value?.trim()) throw new Error("Select a valid order and rider.");
      const lat = typeof c.payload?.["lat"] === "number" ? c.payload["lat"] : null;
      const lng = typeof c.payload?.["lng"] === "number" ? c.payload["lng"] : null;
      const accuracy = typeof c.payload?.["accuracy"] === "number" ? c.payload["accuracy"] : null;
      await gebetaApi.deliveries.assign({
        orderId: c.id,
        riderId: c.value.trim(),
        ...(lat !== null && lng !== null ? { lat, lng, accuracy } : {}),
      });
      return { message: "Rider assigned" };
    }
    return handleDeliveryCommand(account, c);
  } else if (c.resource === "delivery" && c.action === "assign") {
    if (!order || !c.value) throw new Error("Choose an order and rider.");
    if (!order.demo) await assignRider(account.id, order.id, c.value);
    else
      updateAppData((d) => {
        const o = [...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === c.id)!;
        if (
          !["accepted", "ready"].includes(o.status) ||
          !d.riders.some((r) => r.id === c.value && r.active && r.online)
        )
          throw new Error("Select an online rider before pickup.");
        o.rider_id = c.value!;
        o.assignedBy = account.id;
      });
  } else if (c.resource === "products") {
    if (["super_admin", "manager"].includes(role)) {
      return handleCatalogCommand(account, role, c);
    }
    return handleBusinessCatalogOwnerCommand(account, shopIds, c);
  } else if (c.resource === "businesses") {
    if (["super_admin", "manager"].includes(role)) {
      return handleBusinessCommand(account, role, c);
    }
    return handleBusinessOwnerCommand(account, shopIds, c);
  } else if (c.resource === "customers") {
    return handleCustomerCommand(account, role, c);
  } else if (c.resource === "team") {
    return handleTeamCommand(account, role, c);
  } else if (c.resource === "finance") {
    if (role === "seller" && (c.action !== "review" || !["approve", "reject"].includes(c.value ?? ""))) {
      return handleBusinessFinanceOwnerCommand(account, shopIds, c);
    }
    if (c.action === "refund") {
      // Real (server-backed) orders request refunds through the Gebeta payment API;
      // demo dataset orders keep the local demo behavior.
      if (order && !order.demo) {
        const checkoutId = await resolveCheckoutIdForOrder(order.id);
        if (!checkoutId) throw new Error("Order payment record could not be found.");
        const reason =
          typeof c.payload?.["reason"] === "string" && c.payload["reason"].trim().length >= 3
            ? c.payload["reason"].trim()
            : (c.message?.trim() ?? "");
        if (reason.length < 3) throw new Error("Select or explain a refund reason.");
        const amount =
          c.amount !== undefined && Number.isFinite(c.amount) ? Math.round(c.amount) : order.subtotal;
        const created = await gebetaApi.payments.requestRefund({ checkoutId, amount, reason });
        mirrorApiRefund(created.refund, order);
        return { message: "Refund request submitted" };
      }
      return handleOrderRefundRequest(account, c);
    } else if (c.action === "review") {
      // Payment authority is Gebeta-only: sellers may view status but never change it (rule 6).
      if (role === "seller") {
        throw new Error("Payment status is managed by Gebeta staff only.");
      }
      if (!order) {
        if (!c.id) throw new Error("Order not found.");
        const detail = await gebetaApi.orders.get(c.id);
        const payment = detail.payment;
        if (!payment) throw new Error("Payment record not found for this order.");
        await gebetaApi.payments.verify({ paymentId: payment.id, approve: c.value === "approve" });
        return { message: c.value === "approve" ? "Payment verified" : "Payment rejected" };
      }
      checkShop(order.shop_id);
      if (!order.demo) {
        const detail = await gebetaApi.orders.get(order.id);
        const payment = detail.payment;
        if (!payment) throw new Error("Payment record not found for this order.");
        await gebetaApi.payments.verify({ paymentId: payment.id, approve: c.value === "approve" });
        mirrorPaymentReview(order.id, c.value === "approve" ? "PAID" : "REJECTED");
        return { message: c.value === "approve" ? "Payment verified" : "Payment rejected" };
      }
      return handleAdminReceiptReview(account, order.id, c.value === "approve");
    } else {
      await syncRefundCommandWithApi(c, role);
      return handleFinanceCommand(account, role, c);
    }
  } else if (c.resource === "promotions") {
    if (role === "seller" && c.value?.startsWith("owner_")) {
      return handleBusinessPromoOwnerCommand(account, shopIds, c);
    }
    return handlePromotionCommand(account, role, c);
  } else if (c.resource === "support") {
    if (c.action === "create") {
      if (!c.name || !c.message || c.message.trim().length < 10)
        throw new Error("Add a subject and at least 10 characters.");
      updateAppData((d) =>
        d.supportTickets.push({
          id: createId("ticket"),
          accountId: account.id,
          shopId: [...shopIds][0] ?? "",
          subject: c.name!,
          status: "open",
          priority: "normal",
          date: new Date().toISOString(),
          demo: false,
          messages: [
            {
              id: createId("msg"),
              sender: account.name,
              body: c.message!,
              date: new Date().toISOString(),
            },
          ],
        }),
      );
    } else
      updateAppData((d) => {
        const t = [...d.supportTickets, ...d.superAdmin.supportTickets].find((t) => t.id === c.id);
        if (!t || (["seller", "delivery"].includes(role) && t.accountId !== account.id))
          throw new Error("Ticket not available.");
        if (c.value === "assign" && ["manager", "super_admin"].includes(role)) {
          t.assignedTo = c.name || account.name;
        } else if (c.value === "priority" && ["manager", "super_admin"].includes(role)) {
          t.priority = c.name === "high" || c.name === "urgent" ? c.name : "normal";
        } else if (c.value === "tags" && ["manager", "super_admin"].includes(role)) {
          t.tags = String(c.payload?.["tags"] ?? "").split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 5);
        } else if (c.value === "note" && c.message?.trim()) {
          t.messages.push({
            id: createId("msg"),
            sender: `${account.name} · Internal note`,
            body: c.message.trim(),
            date: new Date().toISOString(),
            internal: true,
          });
        } else if (c.message?.trim()) {
          t.messages.push({
            id: createId("msg"),
            sender: account.name,
            body: c.message.trim(),
            date: new Date().toISOString(),
          });
        } else if (["manager", "super_admin"].includes(role))
          t.status = t.status === "resolved" ? "open" : "resolved";
        else throw new Error("Only support staff can resolve tickets.");
      });
  } else if (c.resource === "notifications")
    updateAppData((d) => {
      d.notifications
        .filter((n) => n.accountId === account.id && (!c.id || n.id === c.id))
        .forEach((n) => {
          n.read = true;
        });
    });
  else if (c.resource === "profile" && role === "delivery" && c.value?.startsWith("rider_")) {
    return handleRiderSettingsCommand(account, c);
  } else if (c.resource === "profile")
    updateAppData((d) => {
      const r = d.riders.find((r) => r.accountId === account.id);
      if (r && c.value === "online") r.online = !r.online;
      else {
        if (!c.name || c.name.trim().length < 2) throw new Error("Enter your name.");
        d.accounts.find((a) => a.id === account.id)!.name = c.name.trim();
      }
    });
  else if (c.resource === "settings") {
    return handleSettingsCommand(account, role, c);
  }
  updateAppData((d) => {
    d.activityLogs.unshift({
      id: createId("log"),
      accountId: account.id,
      title: `${account.name}: ${c.action} ${c.resource}${c.name ? ` · ${c.name}` : ""}`,
      date: new Date().toISOString(),
      demo: false,
    });
  });
  return { message: "Changes saved" };
}


/** Resolve the parent checkout that owns a seller order, for payment/refund API calls. */
async function resolveCheckoutIdForOrder(orderId: string): Promise<string | null> {
  try {
    const result = await gebetaApi.admin.listCheckouts();
    for (const checkout of result.checkouts) {
      if ((checkout.orders ?? []).some((o: { id: string }) => o.id === orderId)) return checkout.id;
    }
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }
  return null;
}

/** Keep a local mirror of an API-created refund so finance dashboards render it immediately. */
function mirrorApiRefund(refund: ApiRefund, order: Order) {
  updateAppData((d) => {
    d.refunds.unshift({
      id: refund.id,
      orderId: refund.orderId,
      shopId: order.shop_id,
      amount: refund.amount,
      reason: refund.reason,
      status: refund.status,
      date: refund.createdAt,
      demo: false,
      ...(refund.paymentId ? { paymentId: refund.paymentId } : {}),
    });
  });
}

/** Mirror a Gebeta payment review outcome onto the local order/payment records. */
function mirrorPaymentReview(orderId: string, status: string) {
  updateAppData((d) => {
    const target = [...d.orders, ...d.demoOrders, ...d.superAdmin.orders].find((o) => o.id === orderId);
    if (target?.checkout) target.checkout.paymentStatus = status as typeof target.checkout.paymentStatus;
    const payment = [...d.payments, ...d.superAdmin.payments].find((p) => p.orderId === orderId);
    if (payment) payment.status = status;
  });
}

/** Forward Gebeta-side refund approvals/rejections to the real payment API for server-backed refunds. */
async function syncRefundCommandWithApi(c: Command, role: string) {
  if (role !== "super_admin" && role !== "manager") return;
  const status = typeof c.payload?.["status"] === "string" ? String(c.payload["status"]).toLowerCase() : "";
  if (!["approved", "successful", "rejected"].includes(status)) return;
  const data = getAppData();
  const refund = [...data.refunds, ...data.superAdmin.refunds].find((r) => r.id === c.id);
  if (!refund || refund.demo) return;
  try {
    if (status === "rejected") {
      const note = typeof c.payload?.["reviewNote"] === "string" ? c.payload["reviewNote"] : undefined;
      await gebetaApi.admin.rejectRefund(refund.id, note);
    } else {
      await gebetaApi.admin.approveRefund(refund.id);
    }
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }
}
