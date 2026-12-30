"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BadgePercent,
  Banknote,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import {
  computeFinanceOverview,
  defaultFinanceFilters,
  getEffectiveCommissionBase,
  type FinanceFilters,
} from "@/services/dashboard/finance-rules";
import { useDashboardRefresh } from "../hooks";
import { csvCell } from "./hooks";
import { FinanceCommissionTab } from "./finance-commission-tab";
import { FinancePaymentsTab } from "./finance-payments-tab";
import { FinancePayoutsTab } from "./finance-payouts-tab";
import { FinanceRefundsTab } from "./finance-refunds-tab";
import { type SuperAdminPageProps } from "./page-utils";
import {
  DateRangePicker,
  InlineNotice,
  LoadingButton,
  MetricCard,
  PageHeader,
  RelativeTime,
  SectionPanel,
  Status,
  useSuperAdminRange,
} from "./ui";

type FinanceTab = "overview" | "payments" | "payouts" | "refunds" | "commission";

function resolveTab(section?: string): FinanceTab {
  if (section === "payments" || section === "receipts") return "payments";
  if (section === "settlements" || section === "payouts") return "payouts";
  if (section === "refunds" || section === "disputes") return "refunds";
  if (section === "commissions" || section === "commission") return "commission";
  return "overview";
}

