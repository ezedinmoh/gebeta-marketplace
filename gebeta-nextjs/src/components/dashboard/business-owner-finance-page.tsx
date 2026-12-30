import { useMemo, useState } from "react";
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
import { RefreshCw } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type {
  BusinessChartGranularity,
  BusinessDatePreset,
} from "@/services/dashboard/business-dashboard-metrics";
import {
  computeOwnerFinanceMetrics,
  resolveOwnerFinanceSection,
  type OwnerFinanceSection,
} from "@/services/dashboard/business-finance-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  OwnerFinanceCommissionPanel,
  OwnerFinanceOrdersPanel,
  OwnerFinancePaymentsPanel,
} from "./business-owner-finance-panels";
import {
  OwnerFinancePayoutsTab,
  OwnerFinanceRefundsTab,
  OwnerFinanceReportsTab,
} from "./business-owner-finance-details";
import { useDashboardRefresh } from "./hooks";
import { DemoBadge, Empty, Panel } from "./shared";

const TABS: Array<{ id: OwnerFinanceSection; label: string }> = [
  { id: "overview", label: "Finance Overview" },
  { id: "orders", label: "Orders & Revenue" },
  { id: "payments", label: "Payments & Transactions" },
  { id: "commission", label: "Commission & Deductions" },
  { id: "payouts", label: "Payouts & Settlements" },
  { id: "refunds", label: "Refunds & Disputes" },
  { id: "reports", label: "Financial Reports" },
];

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

function Kpi({ label, value, deltaPct, onClick }: { label: string; value: string; deltaPct: number | null; onClick: () => void }) {
  return (
    <button type="button" className="gd-bo-kpi" style={{ textAlign: "left", cursor: "pointer" }} onClick={onClick}>
      <span className="gd-bo-kpi-top">{label}</span>
      <strong>{value}</strong>
      <span className={`gd-bo-delta ${deltaPct !== null && deltaPct > 0 ? "is-up" : deltaPct !== null && deltaPct < 0 ? "is-down" : ""}`}>
        {deltaPct === null ? "Current period" : `${deltaPct > 0 ? "↑ +" : deltaPct < 0 ? "↓ " : "→ "}${deltaPct}% vs prior`}
      </span>
    </button>
  );
}

