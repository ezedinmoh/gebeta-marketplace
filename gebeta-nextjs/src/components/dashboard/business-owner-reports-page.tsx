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
import type { BusinessDatePreset } from "@/services/dashboard/business-dashboard-metrics";
import {
  computeOwnerReports,
  type OwnerReportSection,
} from "@/services/dashboard/business-owner-reports-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { OwnerReportsTabPanels } from "./business-owner-reports-panels";
import { useDashboardRefresh } from "./hooks";
import { DemoBadge, Panel } from "./shared";

const SECTIONS: Array<{ id: OwnerReportSection; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "sales", label: "Sales & Revenue" },
  { id: "orders", label: "Orders" },
  { id: "products", label: "Products & Menus" },
  { id: "branches", label: "Branches" },
  { id: "customers", label: "Customers" },
  { id: "promotions", label: "Promotions" },
  { id: "satisfaction", label: "Satisfaction" },
  { id: "exports", label: "Reports & Exports" },
];

const DATE_PRESETS: Array<{ id: BusinessDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom Range" },
];

export function BusinessOwnerReportsPage({ data }: { data: DashboardData }) {
  const refresh = useDashboardRefresh();
  const [nowMs] = useState(() => Date.now());
  const [section, setSection] = useState<OwnerReportSection>("overview");
  const [branchId, setBranchId] = useState("all");
  const [datePreset, setDatePreset] = useState<BusinessDatePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [comparePrev, setComparePrev] = useState(true);

  const finConfig = data.businessFinanceConfig;
  const report = useMemo(
    () =>
      computeOwnerReports({
        vendors: data.vendors,
        products: data.products,
        orders: data.orders,
        refunds: data.refunds,
        reviews: data.businessReviews,
        promotions: data.promotions,
        menus: data.businessMenus,
        commissionRate: finConfig?.commissionRate ?? 10,
        ...(finConfig?.commissionBase ? { commissionBase: finConfig.commissionBase } : {}),
        datePreset,
        customFrom,
        customTo,
        branchId,
        categoryFilter,
        productFilter,
        nowMs,
      }),
    [data, finConfig, datePreset, customFrom, customTo, branchId, categoryFilter, productFilter, nowMs],
  );

  const kpiCards: Array<{ label: string; value: string; delta: number | null; target: OwnerReportSection }> = [
    { label: "Total revenue", value: formatPrice(report.kpis.totalRevenue.value), delta: report.kpis.totalRevenue.deltaPct, target: "sales" },
    { label: "Total orders", value: String(report.kpis.totalOrders.value), delta: report.kpis.totalOrders.deltaPct, target: "orders" },
    { label: "Completed orders", value: String(report.kpis.completedOrders.value), delta: report.kpis.completedOrders.deltaPct, target: "orders" },
    { label: "Avg order value", value: formatPrice(report.kpis.aov.value), delta: report.kpis.aov.deltaPct, target: "sales" },
    { label: "Average rating", value: `${report.kpis.avgRating.value.toFixed(1)} ★`, delta: report.kpis.avgRating.deltaPct, target: "satisfaction" },
    { label: "New customers", value: String(report.kpis.newCustomers.value), delta: report.kpis.newCustomers.deltaPct, target: "customers" },
    { label: "Returning customers", value: String(report.kpis.returningCustomers.value), delta: report.kpis.returningCustomers.deltaPct, target: "customers" },
    { label: "Completion rate", value: `${report.kpis.completionRate.value}%`, delta: report.kpis.completionRate.deltaPct, target: "orders" },
  ];

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">BUSINESS OWNER · REPORTS & ANALYTICS</span>
          <h1>Reports & Analytics</h1>
          <p>{report.selectedBranchLabel} · {report.bounds.label} · Own business only (settlements managed in Finance).</p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-secondary" onClick={() => setSection("exports")}>Export report</button>
          <button type="button" className="gd-secondary" onClick={() => refresh.mutate()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Reports sections">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={section === s.id} onClick={() => setSection(s.id)}>{s.label}</button>
        ))}
      </div>

      <div className="gd-bo-ord-filters">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Filter by branch">
          <option value="all">All Branches ({report.branches.length})</option>
          {report.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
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
        {(section === "sales" || section === "products") && (
          <>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setProductFilter("all");
              }}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {report.categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} aria-label="Filter by product">
              <option value="all">All products</option>
              {report.productOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </>
        )}
        <label style={{ fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: 5 }}>
          <input type="checkbox" checked={comparePrev} onChange={(e) => setComparePrev(e.target.checked)} /> Compare with previous period
        </label>
      </div>

      {section === "overview" ? (
        <div className="gd-bb-stack">
          <div className="gd-bb-grid-4">
            {kpiCards.map((k) => (
              <button key={k.label} type="button" className="gd-bo-kpi" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setSection(k.target)}>
                <span className="gd-bo-kpi-top">{k.label}</span>
                <strong>{k.value}</strong>
                <span className={`gd-bo-delta ${k.delta !== null && k.delta > 0 ? "is-up" : k.delta !== null && k.delta < 0 ? "is-down" : ""}`}>
                  {k.delta === null ? "New vs prior" : `${k.delta > 0 ? "↑ +" : k.delta < 0 ? "↓ " : "→ "}${k.delta}% vs prior`}
                </span>
              </button>
            ))}
          </div>
          <div className="gd-bo-grid-2">
            <Panel title="Revenue over time">
              <div className="gd-bo-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={report.salesSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number, n: string) => [formatPrice(v), n === "revenue" ? "Current" : "Previous"]} />
                    <Area type="monotone" dataKey="revenue" stroke="var(--gd-plum)" fill="var(--gd-plum)" fillOpacity={0.14} isAnimationActive={false} />
                    {comparePrev && <Line type="monotone" dataKey="previousRevenue" stroke="var(--gd-muted)" strokeDasharray="4 4" dot={false} isAnimationActive={false} />}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Revenue by branch">
              <div className="gd-bo-chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.branchAnalytics} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="branchName" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => formatPrice(v)} />
                    <Bar dataKey="revenue" fill="var(--gd-plum)" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
        </div>
      ) : (
        <OwnerReportsTabPanels section={section} report={report} />
      )}
    </div>
  );
}
