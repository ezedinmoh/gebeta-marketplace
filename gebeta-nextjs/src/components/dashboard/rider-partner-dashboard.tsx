"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  Settings,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  computeRiderDashboard,
  type RiderDatePreset,
} from "@/services/dashboard/rider-dashboard-rules";
import { useDashboardMutation } from "./hooks";
import { DemoBadge, Empty, Panel } from "./shared";

const PERIODS: Array<{ id: RiderDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "this_month", label: "This Month" },
];

const STATUS_LABELS: Record<string, string> = {
  available: "Available",
  unavailable: "Unavailable",
  on_delivery: "On Delivery",
  suspended: "Suspended",
};

export function RiderPartnerDashboard({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const [nowMs] = useState(() => Date.now());
  const [datePreset, setDatePreset] = useState<RiderDatePreset>("30d");
  const [showNotifs, setShowNotifs] = useState(false);

  const rider = data.riders.find((r) => r.accountId === data.account.id) ?? data.riders[0];

  const vm = useMemo(() => {
    if (!rider) return null;
    return computeRiderDashboard({
      rider,
      orders: data.orders,
      vendors: data.vendors,
      reviews: [],
      notifications: data.notifications,
      datePreset,
      assignmentMode: "manual",
      maxActiveDeliveries: 3,
      nowMs,
    });
  }, [rider, data.orders, data.vendors, data.notifications, datePreset, nowMs]);

  if (!rider || !vm) {
    return (
      <Panel title="Delivery Partner Dashboard">
        <Empty text="No rider profile is linked to this account yet. Contact Gebeta Admin." />
      </Panel>
    );
  }

  const toggleAvailability = () => {
    if (!vm.availability.canGoOnline) {
      toast.error(vm.availability.reason ?? "You cannot go online right now.");
      return;
    }
    mutation.mutate(
      { resource: "profile", action: "update", value: "online" },
      {
        onSuccess: () => {
          toast.success(
            vm.availability.online
              ? "You are now offline. Active deliveries remain assigned."
              : "You are now online and ready for new assignments.",
          );
        },
      },
    );
  };

  const advanceOrder = (orderId: string, nextStatus: "picked_up" | "delivered") => {
    mutation.mutate({
      resource: "deliveries",
      action: "update",
      id: orderId,
      value: nextStatus === "picked_up" ? "rider_pickup" : "rider_deliver",
      ...(nextStatus === "delivered" ? { payload: { confirmed: true } } : {}),
    });
  };

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">GEBETA DELIVERY PARTNER · {vm.zones.join(", ") || "Addis Ababa"}</span>
          <h1>Welcome back, {rider.name.split(" ")[0]}</h1>
          <p>
            <ShieldCheck size={13} style={{ display: "inline", verticalAlign: "-2px" }} aria-hidden="true" />{" "}
            Verification: <strong>{vm.verificationStatus}</strong> · Vehicle:{" "}
            <strong>{vm.vehicle ? `${vm.vehicle.type} (${vm.vehicle.plateNumber})` : "Assigned by Gebeta"}</strong>
          </p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button
            type="button"
            className="gd-secondary"
            aria-label={`Notifications (${vm.unreadNotifications} unread)`}
            onClick={() => setShowNotifs((v) => !v)}
          >
            <Bell size={14} aria-hidden="true" /> {vm.unreadNotifications}
          </button>
          <Link to="/dashboard/profile" className="gd-secondary">
            <Settings size={14} aria-hidden="true" /> Settings
          </Link>
        </div>
      </header>

      {showNotifs && (
        <Panel title="Notifications & alerts">
          {vm.notifications.length ? (
            <div className="gd-bb-meta-list">
              {vm.notifications.map((n) => (
                <div className="gd-bb-meta-row" key={n.id}>
                  <span>
                    <strong>{n.title}</strong> — {n.body}
                  </span>
                  <small>{new Date(n.date).toLocaleDateString("en", { month: "short", day: "numeric" })}</small>
                </div>
              ))}
            </div>
          ) : (
            <Empty text="No delivery notifications right now." />
          )}
        </Panel>
      )}

      {/* Availability Status */}
      <Panel title="Availability status">
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`gd-status is-${vm.availability.status === "available" ? "green" : vm.availability.status === "on_delivery" ? "blue" : vm.availability.status === "suspended" ? "red" : "muted"}`}>
                {STATUS_LABELS[vm.availability.status] ?? vm.availability.status}
              </span>
              <span style={{ fontSize: "0.85rem", color: "var(--gd-muted)" }}>
                Active deliveries: <strong>{vm.availability.activeCount} / {vm.availability.maxActiveDeliveries}</strong>
              </span>
            </div>
            <p style={{ fontSize: "0.82rem", color: "var(--gd-muted)", marginTop: 6 }}>
              {vm.availability.reason
                ? vm.availability.reason
                : vm.availability.online
                  ? "Eligible to receive assignments. Going offline will not cancel already accepted deliveries."
                  : "Currently offline. Go online to receive new delivery assignments."}
            </p>
            <small style={{ color: "var(--gd-muted)" }}>
              Last updated: {new Date(vm.availability.lastChangedAt).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </small>
          </div>
          <button
            type="button"
            className={vm.availability.online ? "gd-secondary" : "gd-primary"}
            disabled={!vm.availability.canGoOnline || mutation.isPending}
            onClick={toggleAvailability}
          >
            {vm.availability.online ? "Go Offline" : "Go Online"}
          </button>
        </div>
      </Panel>

      {/* Period Filter & KPIs */}
      <div className="gd-bo-ord-filters">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={datePreset === p.id ? "gd-primary" : "gd-secondary"}
            onClick={() => setDatePreset(p.id)}
          >
            {p.label}
          </button>
        ))}
        <span style={{ marginLeft: "auto", fontSize: "0.8rem", color: "var(--gd-muted)" }}>
          Mode: <strong>{vm.assignmentMode === "manual" ? "Manual acceptance" : "Auto-assigned"}</strong>
        </span>
      </div>

      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat">
          <span><CheckCircle2 size={13} aria-hidden="true" /> Completed</span>
          <strong>{vm.kpis.completed}</strong>
        </div>
        <div className="gd-bb-stat">
          <span><Bike size={13} aria-hidden="true" /> Active deliveries</span>
          <strong>{vm.kpis.active}</strong>
        </div>
        <div className="gd-bb-stat">
          <span><Star size={13} aria-hidden="true" /> Average rating</span>
          <strong>{vm.kpis.avgRating > 0 ? `${vm.kpis.avgRating.toFixed(1)} ★` : "—"}</strong>
        </div>
        <div className="gd-bb-stat">
          <span><Clock size={13} aria-hidden="true" /> Avg delivery time</span>
          <strong>{vm.kpis.avgDeliveryMinutes > 0 ? `${vm.kpis.avgDeliveryMinutes} min` : "—"}</strong>
        </div>
      </div>

      {/* New Assignments */}
      <Panel title={`New delivery assignments (${vm.newAssignments.length})`}>
        {vm.newAssignments.length ? (
          <div className="gd-bb-branch-cards">
            {vm.newAssignments.map(({ order, vendorName, pickupAddress, mode }) => (
              <article className="gd-bb-branch-card" key={order.id}>
                <div>
                  <h3>#{order.id.slice(-6).toUpperCase()} · {vendorName}</h3>
                  <small><MapPin size={12} aria-hidden="true" /> Pickup: {pickupAddress}</small>
                  <small>Drop-off: {order.address} ({order.zone})</small>
                  <small>Mode: {mode === "manual" ? "Acceptance required" : "Auto-assigned"}</small>
                </div>
                <div className="gd-bb-card-actions">
                  <button
                    type="button"
                    className="gd-primary"
                    disabled={mutation.isPending}
                    onClick={() => advanceOrder(order.id, "picked_up")}
                  >
                    Accept & Pick up
                  </button>
                  <Link to="/dashboard/orders/$id" params={{ id: order.id }} className="gd-secondary">
                    Details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty text="No new delivery assignments awaiting your response." />
        )}
      </Panel>

      {/* Active Deliveries (multiple independently tracked) */}
      <Panel
        title={`Active deliveries (${vm.activeDeliveries.length})`}
        action={<Link to="/dashboard/deliveries">My Deliveries <ArrowRight size={14} aria-hidden="true" /></Link>}
      >
        {vm.activeDeliveries.length ? (
          <div className="gd-bb-branch-cards">
            {vm.activeDeliveries.map(({ order, vendorName, pickupAddress, nextAction }) => (
              <article className="gd-bb-branch-card" key={order.id}>
                <div>
                  <h3>#{order.id.slice(-6).toUpperCase()} · {vendorName}</h3>
                  <small>Status: <strong>{order.status.replaceAll("_", " ")}</strong></small>
                  <small>Pickup: {pickupAddress}</small>
                  <small>Customer: {order.address} ({order.zone})</small>
                </div>
                <div className="gd-bb-card-actions">
                  {nextAction.nextStatus && (
                    <button
                      type="button"
                      className="gd-primary"
                      disabled={mutation.isPending}
                      onClick={() => advanceOrder(order.id, nextAction.nextStatus!)}
                    >
                      {nextAction.label}
                    </button>
                  )}
                  <Link to="/dashboard/orders/$id" params={{ id: order.id }} className="gd-secondary">
                    <AlertTriangle size={13} aria-hidden="true" /> Details / Issue
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty text="No active deliveries right now. Accepted or auto-assigned orders appear here." />
        )}
      </Panel>

      {/* Compact Performance & Recent Activity */}
      <div className="gd-bo-grid-2">
        <Panel title="Performance summary">
          <div className="gd-bb-meta-list">
            <div className="gd-bb-meta-row"><span>Total assignments</span><strong>{vm.kpis.totalAssignments}</strong></div>
            <div className="gd-bb-meta-row"><span>Accepted / Rejected</span><strong>{vm.kpis.acceptedAssignments} / {vm.kpis.rejectedAssignments}</strong></div>
            <div className="gd-bb-meta-row"><span>Failed deliveries</span><strong>{vm.kpis.failedDeliveries}</strong></div>
            <div className="gd-bb-meta-row"><span>Success rate</span><strong>{vm.kpis.successRate}%</strong></div>
          </div>
        </Panel>
        <Panel
          title="Recent delivery activity"
          action={<Link to="/dashboard/deliveries">View all <ArrowRight size={14} aria-hidden="true" /></Link>}
        >
          {vm.recentActivity.length ? (
            <div className="gd-bb-meta-list">
              {vm.recentActivity.map((item) => (
                <div className="gd-bb-meta-row" key={item.id}>
                  <span>
                    <strong>#{item.id.slice(-6).toUpperCase()}</strong> · {item.vendorName}
                  </span>
                  <strong>{item.status} · {item.durationMin}m</strong>
                </div>
              ))}
            </div>
          ) : (
            <Empty text="No completed or failed deliveries yet." />
          )}
        </Panel>
      </div>
    </div>
  );
}
