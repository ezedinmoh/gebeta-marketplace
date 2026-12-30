"use client";
import { useEffect, useMemo, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bike,
  CircleDollarSign,
  Download,
  RefreshCw,
  ShoppingBag,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { dashboardQuery } from "@/services/dashboard/repository";
import {
  aggregatePlatformOverview,
  computeDateBounds,
  type OverviewDatePreset,
} from "@/services/dashboard/overview-metrics";
import { formatPrice } from "@/lib/catalog";
import { useDashboardRefresh } from "../hooks";
import { csvCell } from "./hooks";
import { OverviewFinanceSection, OverviewMarketplaceSection } from "./overview-sections";
import { OverviewOrdersDeliverySection, OverviewSecondaryCards } from "./overview-ops-sections";
import { EmptyState, MetricCard, PageHeader, RelativeTime, SectionPanel, Status } from "./ui";

function isPreset(value: string): value is OverviewDatePreset {
  return (
    value === "today" ||
    value === "yesterday" ||
    value === "7d" ||
    value === "30d" ||
    value === "90d" ||
    value === "custom"
  );
}

export function SuperAdminOverview() {
  const { data } = useSuspenseQuery(dashboardQuery("dashboard"));
  const refresh = useDashboardRefresh();
  const [preset, setPreset] = useState<OverviewDatePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastSyncedIso, setLastSyncedIso] = useState(() => new Date().toISOString());

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setLastSyncedIso(new Date(now).toISOString());
      void refresh.mutateAsync();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, refresh]);

  const bounds = useMemo(
    () => computeDateBounds(preset, customFrom, customTo, nowMs),
    [preset, customFrom, customTo, nowMs],
  );
  const summary = useMemo(
    () => aggregatePlatformOverview(data, bounds, nowMs),
    [data, bounds, nowMs],
  );

  async function handleRefresh() {
    await refresh.mutateAsync();
    const now = Date.now();
    setNowMs(now);
    setLastSyncedIso(new Date(now).toISOString());
  }

  function exportReport() {
    const rows = [
      ["Metric", "Value", "Period"],
      ["Gross order value (ETB)", summary.globalKpis.gov, bounds.label],
      ["Platform commission (ETB)", summary.globalKpis.commission, bounds.label],
      ["Total orders", summary.globalKpis.orders, bounds.label],
      ["Total customers", summary.globalKpis.customers, "Current"],
      ["Registered businesses", summary.globalKpis.businesses, "Current"],
      ["Active deliveries", summary.globalKpis.activeDeliveries, "Current"],
      ["Successful payments (ETB)", summary.finance.successfulPayments, bounds.label],
      ["Pending payments (ETB)", summary.finance.pendingPayments, bounds.label],
      ["Refunds (ETB)", summary.finance.refundTotal, bounds.label],
      ["Outstanding payouts (ETB)", summary.finance.outstandingPayouts, "Current"],
    ];
    const url = URL.createObjectURL(
      new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `gebeta-overview-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Overview report exported (demo CSV)");
  }

  const firstName = data.account.name.split(" ")[0] || "Admin";
  const todayLabel = new Date(nowMs).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="gd-sa-page-stack">
      {/* 1. Global Header */}
      <PageHeader
        eyebrow="SUPER ADMIN PLATFORM OVERVIEW"
        title={`Welcome, ${firstName}`}
        description={`${todayLabel} · ${bounds.label} · Synced ${new Date(lastSyncedIso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`}
        actions={
          <div className="gd-sa-ov-toolbar">
            <select
              aria-label="Overview date range"
              value={preset}
              onChange={(e) => {
                if (isPreset(e.target.value)) setPreset(e.target.value);
              }}
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="custom">Custom</option>
            </select>
            {preset === "custom" && (
              <>
                <input
                  type="date"
                  aria-label="Custom start date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                />
                <input
                  type="date"
                  aria-label="Custom end date"
                  min={customFrom || undefined}
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                />
              </>
            )}
            <button
              type="button"
              className="gd-secondary"
              aria-pressed={autoRefresh}
              onClick={() => setAutoRefresh((v) => !v)}
            >
              {autoRefresh ? "Auto: On" : "Auto: Off"}
            </button>
            <button
              type="button"
              className="gd-secondary"
              disabled={refresh.isPending}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh
            </button>
            <Link className="gd-icon-btn" to="/dashboard/notifications" aria-label="Notifications">
              <Bell size={18} />
            </Link>
            <button type="button" className="gd-primary" onClick={exportReport}>
              <Download size={15} aria-hidden="true" />
              Export
            </button>
          </div>
        }
      />

      {/* 2. Platform KPI Cards (6 clickable cards) */}
      <div className="gd-sa-kpi-grid-6">
        <Link className="gd-sa-kpi-link" to="/dashboard/finance">
          <MetricCard
            label="Gross order value"
            value={summary.globalKpis.gov}
            icon={Wallet}
            tone="green"
            format={(v) => formatPrice(Math.round(v))}
            detail={`${bounds.label} · delivered orders`}
            {...(summary.globalKpis.govDelta !== undefined ? { delta: summary.globalKpis.govDelta } : {})}
          />
        </Link>
        <Link className="gd-sa-kpi-link" to="/dashboard/finance/commissions">
          <MetricCard
            label="Platform commission"
            value={summary.globalKpis.commission}
            icon={CircleDollarSign}
            tone="plum"
            format={(v) => formatPrice(Math.round(v))}
            detail={`${Math.round(summary.commissionRate * 100)}% of delivered subtotals`}
            {...(summary.globalKpis.commissionDelta !== undefined ? { delta: summary.globalKpis.commissionDelta } : {})}
          />
        </Link>
        <Link className="gd-sa-kpi-link" to="/dashboard/orders">
          <MetricCard
            label="Total orders"
            value={summary.globalKpis.orders}
            icon={ShoppingBag}
            tone="orange"
            detail={`Orders received · ${bounds.label}`}
            {...(summary.globalKpis.ordersDelta !== undefined ? { delta: summary.globalKpis.ordersDelta } : {})}
          />
        </Link>
        <Link className="gd-sa-kpi-link" to="/dashboard/customers">
          <MetricCard
            label="Total customers"
            value={summary.globalKpis.customers}
            icon={Users}
            tone="blue"
            detail="Registered customer accounts (current)"
            {...(summary.globalKpis.newCustomersDelta !== undefined ? { delta: summary.globalKpis.newCustomersDelta } : {})}
          />
        </Link>
        <Link className="gd-sa-kpi-link" to="/dashboard/businesses">
          <MetricCard
            label="Registered businesses"
            value={summary.globalKpis.businesses}
            icon={Store}
            tone="green"
            detail={`${summary.marketplace.openBusinesses} currently open`}
          />
        </Link>
        <Link className="gd-sa-kpi-link" to="/dashboard/delivery">
          <MetricCard
            label="Active deliveries"
            value={summary.globalKpis.activeDeliveries}
            icon={Bike}
            tone="orange"
            detail={`${summary.riders.available} riders available now`}
          />
        </Link>
      </div>

      {/* 3. Financial Performance */}
      <OverviewFinanceSection finance={summary.finance} commissionRate={summary.commissionRate} />

      {/* 4. Marketplace Performance */}
      <OverviewMarketplaceSection marketplace={summary.marketplace} />

      {/* 5. Orders & Delivery */}
      <OverviewOrdersDeliverySection
        ordersDelivery={summary.ordersDelivery}
        trendSeries={summary.finance.trendSeries}
      />

      {/* 6–9. Riders, Promotions, Support & Reviews, System Health */}
      <OverviewSecondaryCards
        riders={summary.riders}
        promotions={summary.promotions}
        supportReviews={summary.supportReviews}
        systemHealth={summary.systemHealth}
      />

      {/* 10. Administrative Attention Center */}
      <SectionPanel
        title={`Administrative attention center (${summary.attentionCount})`}
        description="Unresolved cross-module tasks prioritized by severity. Overview links directly to each source workflow."
      >
        {summary.attention.length ? (
          <div className="gd-sa-alert-list">
            {summary.attention.map((alert) => (
              <div className={`gd-sa-alert-row sev-${alert.severity}`} key={alert.id}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{alert.count} · {alert.title}</strong>
                  <small>{alert.module} · Severity: {alert.severity}</small>
                </div>
                <Status
                  value={
                    alert.severity === "critical"
                      ? "urgent"
                      : alert.severity === "high"
                        ? "high"
                        : alert.severity === "medium"
                          ? "pending"
                          : "normal"
                  }
                />
                <Link className="gd-secondary" to={alert.to}>
                  {alert.actionLabel} <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="All clear" text="No unresolved operational or administrative alerts." />
        )}
      </SectionPanel>

      {/* 11. Recent Platform Activity */}
      <SectionPanel
        title="Recent platform activity"
        description="Latest cross-module administrative events."
        action={
          <Link className="gd-text-btn" to="/dashboard/activity">
            View complete Activity Log <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      >
        {summary.recentActivity.length ? (
          <div className="gd-sa-event-list">
            {summary.recentActivity.map((log) => (
              <div className="gd-sa-event-item" key={log.id}>
                <strong>{log.title}</strong>
                {log.after && <p>{log.after}</p>}
                <small>
                  {data.accounts.find((a) => a.id === log.accountId)?.name ?? log.accountId} ·{" "}
                  {log.resource ?? "workspace"} · <RelativeTime date={log.date} />
                </small>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="No recent activity" text="Actions performed in the workspace will appear here." />
        )}
      </SectionPanel>

      {/* Quick Navigation Shortcuts */}
      <SectionPanel title="Quick actions" description="Direct shortcuts to management workflows.">
        <div className="gd-sa-quick-actions">
          <Link className="gd-secondary" to="/dashboard/orders">View all orders</Link>
          <Link className="gd-secondary" to="/dashboard/delivery">Open dispatch</Link>
          <Link className="gd-secondary" to="/dashboard/businesses/applications">Review applications</Link>
          <Link className="gd-secondary" to="/dashboard/finance/receipts">Review receipts</Link>
          <Link className="gd-secondary" to="/dashboard/riders">Manage riders</Link>
          <Link className="gd-secondary" to="/dashboard/support">Open support tickets</Link>
        </div>
      </SectionPanel>
    </div>
  );
}
