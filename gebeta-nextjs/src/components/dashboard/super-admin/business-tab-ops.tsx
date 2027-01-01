"use client";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "@/lib/navigation";
import { ArrowRight, MapPinned, MessageSquare, Star } from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import {
  canCancelOrder,
  deriveDeliveryStatus,
  derivePaymentStatus,
  nextActionLabel,
  nextOrderStatus,
  orderGrandTotal,
} from "@/services/dashboard/order-rules";
import { resolveDeliveryStatus } from "@/services/dashboard/delivery-rules";
import { getEffectiveBranches } from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, OrderStatus } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import { ActionMenu } from "./controls";
import { DataTable } from "./data-table";
import { AddNoteModal, CancelOrderModal } from "./order-dialogs";
import { dateLabel } from "./page-utils";
import { EmptyState, InlineNotice, RelativeTime, SectionPanel, Status } from "./ui";

export function BusinessOrdersTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const navigate = useNavigate();
  const mutation = useDashboardMutation();
  const orders = useMemo(
    () => data.orders.filter((o) => o.shop_id === vendor.id),
    [data.orders, vendor.id],
  );
  const branches = useMemo(() => getEffectiveBranches(vendor), [vendor]);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [noteOrder, setNoteOrder] = useState<Order | null>(null);
  const [filter, setFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");

  const branchNameFor = (o: Order) =>
    branches.find((b) => b.zone.toLowerCase() === o.zone.toLowerCase())?.name ?? branches[0]?.name ?? o.zone;

  const visible = useMemo(
    () =>
      orders.filter((o) => {
        if (filter !== "all" && o.status !== filter) return false;
        if (branchFilter !== "all" && branchNameFor(o) !== branchFilter) return false;
        return true;
      }),
    [orders, filter, branchFilter],
  );

  async function advance(order: Order, next: OrderStatus) {
    await mutation.mutateAsync({
      resource: "orders",
      action: "update",
      id: order.id,
      status: next,
    });
  }

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Total orders</span><strong>{orders.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>New (placed)</span><strong>{orders.filter((o) => o.status === "placed").length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Preparing</span><strong>{orders.filter((o) => o.status === "accepted").length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Ready</span><strong>{orders.filter((o) => o.status === "ready").length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Delivered</span><strong>{orders.filter((o) => o.status === "delivered").length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Cancelled</span><strong>{orders.filter((o) => o.status === "cancelled").length}</strong></div>
      </div>

      <SectionPanel
        title="Business orders"
        description="Reuses the Orders module lifecycle rules and actions."
        action={
          <div className="gd-sa-badge-row">
            <select aria-label="Filter branch" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="all">All branches</option>
              {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
            <select aria-label="Filter order status" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="placed">Placed</option>
              <option value="accepted">Preparing</option>
              <option value="ready">Ready</option>
              <option value="picked_up">On the way</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <Link className="gd-text-btn" to="/dashboard/orders">Orders workspace <ArrowRight size={13} /></Link>
          </div>
        }
      >
        <DataTable
          rows={visible}
          viewKey={`biz-orders-${vendor.id}`}
          getId={(o) => o.id}
          onRowClick={(o) => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } })}
          columns={[
            { id: "id", label: "Order", sortValue: (o) => o.id, render: (o) => <strong>{displayOrderNumber(o)}</strong> },
            { id: "branch", label: "Branch", render: (o) => branchNameFor(o) },
            { id: "date", label: "Date", sortValue: (o) => o.created_at, render: (o) => <RelativeTime date={o.created_at} /> },
            {
              id: "customer",
              label: "Customer",
              render: (o) => data.accounts.find((a) => a.id === o.customer_id)?.name ?? o.checkout?.name ?? "Customer",
            },
            { id: "items", label: "Items", align: "right", render: (o) => o.items.reduce((s, i) => s + i.quantity, 0) },
            { id: "total", label: "Total", align: "right", sortValue: (o) => orderGrandTotal(o), render: (o) => <strong>{formatPrice(orderGrandTotal(o))}</strong> },
            { id: "payment", label: "Payment", render: (o) => <Status domain="payment" value={derivePaymentStatus(o)} /> },
            { id: "delivery", label: "Delivery", render: (o) => <Status domain="delivery" value={deriveDeliveryStatus(o)} /> },
            { id: "status", label: "Order status", render: (o) => <Status domain="order" value={o.status} /> },
            {
              id: "actions",
              label: "Actions",
              render: (o) => {
                const next = nextOrderStatus(o.status);
                return (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ActionMenu
                      label={`Actions for ${displayOrderNumber(o)}`}
                      items={[
                        { id: "view", label: "View order details", onSelect: () => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } }) },
                        ...(next ? [{ id: "advance", label: nextActionLabel(o.status) ?? `Mark ${next}`, onSelect: () => void advance(o, next) }] : []),
                        { id: "note", label: "Add internal note", onSelect: () => setNoteOrder(o) },
                        ...(canCancelOrder(o)
                          ? [{ id: "cancel", label: "Cancel order", destructive: true, onSelect: () => setCancelOrder(o) }]
                          : []),
                      ]}
                    />
                  </div>
                );
              },
            },
          ]}
        />
      </SectionPanel>

      {cancelOrder && (
        <CancelOrderModal
          count={1}
          subjectLabel={displayOrderNumber(cancelOrder)}
          pending={mutation.isPending}
          onClose={() => setCancelOrder(null)}
          onConfirm={(reason, explanation) => {
            void mutation
              .mutateAsync({
                resource: "orders",
                action: "update",
                id: cancelOrder.id,
                status: "cancelled",
                payload: { reason, explanation },
              })
              .then(() => setCancelOrder(null));
          }}
        />
      )}
      {noteOrder && (
        <AddNoteModal
          orderLabel={displayOrderNumber(noteOrder)}
          pending={mutation.isPending}
          onClose={() => setNoteOrder(null)}
          onConfirm={(text) => {
            void mutation
              .mutateAsync({
                resource: "orders",
                action: "update",
                id: noteOrder.id,
                message: text,
              })
              .then(() => setNoteOrder(null));
          }}
        />
      )}
    </div>
  );
}

