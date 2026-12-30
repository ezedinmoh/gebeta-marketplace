"use client";
import { Link } from "@/lib/navigation";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, MapPinned } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { PlatformOverviewSummary } from "@/services/dashboard/overview-metrics";
import { SectionPanel, Status } from "./ui";

export function OverviewOrdersDeliverySection({
  ordersDelivery,
  trendSeries,
}: {
  ordersDelivery: PlatformOverviewSummary["ordersDelivery"];
  trendSeries: PlatformOverviewSummary["finance"]["trendSeries"];
}) {
  const statusRows = [
    { label: "Placed", count: ordersDelivery.placed },
    { label: "Preparing", count: ordersDelivery.accepted },
    { label: "Ready", count: ordersDelivery.ready },
    { label: "On the way", count: ordersDelivery.picked_up },
    { label: "Delivered", count: ordersDelivery.delivered },
    { label: "Cancelled", count: ordersDelivery.cancelled },
  ];
  const maxStatus = Math.max(1, ...statusRows.map((r) => r.count));

  return (
    <SectionPanel
      title="Orders & delivery operations"
      description="Historical order trends follow the selected date range; active delivery metrics reflect current state."
      action={
        <div className="gd-sa-badge-row">
          <Link className="gd-text-btn" to="/dashboard/orders">Orders <ArrowRight size={13} /></Link>
          <Link className="gd-text-btn" to="/dashboard/delivery">Delivery <ArrowRight size={13} /></Link>
          <Link className="gd-text-btn" to="/dashboard/delivery/map"><MapPinned size={13} /> Map</Link>
        </div>
      }
    >
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Period orders</span><strong>{ordersDelivery.total}</strong></div>
        <div className="gd-sa-mini-stat"><span>AOV (delivered)</span><strong>{formatPrice(ordersDelivery.aov)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Active deliveries (live)</span><strong>{ordersDelivery.delivery.activeCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Unassigned (live)</span><strong>{ordersDelivery.delivery.unassignedCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Delayed (live)</span><strong>{ordersDelivery.delivery.delayedCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Failed attempts</span><strong>{ordersDelivery.delivery.failedCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Avg duration</span><strong>{ordersDelivery.delivery.avgMinutes} min</strong></div>
        <div className="gd-sa-mini-stat"><span>Completion rate</span><strong>{ordersDelivery.completionRate}%</strong></div>
      </div>

      <div className="gd-sa-grid-2-wide gd-sa-spacer-sm">
        <div>
          <h3 className="gd-sa-subheading">Orders &amp; cancellations trend</h3>
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trendSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                <Bar dataKey="orders" name="Orders" fill="var(--gd-plum)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="var(--gd-red)" strokeWidth={2} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h3 className="gd-sa-subheading">Order status distribution</h3>
          <div className="gd-sa-status-bars">
            {statusRows.map((row) => (
              <Link className="gd-sa-status-bar-row" key={row.label} to="/dashboard/orders">
                <span>{row.label}</span>
                <div className="gd-sa-status-track">
                  <i style={{ width: `${Math.round((row.count / maxStatus) * 100)}%` }} />
                </div>
                <b>{row.count}</b>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </SectionPanel>
  );
}

export function OverviewSecondaryCards({
  riders,
  promotions,
  supportReviews,
  systemHealth,
}: {
  riders: PlatformOverviewSummary["riders"];
  promotions: PlatformOverviewSummary["promotions"];
  supportReviews: PlatformOverviewSummary["supportReviews"];
  systemHealth: PlatformOverviewSummary["systemHealth"];
}) {
  return (
    <>
      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Riders & workforce"
          action={<Link className="gd-text-btn" to="/dashboard/riders">Manage riders <ArrowRight size={13} /></Link>}
        >
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Total / Active</span><strong>{riders.total} / {riders.active}</strong></div>
            <div className="gd-sa-mini-stat"><span>Available / Busy</span><strong>{riders.available} / {riders.busy}</strong></div>
            <div className="gd-sa-mini-stat"><span>Offline / Inactive</span><strong>{riders.offline} / {riders.suspended}</strong></div>
            <div className="gd-sa-mini-stat"><span>Awaiting verification</span><strong>{riders.awaitingVerification}</strong></div>
          </div>
        </SectionPanel>

        <SectionPanel
          title="Promotions & marketing"
          action={<Link className="gd-text-btn" to="/dashboard/promotions">Promotions <ArrowRight size={13} /></Link>}
        >
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Active / Scheduled</span><strong>{promotions.active} / {promotions.scheduled}</strong></div>
            <div className="gd-sa-mini-stat"><span>Expired</span><strong>{promotions.expired}</strong></div>
            <div className="gd-sa-mini-stat"><span>Total redemptions</span><strong>{promotions.totalRedemptions}</strong></div>
            <div className="gd-sa-mini-stat"><span>Discounts applied</span><strong>{formatPrice(promotions.estimatedDiscounts)}</strong></div>
          </div>
        </SectionPanel>
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Support & reviews"
          action={
            <div className="gd-sa-badge-row">
              <Link className="gd-text-btn" to="/dashboard/support">Support <ArrowRight size={13} /></Link>
              <Link className="gd-text-btn" to="/dashboard/reviews">Reviews <ArrowRight size={13} /></Link>
            </div>
          }
        >
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Open / Unassigned</span><strong>{supportReviews.openTickets} / {supportReviews.unassignedTickets}</strong></div>
            <div className="gd-sa-mini-stat"><span>High priority / Resolved</span><strong>{supportReviews.highPriorityTickets} / {supportReviews.resolvedTickets}</strong></div>
            <div className="gd-sa-mini-stat"><span>Reviews / Avg rating</span><strong>{supportReviews.totalReviews} / ★ {supportReviews.avgRating}</strong></div>
            <div className="gd-sa-mini-stat"><span>Low-rated / Flagged</span><strong>{supportReviews.lowRated} / {supportReviews.flaggedReviews}</strong></div>
          </div>
        </SectionPanel>

        <SectionPanel
          title="System health & integrations"
          description="Only verified checks report Operational; disconnected external services are marked honestly."
          action={<Link className="gd-text-btn" to="/dashboard/system-health">Details <ArrowRight size={13} /></Link>}
        >
          <div className="gd-sa-health-list">
            {systemHealth.map((service) => (
              <div className="gd-sa-health-row" key={service.id}>
                <div>
                  <strong>{service.name}</strong>
                  <small>{service.detail}</small>
                </div>
                <Status
                  value={
                    service.status === "Operational"
                      ? "active"
                      : service.status === "Degraded"
                        ? "pending"
                        : service.status === "Offline"
                          ? "offline"
                          : "draft"
                  }
                />
              </div>
            ))}
          </div>
        </SectionPanel>
      </div>
    </>
  );
}