export function BusinessOwnerFinancePage({ data, section }: { data: DashboardData; section?: string }) {
  const refresh = useDashboardRefresh();
  const [nowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<OwnerFinanceSection>(() => resolveOwnerFinanceSection(section));
  const [branchId, setBranchId] = useState("all");
  const [datePreset, setDatePreset] = useState<BusinessDatePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [granularity, setGranularity] = useState<BusinessChartGranularity>("monthly");

  const finConfig = data.businessFinanceConfig;
  const metrics = useMemo(
    () =>
      computeOwnerFinanceMetrics({
        vendors: data.vendors,
        orders: data.orders,
        payments: data.payments,
        refunds: data.refunds,
        settlements: data.settlements,
        payoutRuns: data.businessPayoutRuns,
        disputes: data.businessDisputes,
        commissionRate: finConfig?.commissionRate ?? 10,
        ...(finConfig?.commissionBase ? { commissionBase: finConfig.commissionBase } : {}),
        datePreset,
        customFrom,
        customTo,
        granularity,
        branchId,
        nowMs,
      }),
    [data, finConfig, datePreset, customFrom, customTo, granularity, branchId, nowMs],
  );

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">BUSINESS OWNER · FINANCE (READ-ONLY)</span>
          <h1>Finance & Payments</h1>
          <p>
            {metrics.selectedBranchId === "all" ? `All Branches (${metrics.branches.length})` : metrics.branches.find((b) => b.id === metrics.selectedBranchId)?.name} ·{" "}
            {metrics.bounds.label} · Reconciliation, refunds & payouts managed by Gebeta Finance.
          </p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-secondary" onClick={() => refresh.mutate()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Finance sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      <div className="gd-bo-ord-filters">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Filter by branch">
          <option value="all">All Branches ({metrics.branches.length})</option>
          {metrics.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select value={datePreset} onChange={(e) => setDatePreset(e.target.value as BusinessDatePreset)} aria-label="Date range">
          {DATE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        {datePreset === "custom" && (
          <div className="gd-bo-custom-dates">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} aria-label="Start date" />
            <span>to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} aria-label="End date" />
          </div>
        )}
      </div>

      {tab === "overview" && (
        <div className="gd-bb-stack">
          <div className="gd-bo-kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
            <Kpi label="Total gross sales" value={formatPrice(metrics.kpis.totalGrossSales.value)} deltaPct={metrics.kpis.totalGrossSales.deltaPct} onClick={() => setTab("orders")} />
            <Kpi label="Total orders" value={String(metrics.kpis.totalOrders.value)} deltaPct={metrics.kpis.totalOrders.deltaPct} onClick={() => setTab("orders")} />
            <Kpi label="Paid orders" value={String(metrics.kpis.paidOrders.value)} deltaPct={metrics.kpis.paidOrders.deltaPct} onClick={() => setTab("payments")} />
            <Kpi label="Unpaid orders" value={String(metrics.kpis.unpaidOrders.value)} deltaPct={null} onClick={() => setTab("payments")} />
            <Kpi label="Net sales" value={formatPrice(metrics.kpis.netSales.value)} deltaPct={metrics.kpis.netSales.deltaPct} onClick={() => setTab("orders")} />
            <Kpi label="Platform commission" value={formatPrice(metrics.kpis.platformCommission.value)} deltaPct={metrics.kpis.platformCommission.deltaPct} onClick={() => setTab("commission")} />
            <Kpi label="Total refunds" value={formatPrice(metrics.kpis.totalRefunds.value)} deltaPct={metrics.kpis.totalRefunds.deltaPct} onClick={() => setTab("refunds")} />
            <Kpi label="Net payable" value={formatPrice(metrics.kpis.netPayable.value)} deltaPct={metrics.kpis.netPayable.deltaPct} onClick={() => setTab("payouts")} />
            <Kpi label="Paid out" value={formatPrice(metrics.kpis.paidOut.value)} deltaPct={null} onClick={() => setTab("payouts")} />
            <Kpi label="Pending payout" value={formatPrice(metrics.kpis.pendingPayout.value)} deltaPct={null} onClick={() => setTab("payouts")} />
          </div>

          <div className="gd-bo-grid-2">
            <Panel
              title="Revenue & previous-period comparison"
              action={
                <div className="gd-bo-periods">
                  {GRANULARITIES.map((g) => (
                    <button key={g.id} type="button" aria-pressed={granularity === g.id} onClick={() => setGranularity(g.id)}>{g.label}</button>
                  ))}
                </div>
              }
            >
              <div className="gd-bo-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={metrics.trendSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number, n: string) => [formatPrice(v), n === "revenue" ? "Current" : "Previous"]} />
                    <Area type="monotone" dataKey="revenue" stroke="var(--gd-plum)" fill="var(--gd-plum)" fillOpacity={0.14} isAnimationActive={false} />
                    <Line type="monotone" dataKey="previousRevenue" stroke="var(--gd-muted)" strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel title="Paid vs unpaid orders">
              <div className="gd-bo-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.trendSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="paidOrders" name="Paid" fill="var(--gd-green)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="unpaidOrders" name="Unpaid" fill="var(--gd-orange)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel title="Recent financial activity">
            {metrics.activity.length ? (
              <div className="gd-bb-meta-list">
                {metrics.activity.map((item) => (
                  <div className="gd-bb-meta-row" key={item.id}>
                    <span><strong>{item.title}</strong> · {item.detail}</span>
                    <small>{new Date(item.timestamp).toLocaleDateString()}</small>
                  </div>
                ))}
              </div>
            ) : <Empty text="No financial events in the selected period." />}
          </Panel>
        </div>
      )}

      {tab === "orders" && <OwnerFinanceOrdersPanel metrics={metrics} />}
      {tab === "payments" && <OwnerFinancePaymentsPanel metrics={metrics} />}
      {tab === "commission" && <OwnerFinanceCommissionPanel metrics={metrics} />}
      {tab === "payouts" && <OwnerFinancePayoutsTab metrics={metrics} />}
      {tab === "refunds" && <OwnerFinanceRefundsTab metrics={metrics} />}
      {tab === "reports" && <OwnerFinanceReportsTab metrics={metrics} />}
    </div>
  );
}
