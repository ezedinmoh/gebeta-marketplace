"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShoppingBag,
  Star,
  Store,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  computeBusinessDashboardMetrics,
  type BusinessChartGranularity,
  type BusinessDatePreset,
  type MetricWithDelta,
} from "@/services/dashboard/business-dashboard-metrics";
import { BusinessDashboardInsights } from "./business-dashboard-insights";
import { useDashboardMutation } from "./hooks";
import { Badge, DemoBadge, Empty, OrderBadge, Panel } from "./shared";

const DATE_PRESETS: Array<{ id: BusinessDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom Range" },
];

const GRANULARITIES: Array<{ id: BusinessChartGranularity; label: string }> = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

function DeltaLabel({ metric, invert = false }: { metric: MetricWithDelta; invert?: boolean }) {
  if (metric.deltaPct === null) return <span className="gd-bo-delta">New vs prior period</span>;
  const arrow = metric.deltaPct > 0 ? "↑" : metric.deltaPct < 0 ? "↓" : "→";
  const good = invert ? metric.deltaPct < 0 : metric.deltaPct > 0;
  const bad = invert ? metric.deltaPct > 0 : metric.deltaPct < 0;
  return (
    <span className={`gd-bo-delta ${good ? "is-up" : bad ? "is-down" : ""}`}>
      {arrow} {Math.abs(metric.deltaPct)}% vs prior period
    </span>
  );
}

function isDatePreset(v: string): v is BusinessDatePreset {
  return DATE_PRESETS.some((p) => p.id === v);
}

