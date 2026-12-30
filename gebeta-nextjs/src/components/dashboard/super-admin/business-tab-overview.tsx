import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  Package,
  ShoppingBag,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { computeBusinessMetrics, getOperationalStatus } from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { EmptyState, MetricCard, SectionPanel, Status } from "./ui";

export function BusinessOverviewTab({
  vendor,
  data,
  nowMs,
  onNavigateTab,
}: {
  vendor: Vendor;
  data: DashboardData;
  nowMs: number;
  onNavigateTab: (tab: string) => void;
}) {
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily");
  const metrics = computeBusinessMetrics(
    vendor,
    {
      orders: data.orders,
      products: data.products,
      payments: data.payments,
      refunds: data.refunds,
      settlements: data.settlements,
      reviews: data.superAdmin?.reviews ?? [],
      tickets: data.supportTickets,
      defaultCommission: data.platformSettings?.commission ?? 10,
    },
    nowMs,
    granularity,
  );

  return (
    <div className="gd-sa-page-stack">
      {/* A. 8 KPI cards */}
      <div className="gd-sa-grid-4">
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("orders")}>
          <MetricCard label="Total orders" value={metrics.kpis.totalOrders} icon={ShoppingBag} tone="plum" detail={`${metrics.kpis.ordersToday} today`} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("orders")}>
          <MetricCard label="Completed orders" value={metrics.kpis.completedOrders} icon={CheckCircle2} tone="green" detail="Delivered" />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("orders")}>
          <MetricCard label="Cancelled orders" value={metrics.kpis.cancelledOrders} icon={XCircle} tone="orange" detail="All-time cancelled" />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("finance")}>
          <MetricCard label="Avg. order value" value={metrics.kpis.aov} icon={Package} tone="blue" format={(v) => formatPrice(Math.round(v))} detail="Delivered orders" />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("finance")}>
          <MetricCard label="Gross order value" value={metrics.kpis.grossOrderValue} icon={Wallet} tone="blue" format={(v) => formatPrice(Math.round(v))} detail="Delivered total" />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("finance")}>
          <MetricCard label="Gebeta commission" value={metrics.kpis.commission} icon={CircleDollarSign} tone="plum" format={(v) => formatPrice(Math.round(v))} detail={`${metrics.finance.commissionRate}% of subtotal`} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("finance")}>
          <MetricCard label="Business earnings" value={metrics.kpis.businessEarnings} icon={Wallet} tone="green" format={(v) => formatPrice(Math.round(v))} detail="Excl. fee, comm., refunds" />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onNavigateTab("reviews")}>
          <MetricCard label="Customers" value={metrics.customers.unique} icon={Users} tone="orange" detail={`${metrics.customers.repeatCustomers} repeat · ★ ${metrics.customers.avgRating}`} />
        </button>
      </div>

      {/* B. Sales performance charts */}
      <SectionPanel
        title="Sales & order performance"
        description="Switch granularity to inspect orders, cancellations, GOV, commission, and earnings."
        action={
          <div className="gd-sa-tabs">
            {(["daily", "weekly", "monthly"] as const).map((g) => (
              <button type="button" key={g} className={granularity === g ? "active" : ""} onClick={() => setGranularity(g)}>
                {g[0]!.toUpperCase() + g.slice(1)}
              </button>
            ))}
          </div>
        }
      >
        <div className="gd-sa-grid-2">
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.trendSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                <Bar dataKey="completed" name="Completed" fill="var(--gd-green)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="var(--gd-red)" strokeWidth={2} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.trendSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: number) => formatPrice(value)} contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                <Area type="monotone" dataKey="gov" name="GOV" stroke="var(--gd-plum)" fill="var(--gd-tint-plum)" strokeWidth={2} isAnimationActive={false} />
                <Area type="monotone" dataKey="earnings" name="Earnings" stroke="var(--gd-green)" fill="transparent" strokeWidth={2} isAnimationActive={false} />
                <Area type="monotone" dataKey="commission" name="Commission" stroke="var(--gd-orange)" fill="transparent" strokeWidth={1.5} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </SectionPanel>

      {/* C–E. Product, Customer & Operational snapshots */}
      <div className="gd-sa-grid-3">
        <SectionPanel title="Product performance" action={<button type="button" className="gd-text-btn" onClick={() => onNavigateTab("products")}>Catalog <ArrowRight size={13} /></button>}>
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Total / Active</span><strong>{metrics.products.total} / {metrics.products.active}</strong></div>
            <div className="gd-sa-mini-stat"><span>Unavailable</span><strong>{metrics.products.unavailable}</strong></div>
            <div className="gd-sa-mini-stat"><span>Out of stock</span><strong>{metrics.products.outOfStock}</strong></div>
            <div className="gd-sa-mini-stat"><span>No sales yet</span><strong>{metrics.products.noSales.length}</strong></div>
          </div>
        </SectionPanel>

        <SectionPanel title="Customer performance" action={<button type="button" className="gd-text-btn" onClick={() => onNavigateTab("reviews")}>Reviews <ArrowRight size={13} /></button>}>
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Unique customers</span><strong>{metrics.customers.unique}</strong></div>
            <div className="gd-sa-mini-stat"><span>New / Repeat</span><strong>{metrics.customers.newCustomers} / {metrics.customers.repeatCustomers}</strong></div>
            <div className="gd-sa-mini-stat"><span>Avg. rating</span><strong>★ {metrics.customers.avgRating}</strong></div>
            <div className="gd-sa-mini-stat"><span>Reviews count</span><strong>{metrics.reviews.total}</strong></div>
          </div>
        </SectionPanel>

        <SectionPanel title="Operational snapshot" action={<button type="button" className="gd-text-btn" onClick={() => onNavigateTab("delivery")}>Delivery <ArrowRight size={13} /></button>}>
          <div className="gd-sa-mini-grid cols-2">
            <div className="gd-sa-mini-stat"><span>Availability</span><strong>{getOperationalStatus(vendor)}</strong></div>
            <div className="gd-sa-mini-stat"><span>Hours</span><strong>{vendor.hours}</strong></div>
            <div className="gd-sa-mini-stat"><span>Awaiting / Prep</span><strong>{metrics.operations.awaitingAcceptance} / {metrics.operations.preparing}</strong></div>
            <div className="gd-sa-mini-stat"><span>In delivery / Delay</span><strong>{metrics.operations.inDelivery} / {metrics.operations.delayed}</strong></div>
          </div>
        </SectionPanel>
      </div>

      {/* Best sellers & no-sales */}
      <div className="gd-sa-grid-2">
        <SectionPanel title="Best-selling products">
          {metrics.products.bestSellers.map((p, idx) => (
            <div className="gd-sa-rank-row" key={p.id}>
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <img className="gd-thumb" src={p.image} alt="" />
              <div><strong>{p.name}</strong><small>{p.category}</small></div>
              <b>{p.sold.toLocaleString()} sold</b>
            </div>
          ))}
          {!metrics.products.bestSellers.length && <EmptyState compact title="No products yet" text="Add menu items in the Products tab." />}
        </SectionPanel>

        {/* F. Business alerts */}
        <SectionPanel title={`Important business alerts (${metrics.alerts.length})`}>
          {metrics.alerts.length ? (
            <div className="gd-sa-alert-list">
              {metrics.alerts.map((alert) => (
                <div className={`gd-sa-alert-row sev-${alert.severity}`} key={alert.id}>
                  <AlertTriangle size={16} aria-hidden="true" />
                  <div>
                    <strong>{alert.title}</strong>
                    <small>{alert.detail}</small>
                  </div>
                  <Status value={alert.severity === "critical" ? "urgent" : alert.severity === "high" ? "high" : alert.severity === "medium" ? "pending" : "normal"} />
                  <button type="button" className="gd-secondary" onClick={() => onNavigateTab(alert.targetTab)}>
                    Open <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState compact title="All clear" text="No unresolved alerts for this business." />
          )}
        </SectionPanel>
      </div>
    </div>
  );
}
