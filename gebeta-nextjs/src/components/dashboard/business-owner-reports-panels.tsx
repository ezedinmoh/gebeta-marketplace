"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { Download, Printer, X } from "lucide-react";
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
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import type {
  OwnerReportSection,
  computeOwnerReports,
} from "@/services/dashboard/business-owner-reports-rules";
import { csvCell } from "./super-admin/hooks";
import { Empty, Panel } from "./shared";

type ReportsData = ReturnType<typeof computeOwnerReports>;

function exportCsv(filename: string, header: string[], body: Array<Array<string | number>>) {
  const url = URL.createObjectURL(
    new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${filename} (${body.length} row(s))`);
}

export function OwnerReportsTabPanels({ section, report }: { section: OwnerReportSection; report: ReportsData }) {
  const [detailId, setDetailId] = useState<string | null>(null);

  if (section === "sales") {
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Gross sales</span><strong>{formatPrice(report.financeBreakdown.grossSales)}</strong></div>
          <div className="gd-bb-stat"><span>Refund deductions</span><strong>− {formatPrice(report.financeBreakdown.refundTotal)}</strong></div>
          <div className="gd-bb-stat"><span>Commission</span><strong>− {formatPrice(report.financeBreakdown.commissionTotal)}</strong></div>
          <div className="gd-bb-stat"><span>Net payable</span><strong>{formatPrice(report.financeBreakdown.netPayable)}</strong></div>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Orders & AOV trend">
            <div className="gd-bo-chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={report.salesSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: number, n: string) => [n === "aov" ? formatPrice(v) : `${v} orders`, n === "aov" ? "AOV" : "Orders"]} />
                  <Bar yAxisId="left" dataKey="orders" fill="var(--gd-plum)" fillOpacity={0.35} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  <Line yAxisId="right" type="monotone" dataKey="aov" stroke="var(--gd-plum)" dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Revenue by product">
            {report.productsAnalytics.bestProducts.length ? (
              <div className="gd-bb-meta-list">
                {report.productsAnalytics.bestProducts.slice(0, 6).map((item) => (
                  <div className="gd-bb-meta-row" key={item.id}>
                    <span>{item.name} ({item.units} units)</span>
                    <strong>{formatPrice(item.revenue)}</strong>
                  </div>
                ))}
              </div>
            ) : <Empty text="No product sales match current filters." />}
          </Panel>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Revenue by category">
            {report.productsAnalytics.byCategory.length ? (
              <div className="gd-bb-meta-list">
                {report.productsAnalytics.byCategory.map((c) => (
                  <div className="gd-bb-meta-row" key={c.category}><span>{c.category} ({c.units} units)</span><strong>{formatPrice(c.revenue)}</strong></div>
                ))}
              </div>
            ) : <Empty text="No category sales in selected period." />}
          </Panel>
          <Panel title="Peak days & hours">
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Busiest day</span><strong>{report.peakDay.day} ({report.peakDay.orders} orders)</strong></div>
              <div className="gd-bb-meta-row"><span>Peak hour</span><strong>{report.peakHourLabel}</strong></div>
              {report.dayCounts.map((d) => (
                <div className="gd-bb-meta-row" key={d.day}><span>{d.day}</span><strong>{d.orders} orders · {formatPrice(d.revenue)}</strong></div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  if (section === "orders") {
    const o = report.ordersAnalytics;
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Completed</span><strong>{o.completed}</strong></div>
          <div className="gd-bb-stat"><span>Cancelled</span><strong>{o.cancelled}</strong></div>
          <div className="gd-bb-stat"><span>Avg prep time</span><strong>{o.avgPrepMinutes} min</strong></div>
          <div className="gd-bb-stat"><span>Rejection rate</span><strong>{o.rejectionRate}%</strong></div>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Orders by status">
            <div className="gd-bb-meta-list">
              {o.byStatus.map((s) => <div className="gd-bb-meta-row" key={s.status}><span>{s.status}</span><strong>{s.count}</strong></div>)}
            </div>
          </Panel>
          <Panel title="Cancellation reasons">
            {o.cancelReasons.length ? (
              <div className="gd-bb-meta-list">
                {o.cancelReasons.map((r) => <div className="gd-bb-meta-row" key={r.reason}><span>{r.reason}</span><strong>{r.count}</strong></div>)}
              </div>
            ) : <Empty text="No cancelled orders in selected period." />}
          </Panel>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Orders by branch">
            <div className="gd-bb-meta-list">
              {report.branchAnalytics.map((b) => (
                <div className="gd-bb-meta-row" key={b.branchId}>
                  <span>{b.branchName} ({b.avgPrepMinutes}m prep)</span>
                  <strong>{b.orders} orders · {b.cancellationRate}% cancel</strong>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Peak ordering periods">
            <div className="gd-bb-meta-list">
              <div className="gd-bb-meta-row"><span>Busiest day</span><strong>{report.peakDay.day} ({report.peakDay.orders} orders)</strong></div>
              <div className="gd-bb-meta-row"><span>Peak hour</span><strong>{report.peakHourLabel}</strong></div>
              <div className="gd-bb-meta-row"><span>Avg completion time</span><strong>{o.avgCompletionMinutes} min</strong></div>
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  if (section === "products") {
    const p = report.productsAnalytics;
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-2">
          <Panel title="Best-selling products">
            {p.bestProducts.length ? (
              <div className="gd-bb-meta-list">
                {p.bestProducts.map((item) => (
                  <div className="gd-bb-meta-row" key={item.id}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      {item.image && <img src={item.image} alt={item.name} width={28} height={28} style={{ borderRadius: 6, objectFit: "cover" }} />}
                      <span><strong>{item.name}</strong> ({item.units} sold)</span>
                    </span>
                    <strong>{formatPrice(item.revenue)} · {item.trendPct === null ? "New" : `${item.trendPct > 0 ? "+" : ""}${item.trendPct}%`}</strong>
                  </div>
                ))}
              </div>
            ) : <Empty text="No completed product sales yet." />}
          </Panel>
          <Panel title="Lowest-selling products">
            <div className="gd-bb-meta-list">
              {p.lowestProducts.map((item) => (
                <div className="gd-bb-meta-row" key={item.id}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    {item.image && <img src={item.image} alt={item.name} width={28} height={28} style={{ borderRadius: 6, objectFit: "cover" }} />}
                    <span>{item.name} ({item.available ? "Available" : "Unavailable"})</span>
                  </span>
                  <strong>{item.units} sold · {formatPrice(item.revenue)}</strong>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        {p.menuPerf.length > 0 && (
          <Panel title="Menu performance">
            <div className="gd-bb-meta-list">
              {p.menuPerf.map((m) => (
                <div className="gd-bb-meta-row" key={m.id}><span>{m.name} ({m.products} items)</span><strong>{m.units} sold · {formatPrice(m.revenue)}</strong></div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    );
  }

  if (section === "branches") {
    return (
      <Panel title="Branch performance ranking">
        <div className="gd-bb-table-wrap">
          <table className="gd-bb-table">
            <thead><tr><th>Branch</th><th>Revenue</th><th>Orders</th><th>AOV</th><th>Completion</th><th>Cancel rate</th><th>Prep</th><th>Rating</th><th>Trend</th></tr></thead>
            <tbody>
              {report.branchAnalytics.map((b) => (
                <tr key={b.branchId}>
                  <td><strong>{b.branchName}</strong></td>
                  <td>{formatPrice(b.revenue)}</td>
                  <td>{b.orders}</td>
                  <td>{formatPrice(b.aov)}</td>
                  <td>{b.completionRate}%</td>
                  <td>{b.cancellationRate}%</td>
                  <td>{b.avgPrepMinutes}m</td>
                  <td>{b.rating.toFixed(1)} ★</td>
                  <td>{b.deltaPct === null ? "New" : `${b.deltaPct > 0 ? "+" : ""}${b.deltaPct}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    );
  }

  if (section === "customers") {
    const c = report.customerAnalytics;
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Total served</span><strong>{c.totalServed}</strong></div>
          <div className="gd-bb-stat"><span>New / Returning</span><strong>{c.newCustomers} / {c.returningCustomers}</strong></div>
          <div className="gd-bb-stat"><span>Repeat rate</span><strong>{c.repeatRate}%</strong></div>
          <div className="gd-bb-stat"><span>Avg spend / freq</span><strong>{formatPrice(c.avgCustomerSpend)} · {c.avgOrderFrequency}x</strong></div>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Most active customers (privacy masked)">
            {c.mostActiveCustomers.length ? (
              <div className="gd-bb-meta-list">
                {c.mostActiveCustomers.map((row) => (
                  <div className="gd-bb-meta-row" key={row.id}><span>{row.label} ({row.orders} orders)</span><strong>{formatPrice(row.spend)}</strong></div>
                ))}
              </div>
            ) : <Empty text="No delivered customer orders yet." />}
          </Panel>
          <Panel title="Customers by branch">
            <div className="gd-bb-meta-list">
              {c.byBranch.map((b) => <div className="gd-bb-meta-row" key={b.branchName}><span>{b.branchName}</span><strong>{b.customers} customers</strong></div>)}
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  if (section === "promotions") {
    const pk = report.promoMetrics.kpis;
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Total business revenue</span><strong>{formatPrice(report.financeBreakdown.grossSales)}</strong></div>
          <div className="gd-bb-stat"><span>Promo-attributed revenue</span><strong>{formatPrice(pk.promotionRevenue)}</strong></div>
          <div className="gd-bb-stat"><span>Views / Clicks</span><strong>{pk.totalViews} / {pk.totalClicks}</strong></div>
          <div className="gd-bb-stat"><span>Orders / Discount cost</span><strong>{pk.ordersGenerated} · {formatPrice(pk.totalDiscountCost)}</strong></div>
        </div>
        <p className="gd-bb-note">Attributed promotion revenue is tracked separately from total business revenue (demo attribution figures).</p>
      </div>
    );
  }

  if (section === "satisfaction") {
    const s = report.satisfaction;
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Overall rating</span><strong>{s.avgRating.toFixed(1)} ★</strong></div>
          <div className="gd-bb-stat"><span>Positive / Negative</span><strong>{s.positiveCount} / {s.negativeCount}</strong></div>
          <div className="gd-bb-stat"><span>Response rate</span><strong>{s.responseRate}%</strong></div>
          <div className="gd-bb-stat"><span>Unanswered</span><strong>{s.unanswered}</strong></div>
        </div>
        <div className="gd-bb-grid-2">
          <Panel title="Ratings by branch" action={<Link to="/dashboard/customers">Customer feedback</Link>}>
            <div className="gd-bb-meta-list">
              {s.ratingByBranch.map((b) => <div className="gd-bb-meta-row" key={b.branchName}><span>{b.branchName}</span><strong>{b.rating.toFixed(1)} ★</strong></div>)}
            </div>
          </Panel>
          <Panel title="Ratings by product">
            {s.ratingByProduct.length ? (
              <div className="gd-bb-meta-list">
                {s.ratingByProduct.map((p) => (
                  <div className="gd-bb-meta-row" key={p.productId}><span>{p.name} ({p.count} review{p.count === 1 ? "" : "s"})</span><strong>{p.rating.toFixed(1)} ★</strong></div>
                ))}
              </div>
            ) : <Empty text="No product-level reviews recorded yet." />}
          </Panel>
        </div>
        {s.commonComplaints.length > 0 && (
          <Panel title="Recent low-rated feedback (≤ 2 ★)">
            <div className="gd-bb-meta-list">
              {s.commonComplaints.map((c) => (
                <div className="gd-bb-meta-row" key={c.id}><span>{c.comment}</span><strong>{c.rating} ★</strong></div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    );
  }

  const catalog: Array<{ id: string; title: string; info: string; exportFn: () => void; rows: Array<[string, string]> }> = [
    { id: "biz", title: "Business Performance Report", info: "Consolidated KPIs & growth", exportFn: () => exportCsv("business-performance.csv", ["KPI", "Value"], [["Revenue", report.kpis.totalRevenue.value], ["Orders", report.kpis.totalOrders.value], ["Completed", report.kpis.completedOrders.value], ["AOV", report.kpis.aov.value], ["Completion %", report.kpis.completionRate.value]]), rows: [["Gross revenue", formatPrice(report.kpis.totalRevenue.value)], ["Total orders", String(report.kpis.totalOrders.value)], ["Completion rate", `${report.kpis.completionRate.value}%`]] },
    { id: "sales", title: "Sales & Revenue Report", info: "Period trends, refunds & commission", exportFn: () => exportCsv("sales-revenue.csv", ["Period", "Revenue", "Prior", "Orders", "AOV"], report.salesSeries.map((r) => [r.label, r.revenue, r.previousRevenue, r.orders, r.aov])), rows: [["Gross sales", formatPrice(report.financeBreakdown.grossSales)], ["Refunds", formatPrice(report.financeBreakdown.refundTotal)], ["Commission", formatPrice(report.financeBreakdown.commissionTotal)], ["Net payable", formatPrice(report.financeBreakdown.netPayable)]] },
    { id: "orders", title: "Orders Report", info: "Statuses, prep times & cancellations", exportFn: () => exportCsv("orders-analytics.csv", ["Status", "Count"], report.ordersAnalytics.byStatus.map((s) => [s.status, s.count])), rows: [["Completed", String(report.ordersAnalytics.completed)], ["Cancelled", String(report.ordersAnalytics.cancelled)], ["Rejection rate", `${report.ordersAnalytics.rejectionRate}%`]] },
    { id: "products", title: "Product Performance Report", info: "Units sold & revenue by product", exportFn: () => exportCsv("product-analytics.csv", ["Product", "Category", "Units", "Revenue"], report.productsAnalytics.bestProducts.map((p) => [p.name, p.category, p.units, p.revenue])), rows: [["Top items", String(report.productsAnalytics.bestProducts.length)], ["Unavailable", String(report.productsAnalytics.unavailableCount)]] },
    { id: "branches", title: "Branch Comparison Report", info: "Cross-branch ranking & KPIs", exportFn: () => exportCsv("branch-comparison.csv", ["Branch", "Revenue", "Orders", "AOV", "Completion %", "Cancel %", "Rating"], report.branchAnalytics.map((b) => [b.branchName, b.revenue, b.orders, b.aov, b.completionRate, b.cancellationRate, b.rating])), rows: report.branchAnalytics.map((b) => [b.branchName, `${formatPrice(b.revenue)} (${b.orders} orders)`]) },
    { id: "customers", title: "Customer Analytics Report", info: "Retention & privacy-masked spend", exportFn: () => exportCsv("customer-analytics.csv", ["Customer", "Orders", "Spend"], report.customerAnalytics.mostActiveCustomers.map((c) => [c.label, c.orders, c.spend])), rows: [["Served", String(report.customerAnalytics.totalServed)], ["Repeat rate", `${report.customerAnalytics.repeatRate}%`]] },
    { id: "promos", title: "Promotion Performance Report", info: "Clicks, conversions & attributed revenue", exportFn: () => exportCsv("promotion-analytics.csv", ["Promotion", "Views", "Clicks", "Orders", "Revenue"], report.promoMetrics.rows.map((r) => [r.promo.name ?? r.promo.id, r.views, r.clicks, r.orders, r.revenue])), rows: [["Attributed revenue", formatPrice(report.promoMetrics.kpis.promotionRevenue)], ["Discount cost", formatPrice(report.promoMetrics.kpis.totalDiscountCost)]] },
    { id: "sat", title: "Customer Satisfaction Report", info: "Ratings, complaints & response rate", exportFn: () => exportCsv("satisfaction-report.csv", ["Metric", "Value"], [["Average Rating", report.satisfaction.avgRating], ["Positive", report.satisfaction.positiveCount], ["Negative", report.satisfaction.negativeCount], ["Response %", report.satisfaction.responseRate]]), rows: [["Overall rating", `${report.satisfaction.avgRating.toFixed(1)} ★`], ["Response rate", `${report.satisfaction.responseRate}%`]] },
  ];
  const selected = detailId ? catalog.find((c) => c.id === detailId) : undefined;

  return (
    <Panel title="Reports & exports" action={<button type="button" className="gd-secondary" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print / PDF report</button>}>
      <div className="gd-bb-branch-cards">
        {catalog.map((item) => (
          <article className="gd-bb-branch-card" key={item.id}>
            <div><h3>{item.title}</h3><small>{item.info}</small></div>
            <div className="gd-bb-card-actions">
              <button type="button" className="gd-secondary" onClick={() => setDetailId(item.id)}>View details</button>
              <button type="button" className="gd-primary" onClick={item.exportFn}><Download size={14} aria-hidden="true" /> CSV / Excel</button>
            </div>
          </article>
        ))}
      </div>
      <p className="gd-bb-note" style={{ marginTop: 10 }}>Exports respect {report.selectedBranchLabel} · {report.bounds.label}. CSV files open in Excel (XLSX); use Print / PDF report for formatted PDF statements.</p>
      {selected && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={selected.title}>
          <div className="gd-bb-drawer">
            <div className="gd-bb-drawer-head">
              <div><small className="gd-eyebrow">{report.selectedBranchLabel} · {report.bounds.label}</small><h2>{selected.title}</h2></div>
              <button type="button" className="gd-secondary" onClick={() => setDetailId(null)} aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <div className="gd-bb-drawer-body">
              <p>{selected.info}</p>
              <div className="gd-bb-meta-list">
                {selected.rows.map(([k, v]) => <div className="gd-bb-meta-row" key={k}><span>{k}</span><strong>{v}</strong></div>)}
              </div>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-primary" onClick={selected.exportFn}><Download size={14} aria-hidden="true" /> Download CSV</button>
                <button type="button" className="gd-secondary" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print / PDF</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