function deltaNote(current: number, previous: number, fallback: string): string {
  if (previous <= 0) return fallback;
  const pct = Math.round(((current - previous) / previous) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}% vs prev · ${fallback}`;
}

export function SuperAdminFinancePage({ data, section }: SuperAdminPageProps) {
  const { days } = useSuperAdminRange();
  const refresh = useDashboardRefresh();
  const [nowMs] = useState(() => Date.now());
  const [filters, setFilters] = useState<FinanceFilters>(() => defaultFinanceFilters(days));
  const [activeTab, setActiveTab] = useState<FinanceTab>(() => resolveTab(section));
  const effectiveTab = section ? resolveTab(section) : activeTab;

  const currentFilters = useMemo(() => ({ ...filters, days }), [filters, days]);

  const overview = useMemo(
    () =>
      computeFinanceOverview({
        orders: data.orders,
        payments: data.payments,
        refunds: data.refunds,
        settlements: data.settlements,
        payoutRuns: data.superAdmin?.payoutRuns ?? [],
        disputes: data.superAdmin?.disputes ?? [],
        vendors: data.vendors,
        globalRate: data.platformSettings?.commission ?? 10,
        baseConfig: getEffectiveCommissionBase(data.platformSettings),
        filters: currentFilters,
        nowMs,
      }),
    [data, currentFilters, nowMs],
  );

  function exportSummaryCsv() {
    const header = ["Business", "Zone", "Orders", "Eligible Gross (ETB)", "Commission (ETB)", "Refunds (ETB)", "Net Earnings (ETB)", "Settlement Status"];
    const body = overview.commissionRows.map((r) => [
      r.business,
      r.zone,
      r.orders,
      r.eligibleGross,
      r.commission,
      r.refunds,
      r.netEarnings,
      r.settlementStatus,
    ]);
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-finance-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${body.length} business ledger row(s) (demo CSV)`);
  }

  const paymentChart = [
    { name: "Successful", count: overview.paymentStats.successful },
    { name: "Pending", count: overview.paymentStats.pending + overview.paymentStats.pendingVerification },
    { name: "Failed", count: overview.paymentStats.failed },
    { name: "Cancelled", count: overview.paymentStats.cancelled + overview.paymentStats.expired + overview.paymentStats.reversed },
  ];

  const statusChoices: Array<[string, string]> =
    effectiveTab === "payments"
      ? [
          ["all", "All payment statuses"],
          ["successful", "Successful"],
          ["pending_verification", "Pending verification"],
          ["pending", "Pending"],
          ["failed", "Failed"],
          ["cancelled", "Cancelled"],
          ["expired", "Expired"],
          ["reversed", "Reversed"],
        ]
      : effectiveTab === "payouts"
        ? [
            ["all", "All payout statuses"],
            ["pending", "Pending"],
            ["review", "In review"],
            ["approved", "Approved"],
            ["processing", "Processing"],
            ["paid", "Paid"],
            ["held", "Held"],
            ["failed", "Failed"],
          ]
        : [
            ["all", "All statuses"],
            ["pending", "Pending"],
            ["approved", "Approved"],
            ["processing", "Processing"],
            ["successful", "Successful"],
            ["rejected", "Rejected"],
            ["open", "Open dispute"],
            ["under_review", "Under review"],
            ["investigating", "Investigating"],
            ["evidence_required", "Evidence required"],
            ["awaiting_provider", "Awaiting provider"],
            ["resolved", "Resolved"],
            ["closed", "Closed"],
          ];

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        title="Finance"
        description="Unified financial control center for payments, manual monthly payouts, refunds, disputes, and global commission (ETB · Demo)."
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <DateRangePicker />
            <button className="gd-secondary" onClick={exportSummaryCsv}>
              <Download size={14} /> Export CSV
            </button>
            <LoadingButton
              className="gd-secondary"
              pending={refresh.isPending}
              onClick={() => refresh.mutate()}
            >
              <RefreshCw size={14} /> Refresh
            </LoadingButton>
          </div>
        }
      />

      <div className="gd-sa-tabs" role="tablist" aria-label="Finance sections">
        <Link to="/dashboard/finance" activeOptions={{ exact: true }} activeProps={{}} className={effectiveTab === "overview" ? "active" : ""} onClick={() => setActiveTab("overview")}>
          Overview
        </Link>
        <Link to="/dashboard/finance/payments" activeOptions={{ exact: true }} activeProps={{}} className={effectiveTab === "payments" ? "active" : ""} onClick={() => setActiveTab("payments")}>
          Payments
        </Link>
        <Link to="/dashboard/payouts" activeOptions={{ exact: true }} activeProps={{}} className={effectiveTab === "payouts" ? "active" : ""} onClick={() => setActiveTab("payouts")}>
          Payouts
        </Link>
        <Link to="/dashboard/refunds" activeOptions={{ exact: true }} activeProps={{}} className={effectiveTab === "refunds" ? "active" : ""} onClick={() => setActiveTab("refunds")}>
          Refunds & Disputes
        </Link>
        <Link to="/dashboard/finance/commissions" activeOptions={{ exact: true }} activeProps={{}} className={effectiveTab === "commission" ? "active" : ""} onClick={() => setActiveTab("commission")}>
          Commission
        </Link>
      </div>

      <div className="gd-sa-toolbar" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input
          aria-label="Search finance records"
          placeholder="Search transaction, order, business, or reference…"
          value={filters.q}
          onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          style={{ minWidth: 220, flex: "1 1 240px" }}
        />
        <select
          aria-label="Filter by business"
          value={filters.businessId}
          onChange={(e) => setFilters((f) => ({ ...f, businessId: e.target.value }))}
        >
          <option value="all">All businesses</option>
          {data.vendors.map((v) => (
            <option key={v.id} value={v.id}>{v.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter by payment method"
          value={filters.method}
          onChange={(e) => setFilters((f) => ({ ...f, method: e.target.value }))}
        >
          <option value="all">All methods</option>
          <option value="chapa">Chapa</option>
          <option value="direct_transfer">Direct Money Transfer</option>
        </select>
        {effectiveTab !== "overview" && effectiveTab !== "commission" && (
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          >
            {statusChoices.map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        )}
        <span className="gd-sa-kpi-note" style={{ margin: 0 }}>Currency: ETB</span>
      </div>

      {effectiveTab === "overview" && (
        <div className="gd-sa-page-stack">
          <InlineNotice tone="info" title="Separate financial metrics · Demo ledger">
            Gross Order Value (GOV), collected payments, platform commission, and business earnings are kept separate. Refunds and payouts are never counted as new revenue. No live bank or Chapa transfers run in this demo.
          </InlineNotice>

          <div className="gd-sa-grid-4">
            <MetricCard label="Gross Order Value (GOV)" value={overview.kpis.gov} icon={Wallet} tone="green" format={(v) => formatPrice(Math.round(v))} detail={deltaNote(overview.kpis.gov, overview.previousKpis.gov, "Delivered orders")} />
            <MetricCard label="Successful payments" value={overview.kpis.successfulPayments} icon={CheckCircle2} tone="green" format={(v) => formatPrice(Math.round(v))} detail={deltaNote(overview.kpis.successfulPayments, overview.previousKpis.successfulPayments, `${overview.paymentStats.successRate}% rate`)} />
            <MetricCard label="Platform commission" value={overview.kpis.platformCommission} icon={BadgePercent} tone="plum" format={(v) => formatPrice(Math.round(v))} detail={deltaNote(overview.kpis.platformCommission, overview.previousKpis.platformCommission, `${data.platformSettings?.commission ?? 10}% global`)} />
            <MetricCard label="Business earnings" value={overview.kpis.businessEarnings} icon={Building2} tone="blue" format={(v) => formatPrice(Math.round(v))} detail="Net after commission & refunds" />
            <MetricCard label="Payouts completed" value={overview.kpis.payoutsCompleted} icon={Banknote} tone="green" format={(v) => formatPrice(Math.round(v))} detail="Manual monthly runs marked paid" />
            <MetricCard label="Pending payouts" value={overview.kpis.pendingPayouts} icon={Clock3} tone="orange" format={(v) => formatPrice(Math.round(v))} detail="Awaiting manual review/transfer" />
            <MetricCard label="Total refunds" value={overview.kpis.totalRefunds} icon={RotateCcw} tone="blue" format={(v) => formatPrice(Math.round(v))} detail={deltaNote(overview.kpis.totalRefunds, overview.previousKpis.totalRefunds, "Requests & completed")} />
            <MetricCard label="Outstanding disputes" value={overview.kpis.outstandingDisputes} icon={ShieldAlert} tone="red" format={(v) => formatPrice(Math.round(v))} detail={`${overview.kpis.outstandingDisputeCount} open case(s)`} />
          </div>

          <div className="gd-sa-grid-2-wide">
            <SectionPanel title="Commission vs business earnings trend" description="Computed from integer santim ledgers across the selected date window.">
              <div className="gd-sa-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.trendSeries} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => formatPrice(value)} contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                    <Area type="monotone" dataKey="earnings" name="Business earnings" stroke="var(--gd-green)" strokeWidth={2} fill="var(--gd-green)" fillOpacity={0.14} />
                    <Area type="monotone" dataKey="commission" name="Gebeta commission" stroke="var(--gd-plum)" strokeWidth={2} fill="var(--gd-plum)" fillOpacity={0.18} />
                    <Area type="monotone" dataKey="refunds" name="Refunds" stroke="#dc2626" strokeWidth={1.5} fill="none" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </SectionPanel>

            <SectionPanel title="Payment outcomes" description="Success vs pending, failed, and cancelled transactions.">
              <div className="gd-sa-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paymentChart} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                    <Bar dataKey="count" fill="var(--gd-plum)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionPanel>
          </div>

          <div className="gd-sa-grid-2">
            <SectionPanel title="Financial attention center" description="Items requiring Finance admin action.">
              <div className="gd-sa-attention">
                {overview.attention.length ? (
                  overview.attention.map((item) => (
                    <Link
                      key={item.id}
                      className="gd-sa-attention-row"
                      to={
                        item.tab === "payments"
                          ? "/dashboard/finance/payments"
                          : item.tab === "payouts"
                            ? "/dashboard/payouts"
                            : item.tab === "refunds"
                              ? "/dashboard/refunds"
                              : "/dashboard/finance/commissions"
                      }
                    >
                      <AlertTriangle size={16} />
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </div>
                      <Status value={item.severity} />
                    </Link>
                  ))
                ) : (
                  <div className="gd-sa-attention-row">
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>All clear</strong>
                      <small>No pending Finance discrepancies or overdue actions in this filter.</small>
                    </div>
                  </div>
                )}
              </div>
            </SectionPanel>

            <SectionPanel
              title="Recent financial activity"
              description="Consolidated payments, payouts, refunds, and disputes."
              action={<Link className="gd-text-btn" to="/dashboard/finance/payments">Payments <ArrowRight size={14} /></Link>}
            >
              <div className="gd-sa-attention">
                {overview.feed.length ? (
                  overview.feed.slice(0, 8).map((item) => (
                    <div key={item.id} className="gd-sa-attention-row">
                      <ReceiptText size={15} />
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.subtitle} · <RelativeTime date={item.date} /></small>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong>{formatPrice(item.amount)}</strong>
                        <div><Status value={item.status} /></div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="gd-sa-kpi-note">No financial events in the selected filter window.</p>
                )}
              </div>
            </SectionPanel>
          </div>
        </div>
      )}

      {effectiveTab === "payments" && (
        <FinancePaymentsTab
          data={data}
          overview={overview}
          filters={currentFilters}
          nowMs={nowMs}
          receiptsOnly={section === "receipts"}
        />
      )}

      {effectiveTab === "payouts" && (
        <FinancePayoutsTab data={data} overview={overview} filters={currentFilters} />
      )}

      {effectiveTab === "refunds" && (
        <FinanceRefundsTab data={data} filters={currentFilters} nowMs={nowMs} />
      )}

      {effectiveTab === "commission" && (
        <FinanceCommissionTab data={data} overview={overview} />
      )}
    </div>
  );
}

export function SuperAdminPayoutsPage(props: SuperAdminPageProps) {
  return <SuperAdminFinancePage {...props} section={props.section === "commissions" ? "commissions" : "payouts"} />;
}

export function SuperAdminDisputesPage(props: SuperAdminPageProps) {
  return <SuperAdminFinancePage {...props} section="refunds" />;
}