export function BusinessDeliveryTab({
  vendor,
  data,
  nowMs,
}: {
  vendor: Vendor;
  data: DashboardData;
  nowMs: number;
}) {
  const orders = useMemo(
    () => data.orders.filter((o) => o.shop_id === vendor.id),
    [data.orders, vendor.id],
  );
  const branches = useMemo(() => getEffectiveBranches(vendor), [vendor]);
  const branchPickupFor = (o: Order) =>
    branches.find((b) => b.zone.toLowerCase() === o.zone.toLowerCase())?.name ?? branches[0]?.name ?? vendor.location;
  const delivered = orders.filter((o) => resolveDeliveryStatus(o) === "delivered");
  const failed = orders.filter((o) => resolveDeliveryStatus(o) === "failed");
  const cancelled = orders.filter((o) => resolveDeliveryStatus(o) === "cancelled");
  const active = orders.filter((o) => {
    const s = resolveDeliveryStatus(o);
    return s === "unassigned" || s === "assigned" || s === "picked_up" || s === "in_transit";
  });
  const delayed = active.filter((o) => (nowMs - new Date(o.created_at).getTime()) / 60000 > (o.delivery_minutes || 35) + 15);
  const avgDeliveryMin = delivered.length
    ? Math.round(delivered.reduce((s, o) => s + (o.delivery_minutes || 25), 0) / delivered.length)
    : 0;
  const riderIds = [...new Set(orders.map((o) => o.rider_id).filter((id): id is string => Boolean(id)))];
  const riders = data.riders.filter((r) => riderIds.includes(r.id));

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Total deliveries</span><strong>{orders.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Active</span><strong>{active.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Delivered</span><strong>{delivered.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Failed</span><strong>{failed.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Cancelled</span><strong>{cancelled.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Delayed</span><strong>{delayed.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Avg. delivery time</span><strong>{avgDeliveryMin} min</strong></div>
        <div className="gd-sa-mini-stat"><span>Assigned riders</span><strong>{riders.length}</strong></div>
      </div>

      <InlineNotice tone="info">
        Rider assignment, reassignment, and live dispatch controls live in the Delivery module so operations stay centralized.
      </InlineNotice>

      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Recent delivery history"
          action={
            <div className="gd-sa-badge-row">
              <Link className="gd-text-btn" to="/dashboard/delivery">Dispatch <ArrowRight size={13} /></Link>
              <Link className="gd-text-btn" to="/dashboard/delivery/map"><MapPinned size={13} /> Map</Link>
            </div>
          }
        >
          {orders.slice(0, 10).map((o) => {
            const rider = o.rider_id ? data.riders.find((r) => r.id === o.rider_id) : undefined;
            return (
              <Link className="gd-sa-rank-row" to="/dashboard/orders/$id" params={{ id: o.id }} key={o.id}>
                <div>
                  <strong>{displayOrderNumber(o)}</strong>
                  <small>Pickup: {branchPickupFor(o)} · {rider ? rider.name : "Unassigned"} · {o.zone}</small>
                </div>
                <Status domain="delivery" value={resolveDeliveryStatus(o)} />
                <b>{o.delivery_minutes}m</b>
              </Link>
            );
          })}
          {!orders.length && <EmptyState compact title="No deliveries yet" text="Deliveries for this business will appear here." />}
        </SectionPanel>

        <SectionPanel title="Assigned riders">
          {riders.map((r) => (
            <div className="gd-sa-rank-row" key={r.id}>
              <div>
                <strong>{r.name}</strong>
                <small>{r.zone ?? "Addis Ababa"} · {r.email}</small>
              </div>
              <Status domain="delivery" value={r.online ? "online" : "offline"} />
            </div>
          ))}
          {!riders.length && <EmptyState compact title="No riders assigned yet" text="Riders appear once deliveries are dispatched." />}
        </SectionPanel>
      </div>
    </div>
  );
}

export function BusinessReviewsSupportTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const reviews = useMemo(
    () => (data.superAdmin?.reviews ?? []).filter((r) => r.businessId === vendor.id),
    [data.superAdmin?.reviews, vendor.id],
  );
  const tickets = useMemo(
    () => data.supportTickets.filter((t) => t.shopId === vendor.id),
    [data.supportTickets, vendor.id],
  );
  const avg = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : String(vendor.rating);

  const dist = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((r) => r.rating === stars).length,
  }));
  const maxDist = Math.max(1, ...dist.map((d) => d.count));

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-2">
        <SectionPanel
          title={`Customer reviews (${reviews.length})`}
          description="Original customer records are preserved; admins never silently alter or delete feedback."
          action={<Link className="gd-text-btn" to="/dashboard/reviews">All reviews <ArrowRight size={13} /></Link>}
        >
          <div className="gd-sa-mini-grid cols-2 gd-sa-spacer-xs">
            <div className="gd-sa-mini-stat"><span>Average rating</span><strong><Star size={13} fill="currentColor" aria-hidden="true" /> {avg}</strong></div>
            <div className="gd-sa-mini-stat"><span>Flagged / low</span><strong>{reviews.filter((r) => r.status === "flagged").length} / {reviews.filter((r) => r.rating <= 2).length}</strong></div>
          </div>
          <div className="gd-sa-status-bars gd-sa-spacer-xs">
            {dist.map((row) => (
              <div className="gd-sa-status-bar-row" key={row.stars}>
                <span>{row.stars} ★</span>
                <div className="gd-sa-status-track">
                  <i style={{ width: `${Math.round((row.count / maxDist) * 100)}%` }} />
                </div>
                <b>{row.count}</b>
              </div>
            ))}
          </div>
          <div className="gd-sa-event-list gd-sa-spacer-sm">
            {reviews.slice(0, 8).map((r) => (
              <div className="gd-sa-event-item" key={r.id}>
                <div className="gd-sa-badge-row">
                  <strong>{"★".repeat(r.rating)}</strong>
                  <Status domain="content" value={r.status} />
                </div>
                <p>{r.comment}</p>
                <small>{dateLabel(r.date)}</small>
              </div>
            ))}
            {!reviews.length && <EmptyState compact title="No reviews yet" text="Customer ratings for this business will appear here." />}
          </div>
        </SectionPanel>

        <SectionPanel
          title={`Support & complaints (${tickets.length})`}
          action={<Link className="gd-text-btn" to="/dashboard/support">Support queue <ArrowRight size={13} /></Link>}
        >
          <div className="gd-sa-mini-grid cols-2 gd-sa-spacer-xs">
            <div className="gd-sa-mini-stat"><span>Open</span><strong>{tickets.filter((t) => t.status !== "resolved").length}</strong></div>
            <div className="gd-sa-mini-stat"><span>Resolved</span><strong>{tickets.filter((t) => t.status === "resolved").length}</strong></div>
          </div>
          <div className="gd-sa-event-list gd-sa-spacer-sm">
            {tickets.map((t) => (
              <div className="gd-sa-event-item" key={t.id}>
                <div className="gd-sa-badge-row">
                  <strong><MessageSquare size={13} aria-hidden="true" /> {t.subject}</strong>
                  <Status domain="dispute" value={t.status} />
                  <Status domain="dispute" value={t.priority} />
                </div>
                <small>{t.messages.length} message(s) · {dateLabel(t.date)}</small>
                <div className="gd-sa-badge-row gd-sa-spacer-xs">
                  <button
                    type="button"
                    className="gd-secondary"
                    disabled={mutation.isPending}
                    onClick={() =>
                      void mutation.mutateAsync({
                        resource: "support",
                        action: "update",
                        id: t.id,
                      })
                    }
                  >
                    {t.status === "resolved" ? "Reopen" : "Mark resolved"}
                  </button>
                  <button
                    type="button"
                    className="gd-secondary"
                    disabled={mutation.isPending}
                    onClick={() =>
                      void mutation.mutateAsync({
                        resource: "support",
                        action: "update",
                        id: t.id,
                        value: "priority",
                        name: "urgent",
                      })
                    }
                  >
                    Escalate
                  </button>
                </div>
              </div>
            ))}
            {!tickets.length && <EmptyState compact title="No tickets" text="Complaints and tickets linked to this business appear here." />}
          </div>
        </SectionPanel>
      </div>
    </div>
  );
}