export function BusinessOwnerDashboard({ data }: { data: DashboardData }) {
  const queryClient = useQueryClient();
  const mutation = useDashboardMutation();
  const [nowMs] = useState(() => Date.now());
  const [datePreset, setDatePreset] = useState<BusinessDatePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [granularity, setGranularity] = useState<BusinessChartGranularity>("monthly");
  const [branchId, setBranchId] = useState("all");
  const [branchMetric, setBranchMetric] = useState<"revenue" | "orders">("revenue");

  const primaryShop = data.vendors[0];
  const finConfig = data.businessFinanceConfig;
  const unreadCount = data.notifications.filter((n) => !n.read).length;

  const metrics = useMemo(
    () =>
      computeBusinessDashboardMetrics({
        vendors: data.vendors,
        products: data.products,
        orders: data.orders,
        refunds: data.refunds,
        settlements: data.settlements,
        payoutRuns: data.businessPayoutRuns,
        reviews: data.businessReviews,
        notifications: data.notifications,
        activityLogs: data.activityLogs,
        announcements: data.businessAnnouncements,
        commissionRate: finConfig?.commissionRate ?? 10,
        ...(finConfig?.commissionBase ? { commissionBase: finConfig.commissionBase } : {}),
        settlementDayOfMonth: finConfig?.settlementDayOfMonth ?? 28,
        datePreset,
        customFrom,
        customTo,
        granularity,
        branchId,
        nowMs,
      }),
    [data, finConfig, datePreset, customFrom, customTo, granularity, branchId, nowMs],
  );

  const selectedBranchLabel =
    metrics.selectedBranchId === "all"
      ? `All Branches (${metrics.branches.length})`
      : (metrics.branches.find((b) => b.id === metrics.selectedBranchId)?.name ?? "Selected branch");

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["private", "dashboard"] });
    toast.success("Business dashboard refreshed");
  }

  return (
    <div className="gd-bo-stack">
      {/* 1. Dashboard Header */}
      <header className="gd-bo-header">
        <div className="gd-bo-brand">
          {primaryShop?.cover ? (
            <img src={primaryShop.cover} alt={primaryShop.name} className="gd-bo-logo" />
          ) : (
            <span className="gd-bo-logo-fallback" aria-hidden="true">{primaryShop?.initials ?? "GB"}</span>
          )}
          <div>
            <span className="gd-eyebrow">BUSINESS OWNER</span>
            <h1>{primaryShop?.name ?? "Business Dashboard"}</h1>
            <p>{selectedBranchLabel} · {metrics.bounds.label}</p>
          </div>
        </div>
        <div className="gd-bo-header-actions">
          <DemoBadge />
          {primaryShop && (
            <button
              type="button"
              className={`gd-bo-status-btn ${primaryShop.isOpen !== false ? "is-open" : ""}`}
              onClick={() => mutation.mutate({ resource: "businesses", action: "update", id: primaryShop.id, value: "open" })}
            >
              <i aria-hidden="true" />
              {primaryShop.isOpen !== false ? "Open for orders" : "Closed"}
            </button>
          )}
          <Link to="/dashboard/notifications" className="gd-secondary gd-bo-icon-link" aria-label={`Notifications (${unreadCount} unread)`}>
            <Bell size={15} aria-hidden="true" /> {unreadCount > 0 ? unreadCount : ""}
          </Link>
          <Link to="/dashboard/profile" className="gd-secondary gd-bo-icon-link" aria-label="Account profile">
            <UserRound size={15} aria-hidden="true" />
          </Link>
          <button type="button" className="gd-secondary" onClick={() => void refresh()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bo-toolbar" role="region" aria-label="Dashboard filters">
        <div className="gd-bo-filter-row">
          <label className="gd-bo-select-wrap">
            <Store size={15} aria-hidden="true" />
            <span>Branch</span>
            <select value={metrics.selectedBranchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Filter by branch">
              <option value="all">All Branches ({metrics.branches.length})</option>
              {metrics.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
          </label>
          <label className="gd-bo-select-wrap">
            <span>Period</span>
            <select
              value={datePreset}
              onChange={(e) => { if (isDatePreset(e.target.value)) setDatePreset(e.target.value); }}
              aria-label="Select date range"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
          {datePreset === "custom" && (
            <div className="gd-bo-custom-dates">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} aria-label="Custom start date" />
              <span>to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} aria-label="Custom end date" />
            </div>
          )}
        </div>
      </div>

      {/* 2. Six Primary KPI Cards */}
      <section aria-label="Overview KPIs" className="gd-bo-kpi-grid">
        <Link to="/dashboard/finance" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Total revenue</span><Wallet size={15} aria-hidden="true" /></div>
          <strong>{formatPrice(metrics.kpis.totalRevenue.value)}</strong>
          <DeltaLabel metric={metrics.kpis.totalRevenue} />
        </Link>
        <Link to="/dashboard/orders" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Total orders</span><ShoppingBag size={15} aria-hidden="true" /></div>
          <strong>{metrics.kpis.totalOrders.value.toLocaleString("en-US")}</strong>
          <DeltaLabel metric={metrics.kpis.totalOrders} />
        </Link>
        <Link to="/dashboard/orders" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Pending orders</span><Clock3 size={15} aria-hidden="true" /></div>
          <strong>{metrics.kpis.pendingOrders.value.toLocaleString("en-US")}</strong>
          <DeltaLabel metric={metrics.kpis.pendingOrders} invert />
        </Link>
        <Link to="/dashboard/orders" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Completed orders</span><CheckCircle2 size={15} aria-hidden="true" /></div>
          <strong>{metrics.kpis.completedOrders.value.toLocaleString("en-US")}</strong>
          <DeltaLabel metric={metrics.kpis.completedOrders} />
        </Link>
        <Link to="/dashboard/reports" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Average order value</span><TrendingUp size={15} aria-hidden="true" /></div>
          <strong>{formatPrice(metrics.kpis.averageOrderValue.value)}</strong>
          <DeltaLabel metric={metrics.kpis.averageOrderValue} />
        </Link>
        <Link to="/dashboard/businesses" className="gd-bo-kpi">
          <div className="gd-bo-kpi-top"><span>Average rating</span><Star size={15} aria-hidden="true" /></div>
          <strong>{metrics.kpis.customerRating.value.toFixed(1)} ★</strong>
          <span className="gd-bo-delta">
            {metrics.customerInsights.totalReviews > 0
              ? `${metrics.customerInsights.totalReviews} review(s)`
              : "Store profile rating (demo)"}
          </span>
        </Link>
      </section>

      {/* 3. Revenue & Sales Analytics */}
      <div className="gd-bo-grid-2">
        <Panel
          title="Revenue & sales analytics"
          action={
            <div className="gd-bo-periods" role="group" aria-label="Aggregation">
              {GRANULARITIES.map((g) => (
                <button key={g.id} type="button" aria-pressed={granularity === g.id} onClick={() => setGranularity(g.id)}>
                  {g.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="gd-bo-mini-grid">
            <div className="gd-bo-mini"><span>Total orders</span><strong>{metrics.orderAnalytics.total}</strong></div>
            <div className="gd-bo-mini"><span>Completed</span><strong>{metrics.orderAnalytics.completed}</strong></div>
            <div className="gd-bo-mini"><span>Cancelled</span><strong>{metrics.orderAnalytics.cancelled}</strong></div>
            <div className="gd-bo-mini"><span>Avg value</span><strong>{formatPrice(metrics.orderAnalytics.aov)}</strong></div>
          </div>
          <div className="gd-bo-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.trendSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gdBoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--gd-plum)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--gd-plum)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: number, name: string) => [formatPrice(value), name === "revenue" ? "Current" : "Previous"]}
                  contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 12, color: "var(--gd-ink)" }}
                />
                <Area type="monotone" dataKey="revenue" stroke="var(--gd-plum)" strokeWidth={2.5} fill="url(#gdBoGrad)" isAnimationActive={false} />
                <Line type="monotone" dataKey="previousRevenue" stroke="var(--gd-muted)" strokeDasharray="4 4" strokeWidth={1.8} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="gd-bo-note">Solid: current period gross sales (cancelled, refunds & commission excluded). Dashed: previous equivalent period.</p>
        </Panel>

        <Panel
          title="Branch comparison"
          action={
            <div className="gd-bo-periods" role="group" aria-label="Branch comparison metric">
              <button type="button" aria-pressed={branchMetric === "revenue"} onClick={() => setBranchMetric("revenue")}>Revenue</button>
              <button type="button" aria-pressed={branchMetric === "orders"} onClick={() => setBranchMetric("orders")}>Orders</button>
            </div>
          }
        >
          <div className="gd-bo-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.branchPerformance} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "var(--gd-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 14)}…` : v)}
                />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: number) => (branchMetric === "revenue" ? formatPrice(value) : `${value} orders`)}
                  contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 12, color: "var(--gd-ink)" }}
                />
                <Bar dataKey={branchMetric} fill="var(--gd-plum)" radius={[8, 8, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="gd-bo-note">Side-by-side comparison across every authorized branch in {metrics.bounds.label}.</p>
        </Panel>
      </div>

      {/* 4. Order Overview & Recent Orders Table */}
      <Panel
        title="Order overview"
        action={<Link to="/dashboard/orders">View all orders <ArrowRight size={14} aria-hidden="true" /></Link>}
      >
        <div className="gd-bo-status-strip">
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Placed</span><strong>{metrics.orderCounts.placed}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Accepted</span><strong>{metrics.orderCounts.accepted}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Preparing</span><strong>{metrics.orderCounts.preparing}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Ready</span><strong>{metrics.orderCounts.ready}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Picked up</span><strong>{metrics.orderCounts.pickedUp}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Delivered</span><strong>{metrics.orderCounts.delivered}</strong></Link>
          <Link to="/dashboard/orders" className="gd-bo-stage"><span>Cancelled</span><strong>{metrics.orderCounts.cancelled}</strong></Link>
        </div>

        {metrics.recentOrders.length ? (
          <div className="gd-bo-table-wrap">
            <table className="gd-bo-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Branch</th>
                  <th className="num">Amount</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {metrics.recentOrders.map(({ order, branchName }) => (
                  <tr key={order.id}>
                    <td><strong>{displayOrderNumber(order)}</strong></td>
                    <td>{order.demo ? "Demo Customer" : (order.checkout?.name ?? "Guest customer")}</td>
                    <td>{branchName}</td>
                    <td className="num">{formatPrice(order.subtotal)}</td>
                    <td>{new Date(order.created_at).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                    <td><OrderBadge order={order} /></td>
                    <td className="num">
                      <Link to="/dashboard/orders/$id" params={{ id: order.id }}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No orders recorded for the selected branch yet." />
        )}
      </Panel>

      {/* 5. Branch Performance */}
      <Panel
        title="Branch performance"
        action={<Link to="/dashboard/businesses">Manage business <ArrowRight size={14} aria-hidden="true" /></Link>}
      >
        <div className="gd-bo-table-wrap">
          <table className="gd-bo-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>Status</th>
                <th>Availability</th>
                <th className="num">Orders</th>
                <th className="num">Revenue</th>
                <th className="num">Trend</th>
                <th className="num">Rating</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {metrics.branchPerformance.map((branch) => (
                <tr key={branch.id}>
                  <td>
                    <strong>{branch.name}</strong>
                    {branch.isTopPerformer && <span className="gd-bo-tag is-top">Top</span>}
                    {branch.isDeclining && <span className="gd-bo-tag is-warn">Declining</span>}
                    <div className="gd-bo-delta">{branch.zone}</div>
                  </td>
                  <td><Badge status={branch.accountStatus} /></td>
                  <td><Badge status={branch.acceptingOrders ? "active" : branch.operationalStatus} /></td>
                  <td className="num">{branch.orders}</td>
                  <td className="num">{formatPrice(branch.revenue)}</td>
                  <td className="num">
                    <span className={`gd-bo-delta ${branch.isDeclining ? "is-down" : branch.revenueDeltaPct && branch.revenueDeltaPct > 0 ? "is-up" : ""}`}>
                      {branch.revenueDeltaPct === null ? "New" : `${branch.revenueDeltaPct > 0 ? "+" : ""}${branch.revenueDeltaPct}%`}
                    </span>
                  </td>
                  <td className="num">{branch.rating.toFixed(1)} ★</td>
                  <td className="num">
                    <div className="gd-bo-row-actions">
                      <button type="button" className="gd-bo-link-btn" onClick={() => setBranchId(branch.id)}>
                        Orders
                      </button>
                      <Link to="/dashboard/businesses/$id" params={{ id: branch.vendorId }}>
                        Details
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <BusinessDashboardInsights metrics={metrics} />
    </div>
  );
}
