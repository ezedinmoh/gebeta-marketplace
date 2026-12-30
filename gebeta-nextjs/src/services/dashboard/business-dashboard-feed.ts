import { orderNumber } from "@/lib/order-status";
import type { Order } from "../types";
import { fromSantim, normalizeRefundStatus, toSantim } from "./finance-rules";
import type { ActivityLog, GrowthBroadcast, Notification, Refund, Review } from "./types";

export type BusinessActivityItem = {
  id: string;
  kind: "order" | "cancelled" | "branch" | "review" | "payout" | "refund" | "product" | "announcement";
  priority: "high" | "normal" | "low";
  title: string;
  detail: string;
  timestamp: string;
  href: string;
  demo: boolean;
};

const PRIORITY_RANK: Record<BusinessActivityItem["priority"], number> = { high: 0, normal: 1, low: 2 };

function sales(order: Order): number {
  return fromSantim(Math.max(0, toSantim(order.subtotal) - toSantim(order.discount ?? 0)));
}

export function buildBusinessActivityFeed(input: {
  orders: Order[];
  refunds: Refund[];
  reviews: Review[];
  lastPayout: { amount: number; date: string; period: string; demo: boolean } | null;
  notifications: Notification[];
  activityLogs: ActivityLog[];
  announcements: GrowthBroadcast[];
}): BusinessActivityItem[] {
  const { orders, refunds, reviews, lastPayout, notifications, activityLogs, announcements } = input;
  const feed: BusinessActivityItem[] = [];

  for (const o of orders.toSorted((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)) {
    const isNew = o.status === "placed";
    const isCancelled = o.status === "cancelled";
    feed.push({
      id: `ord-${o.id}`,
      kind: isCancelled ? "cancelled" : "order",
      priority: isNew || isCancelled ? "high" : "normal",
      title: isCancelled ? `${orderNumber(o.id)} cancelled` : `Order ${orderNumber(o.id)} · ${o.status.replaceAll("_", " ")}`,
      detail: `${o.items[0]?.name ?? "Order"} · ${sales(o).toLocaleString("en-US")} ETB`,
      timestamp: o.updatedAt ?? o.created_at,
      href: `/dashboard/orders/${o.id}`,
      demo: Boolean(o.demo),
    });
  }

  for (const r of refunds.toSorted((a, b) => (b.updatedAt ?? b.date).localeCompare(a.updatedAt ?? a.date)).slice(0, 2)) {
    const refStatus = normalizeRefundStatus(r.status);
    feed.push({
      id: `ref-${r.id}`,
      kind: "refund",
      priority: refStatus === "pending" || refStatus === "under_review" ? "high" : "normal",
      title: `Refund ${refStatus} · ${r.amount.toLocaleString("en-US")} ETB`,
      detail: r.reason,
      timestamp: r.updatedAt ?? r.date,
      href: "/dashboard/finance/refunds",
      demo: Boolean(r.demo),
    });
  }

  for (const r of reviews.slice(0, 2)) {
    feed.push({
      id: `rev-${r.id}`,
      kind: "review",
      priority: r.rating <= 2 ? "high" : "normal",
      title: `New ${r.rating}★ customer review`,
      detail: r.comment.slice(0, 80),
      timestamp: r.date,
      href: "/dashboard/customers",
      demo: Boolean(r.demo),
    });
  }

  if (lastPayout) {
    feed.push({
      id: `pay-${lastPayout.period}`,
      kind: "payout",
      priority: "normal",
      title: `Payout settled (${lastPayout.period})`,
      detail: `${lastPayout.amount.toLocaleString("en-US")} ETB · manual monthly settlement`,
      timestamp: lastPayout.date.length <= 10 ? `${lastPayout.date}T00:00:00.000Z` : lastPayout.date,
      href: "/dashboard/finance/settlements",
      demo: lastPayout.demo,
    });
  }

  for (const n of notifications.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 2)) {
    feed.push({
      id: `notif-${n.id}`,
      kind: "branch",
      priority: n.read ? "low" : "normal",
      title: n.title,
      detail: n.body,
      timestamp: n.date,
      href: "/dashboard/notifications",
      demo: Boolean(n.demo),
    });
  }

  for (const log of activityLogs.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 2)) {
    const lower = log.title.toLowerCase();
    const kind: BusinessActivityItem["kind"] = lower.includes("product") || lower.includes("menu")
      ? "product"
      : lower.includes("branch") || lower.includes("open") || lower.includes("close")
        ? "branch"
        : "order";
    feed.push({
      id: `act-${log.id}`,
      kind,
      priority: "low",
      title: log.title,
      detail: log.after ?? "Logged locally",
      timestamp: log.date,
      href: kind === "product" ? "/dashboard/products" : "/dashboard/businesses",
      demo: Boolean(log.demo),
    });
  }

  for (const b of announcements.slice(0, 2)) {
    feed.push({
      id: `ann-${b.id}`,
      kind: "announcement",
      priority: "low",
      title: `Gebeta: ${b.title}`,
      detail: b.body.slice(0, 90),
      timestamp: b.sentAt ?? b.createdAt,
      href: "/dashboard/notifications",
      demo: true,
    });
  }

  return feed
    .toSorted((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.timestamp.localeCompare(a.timestamp))
    .slice(0, 10);
}
