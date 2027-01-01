"use client";
import { Link } from "@/lib/navigation";
import { AlertTriangle, Bike, Clock3, MapPin, RotateCcw } from "lucide-react";
import { displayOrderNumber } from "@/lib/order-status";
import {
  MAX_RIDER_WORKLOAD,
  deliveryId,
  isDelayedDelivery,
  isEligibleForDelivery,
  isWaitingTooLong,
  resolveDeliveryStatus,
  riderWorkload,
} from "@/services/dashboard/delivery-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order } from "@/services/types";
import { initials } from "./page-utils";
import { EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

export function DeliveryDispatchView({
  data,
  orders,
  nowMs,
  onSelectOrder,
  onAssignOrder,
  onReassignOrder,
  onRetryOrder,
}: {
  data: DashboardData;
  orders: Order[];
  nowMs: number;
  onSelectOrder: (order: Order) => void;
  onAssignOrder: (order: Order) => void;
  onReassignOrder: (order: Order) => void;
  onRetryOrder: (order: Order) => void;
}) {
  const unassigned = orders.filter(
    (order) => resolveDeliveryStatus(order) === "unassigned" && isEligibleForDelivery(order),
  );
  const activeAssignments = orders.filter((order) => {
    const s = resolveDeliveryStatus(order);
    return (s === "assigned" || s === "picked_up" || s === "in_transit") && Boolean(order.rider_id);
  });
  const availableRiders = data.riders.filter((rider) => rider.active && rider.online);

  const waitingTooLong = unassigned.filter((order) => isWaitingTooLong(order, nowMs));
  const riderUnavailable = activeAssignments.filter((order) => {
    const rider = data.riders.find((item) => item.id === order.rider_id);
    return !rider || !rider.active || !rider.online;
  });
  const delayed = activeAssignments.filter((order) => isDelayedDelivery(order, nowMs));
  const failed = orders.filter((order) => resolveDeliveryStatus(order) === "failed");

  const hasExceptions =
    waitingTooLong.length + riderUnavailable.length + delayed.length + failed.length > 0;

  return (
    <div className="gd-sa-page-stack">
      {hasExceptions && (
        <SectionPanel
          title="Dispatch exceptions"
          description="Actionable delivery issues requiring attention."
        >
          <div className="gd-sa-dispatch-exceptions">
            {waitingTooLong.map((order) => (
              <div className="gd-sa-exception-row" key={`wait-${order.id}`}>
                <Clock3 size={16} aria-hidden="true" />
                <div>
                  <strong>{displayOrderNumber(order)} waiting too long</strong>
                  <small>{order.zone} · Unassigned</small>
                </div>
                <button type="button" className="gd-primary" onClick={() => onAssignOrder(order)}>
                  Assign
                </button>
              </div>
            ))}
            {riderUnavailable.map((order) => (
              <div className="gd-sa-exception-row" key={`unavail-${order.id}`}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{displayOrderNumber(order)} · rider unavailable</strong>
                  <small>
                    {data.riders.find((r) => r.id === order.rider_id)?.name ?? "Rider"} is offline or inactive
                  </small>
                </div>
                <button type="button" className="gd-secondary" onClick={() => onReassignOrder(order)}>
                  Reassign
                </button>
              </div>
            ))}
            {delayed.map((order) => (
              <div className="gd-sa-exception-row" key={`delay-${order.id}`}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{displayOrderNumber(order)} delayed</strong>
                  <small>{order.issue ?? `${order.zone} · Past ETA window`}</small>
                </div>
                <button type="button" className="gd-secondary" onClick={() => onSelectOrder(order)}>
                  Inspect
                </button>
              </div>
            ))}
            {failed.map((order) => (
              <div className="gd-sa-exception-row" key={`fail-${order.id}`}>
                <RotateCcw size={16} aria-hidden="true" />
                <div>
                  <strong>{displayOrderNumber(order)} failed attempt</strong>
                  <small>{order.deliveryFailedReason ?? "Ready to review & retry"}</small>
                </div>
                <button type="button" className="gd-primary" onClick={() => onRetryOrder(order)}>
                  Retry
                </button>
              </div>
            ))}
          </div>
        </SectionPanel>
      )}

      <div className="gd-sa-dispatch-grid">
        {/* Group 1: Unassigned orders */}
        <section className="gd-sa-dispatch-col" aria-label="Unassigned orders">
          <header>
            <h2>Unassigned orders</h2>
            <span>{unassigned.length}</span>
          </header>
          <div className="gd-sa-dispatch-list">
            {unassigned.slice(0, 20).map((order) => {
              const vendor = data.vendors.find((v) => v.id === order.shop_id);
              const waited = Math.max(
                0,
                Math.floor((nowMs - new Date(order.status_times?.accepted ?? order.created_at).getTime()) / 60000),
              );
              return (
                <article className="gd-sa-dcard" key={order.id}>
                  <div className="gd-sa-dcard-head">
                    <button type="button" className="gd-text-btn" onClick={() => onSelectOrder(order)}>
                      <strong>{displayOrderNumber(order)}</strong>
                    </button>
                    <Status value="unassigned" domain="delivery" />
                  </div>
                  <p>{vendor?.name ?? order.shop_id}</p>
                  <small>
                    <MapPin size={12} aria-hidden="true" /> {order.zone} · waited {waited} min
                  </small>
                  <div className="gd-sa-dcard-foot">
                    <small>{deliveryId(order.id)}</small>
                    <button type="button" className="gd-primary" onClick={() => onAssignOrder(order)}>
                      <Bike size={14} aria-hidden="true" />
                      Assign rider
                    </button>
                  </div>
                </article>
              );
            })}
            {!unassigned.length && (
              <EmptyState compact title="Queue clear" text="No unassigned eligible orders right now." />
            )}
          </div>
        </section>

        {/* Group 2: Available riders */}
        <section className="gd-sa-dispatch-col" aria-label="Available riders">
          <header>
            <h2>Available riders</h2>
            <span>{availableRiders.length}</span>
          </header>
          <div className="gd-sa-dispatch-list">
            {availableRiders.slice(0, 24).map((rider) => {
              const load = riderWorkload(data.orders, rider.id);
              return (
                <article className="gd-sa-dcard" key={rider.id}>
                  <div className="gd-sa-table-person">
                    <span className="gd-avatar">{initials(rider.name)}</span>
                    <div>
                      <strong>{rider.name}</strong>
                      <small>{rider.zone ?? "Unassigned zone"}</small>
                    </div>
                    <Status value="online" domain="delivery" />
                  </div>
                  <div className="gd-sa-dcard-foot">
                    <small>
                      Workload: {load}/{MAX_RIDER_WORKLOAD} active
                    </small>
                    <Link className="gd-text-btn" to="/dashboard/riders">
                      Profile
                    </Link>
                  </div>
                </article>
              );
            })}
            {!availableRiders.length && (
              <InlineNotice tone="warning">
                No online riders are available. Manage riders in the Riders module.
              </InlineNotice>
            )}
          </div>
        </section>

        {/* Group 3: Active assignments */}
        <section className="gd-sa-dispatch-col" aria-label="Active assignments">
          <header>
            <h2>Active assignments</h2>
            <span>{activeAssignments.length}</span>
          </header>
          <div className="gd-sa-dispatch-list">
            {activeAssignments.slice(0, 20).map((order) => {
              const rider = data.riders.find((r) => r.id === order.rider_id);
              const isLate = isDelayedDelivery(order, nowMs);
              return (
                <article className={`gd-sa-dcard ${isLate ? "is-late" : ""}`} key={order.id}>
                  <div className="gd-sa-dcard-head">
                    <button type="button" className="gd-text-btn" onClick={() => onSelectOrder(order)}>
                      <strong>{displayOrderNumber(order)}</strong>
                    </button>
                    <Status value={resolveDeliveryStatus(order)} domain="delivery" />
                  </div>
                  <p>{rider?.name ?? "Assigned rider"}</p>
                  <small>
                    <MapPin size={12} aria-hidden="true" /> {order.zone} · ETA {order.delivery_minutes} min
                  </small>
                  <div className="gd-sa-dcard-foot">
                    <button type="button" className="gd-secondary" onClick={() => onReassignOrder(order)}>
                      Reassign
                    </button>
                    <button type="button" className="gd-text-btn" onClick={() => onSelectOrder(order)}>
                      Details
                    </button>
                  </div>
                </article>
              );
            })}
            {!activeAssignments.length && (
              <EmptyState compact title="No active assignments" text="Assigned deliveries will appear here." />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
