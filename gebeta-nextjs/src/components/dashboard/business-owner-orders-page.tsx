import { useMemo, useState } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import { resolveOrderBranchId } from "@/services/dashboard/business-dashboard-metrics";
import {
  computeBusinessOrderMetrics,
  deriveCancellationCategory,
  elapsedMinutes,
  filterBusinessOrders,
  isPrepDelayedOrder,
  isWaitingTooLongOrder,
  type BusinessOrderSort,
  type BusinessOrdersSection,
} from "@/services/dashboard/business-order-rules";
import { orderGrandTotal } from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order } from "@/services/types";
import { useDashboardMutation, useDashboardRefresh } from "./hooks";
import { csvCell } from "./super-admin/hooks";
import { BusinessOwnerOrderDetailDrawer } from "./business-owner-order-detail";
import { Badge, DemoBadge, Empty, OrderBadge, Panel } from "./shared";

const SECTIONS: Array<{ id: BusinessOrdersSection; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "all", label: "All Orders" },
  { id: "active", label: "Active Orders" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export function BusinessOwnerOrdersPage({ data }: { data: DashboardData }) {
  const refresh = useDashboardRefresh();
  const mutation = useDashboardMutation();
  const [nowMs] = useState(() => Date.now());
  const [section, setSection] = useState<BusinessOrdersSection>("overview");
  const [branchId, setBranchId] = useState("all");
  const [periodDays, setPeriodDays] = useState(30);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [cancelCategory, setCancelCategory] = useState("all");
  const [sort, setSort] = useState<BusinessOrderSort>("newest");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const metrics = useMemo(
    () => computeBusinessOrderMetrics(data.orders, data.vendors, branchId, nowMs, periodDays),
    [data.orders, data.vendors, branchId, nowMs, periodDays],
  );
  const rows = useMemo(
    () =>
      filterBusinessOrders(
        data.orders,
        data.vendors,
        { q, branchId, status: statusFilter, paymentStatus: paymentFilter, cancelCategory, periodDays, sort },
        nowMs,
        section === "overview" ? "all" : section,
      ),
    [data.orders, data.vendors, q, branchId, statusFilter, paymentFilter, cancelCategory, periodDays, sort, nowMs, section],
  );

  const branchName = (order: Order) => {
    const id = resolveOrderBranchId(order, data.vendors, metrics.branches);
    return metrics.branches.find((b) => b.id === id)?.name ?? "Main Branch";
  };
  const selectedOrder = activeOrderId ? data.orders.find((o) => o.id === activeOrderId) : undefined;

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exportCsv(list: Order[]) {
    const header = ["Order ID", "Customer", "Branch", "Items", "Total (ETB)", "Payment", "Date", "Status"];
    const body = list.map((o) => [
      displayOrderNumber(o),
      o.demo ? "Demo Customer" : (o.checkout?.name ?? "Guest"),
      branchName(o),
      o.items.reduce((s, i) => s + i.quantity, 0),
      orderGrandTotal(o),
      o.checkout?.paymentStatus ?? "PENDING",
      new Date(o.created_at).toISOString(),
      o.status,
    ]);
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-business-orders.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${list.length} order(s) (CSV)`);
  }

  const activeNew = rows.filter((o) => o.status === "placed");
  const activePrep = rows.filter((o) => o.status === "accepted");
  const activeReady = rows.filter((o) => o.status === "ready");
  const activeTransit = rows.filter((o) => o.status === "picked_up");

  return (
    <div className="gd-bo-ord-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">BUSINESS OWNER · ORDERS</span>
          <h1>Orders</h1>
          <p>
            {metrics.selectedBranchId === "all" ? `All Branches (${metrics.branches.length})` : metrics.branches.find((b) => b.id === metrics.selectedBranchId)?.name} ·{" "}
            {metrics.counts.total} order(s) in period
          </p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button type="button" className="gd-secondary" onClick={() => exportCsv(rows)}>
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
          <button type="button" className="gd-secondary" onClick={() => refresh.mutate()}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      <div className="gd-bb-tabs" role="tablist" aria-label="Order sections">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={section === s.id} onClick={() => { setSection(s.id); setSelectedIds(new Set()); }}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="gd-bo-ord-filters">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Filter by branch">
          <option value="all">All Branches ({metrics.branches.length})</option>
          {metrics.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} aria-label="Date range">
          <option value="1">Today (24h)</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="0">All time</option>
        </select>
        {section !== "overview" && (
          <>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order ID, name, or phone..." />
            {section === "all" && (
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Order status">
                <option value="all">All statuses</option>
                <option value="placed">Placed</option>
                <option value="accepted">Accepted / Preparing</option>
                <option value="ready">Ready</option>
                <option value="picked_up">Picked up</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            )}
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} aria-label="Payment status">
              <option value="all">All payments</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="PENDING_VERIFICATION">Pending verification</option>
              <option value="FAILED">Failed</option>
            </select>
            {section === "cancelled" && (
              <select value={cancelCategory} onChange={(e) => setCancelCategory(e.target.value)} aria-label="Cancellation category">
                <option value="all">All categories</option>
                <option value="customer">Customer</option>
                <option value="business_rejection">Business rejection</option>
                <option value="business_cancellation">Business cancellation</option>
                <option value="admin">Admin</option>
                <option value="system">System</option>
              </select>
            )}
            <select value={sort} onChange={(e) => setSort(e.target.value as BusinessOrderSort)} aria-label="Sort orders">
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </select>
          </>
        )}
      </div>

      {section === "overview" && (
        <div className="gd-bo-ord-stack">
          <div className="gd-bo-ord-kpis">
            <div className="gd-bo-ord-kpi"><span>Total orders</span><strong>{metrics.counts.total}</strong></div>
            <div className="gd-bo-ord-kpi"><span>New (awaiting acceptance)</span><strong>{metrics.counts.newOrders}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Preparing</span><strong>{metrics.counts.preparing}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Ready for pickup</span><strong>{metrics.counts.ready}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Picked up</span><strong>{metrics.counts.pickedUp}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Delivered</span><strong>{metrics.counts.delivered}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Cancelled</span><strong>{metrics.counts.cancelled}</strong></div>
            <div className="gd-bo-ord-kpi"><span>Avg prep time</span><strong>{metrics.avgPrepMinutes} min</strong></div>
            <div className="gd-bo-ord-kpi"><span>Avg order value</span><strong>{formatPrice(metrics.avgOrderValue)}</strong></div>
          </div>

          {metrics.alerts.length > 0 && (
            <Panel title="Order alerts needing attention">
              <div className="gd-bo-ord-stack">
                {metrics.alerts.map((alert) => (
                  <div key={alert.id} className={`gd-bo-ord-alert ${alert.severity === "high" ? "is-high" : ""}`}>
                    <div><strong>{alert.title}</strong> · <small>{alert.branchName}</small></div>
                    <button type="button" className="gd-secondary" onClick={() => setActiveOrderId(alert.orderId)}>Open</button>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Branch order comparison">
            <div className="gd-bb-table-wrap">
              <table className="gd-bb-table">
                <thead><tr><th>Branch</th><th>Acceptance mode</th><th>Total</th><th>Pending</th><th>Completed</th><th>Cancelled</th></tr></thead>
                <tbody>
                  {metrics.branchComparison.map((b) => (
                    <tr key={b.branchId}>
                      <td><strong>{b.branchName}</strong></td>
                      <td>{b.autoAccept ? "Auto accept" : "Manual accept"}</td>
                      <td>{b.total}</td>
                      <td>{b.pending}</td>
                      <td>{b.completed}</td>
                      <td>{b.cancelled}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {section === "active" && (
        <div className="gd-bo-ord-lane-grid">
          <Panel title={`New orders (${activeNew.length})`}>
            {activeNew.length ? activeNew.map((o) => (
              <div key={o.id} className={`gd-bo-ord-card ${isWaitingTooLongOrder(o, nowMs) ? "is-danger" : ""}`}>
                <div className="gd-bo-ord-card-top">
                  <div><strong>{displayOrderNumber(o)}</strong><small>{branchName(o)} · Waiting {elapsedMinutes(o.created_at, nowMs)}m</small></div>
                  <strong>{formatPrice(orderGrandTotal(o))}</strong>
                </div>
                <small>{o.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}</small>
                <div className="gd-bb-card-actions">
                  <button type="button" className="gd-primary" onClick={() => mutation.mutate({ resource: "orders", action: "update", id: o.id, status: "accepted" })}>Accept</button>
                  <button type="button" className="gd-secondary" onClick={() => setActiveOrderId(o.id)}>Details / Reject</button>
                </div>
              </div>
            )) : <Empty text="No new orders awaiting acceptance." />}
          </Panel>

          <Panel title={`Accepted / Preparing (${activePrep.length})`}>
            {activePrep.length ? activePrep.map((o) => (
              <div key={o.id} className={`gd-bo-ord-card ${isPrepDelayedOrder(o, nowMs) ? "is-warn" : ""}`}>
                <div className="gd-bo-ord-card-top">
                  <div><strong>{displayOrderNumber(o)}</strong><small>{branchName(o)} · {elapsedMinutes(o.status_times?.accepted ?? o.created_at, nowMs)}m in prep</small></div>
                  <strong>{formatPrice(orderGrandTotal(o))}</strong>
                </div>
                <div className="gd-bb-card-actions">
                  <button type="button" className="gd-primary" onClick={() => mutation.mutate({ resource: "orders", action: "update", id: o.id, status: "ready" })}>Mark ready</button>
                  <button type="button" className="gd-secondary" onClick={() => setActiveOrderId(o.id)}>Details</button>
                </div>
              </div>
            )) : <Empty text="No orders currently preparing." />}
          </Panel>

          <Panel title={`Ready for pickup (${activeReady.length})`}>
            {activeReady.length ? activeReady.map((o) => (
              <div key={o.id} className="gd-bo-ord-card">
                <div className="gd-bo-ord-card-top">
                  <div><strong>{displayOrderNumber(o)}</strong><small>{branchName(o)} · Rider: {data.riders.find((r) => r.id === o.rider_id)?.name ?? "Awaiting dispatch"}</small></div>
                  <OrderBadge order={o} />
                </div>
                <button type="button" className="gd-secondary" onClick={() => setActiveOrderId(o.id)}>View details</button>
              </div>
            )) : <Empty text="No orders awaiting rider pickup." />}
          </Panel>

          <Panel title={`Picked up / In transit (${activeTransit.length})`}>
            {activeTransit.length ? activeTransit.map((o) => (
              <div key={o.id} className="gd-bo-ord-card">
                <div className="gd-bo-ord-card-top">
                  <div><strong>{displayOrderNumber(o)}</strong><small>{branchName(o)} · Rider: {data.riders.find((r) => r.id === o.rider_id)?.name ?? "Assigned"}</small></div>
                  <OrderBadge order={o} />
                </div>
                <button type="button" className="gd-secondary" onClick={() => setActiveOrderId(o.id)}>Track progress</button>
              </div>
            )) : <Empty text="No orders currently in transit." />}
          </Panel>
        </div>
      )}

      {(section === "all" || section === "completed" || section === "cancelled") && (
        <Panel title={`${SECTIONS.find((s) => s.id === section)?.label} (${rows.length})`}>
          {section === "all" && selectedIds.size > 0 && (
            <div className="gd-bo-ord-bulk" style={{ marginBottom: 10 }}>
              <strong>{selectedIds.size} selected</strong>
              <button type="button" className="gd-secondary" onClick={() => exportCsv(rows.filter((o) => selectedIds.has(o.id)))}>
                <Download size={13} aria-hidden="true" /> Export selected
              </button>
              <button type="button" className="gd-secondary" onClick={() => window.print()}>
                <Printer size={13} aria-hidden="true" /> Print selected
              </button>
              <small style={{ color: "var(--gd-muted)" }}>Safe bulk actions only (no bulk accept/cancel).</small>
            </div>
          )}
          {rows.length ? (
            <div className="gd-bb-table-wrap">
              <table className="gd-bb-table">
                <thead>
                  <tr>
                    {section === "all" && <th aria-label="Select" />}
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Branch</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    {section === "cancelled" && <th>Category / Reason</th>}
                    <th>Date</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 60).map((o) => (
                    <tr key={o.id}>
                      {section === "all" && (
                        <td><input type="checkbox" checked={selectedIds.has(o.id)} onChange={() => toggleRow(o.id)} aria-label={`Select ${displayOrderNumber(o)}`} /></td>
                      )}
                      <td><strong>{displayOrderNumber(o)}</strong></td>
                      <td>{o.demo ? "Demo Customer" : (o.checkout?.name ?? "Guest")}</td>
                      <td>{branchName(o)}</td>
                      <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                      <td>{formatPrice(orderGrandTotal(o))}</td>
                      <td><Badge status={o.checkout?.paymentStatus ?? "PENDING"} /></td>
                      {section === "cancelled" && <td>{deriveCancellationCategory(o).replaceAll("_", " ")} · {o.cancelReason ?? "—"}</td>}
                      <td>{new Date(o.created_at).toLocaleDateString()}</td>
                      <td><OrderBadge order={o} /></td>
                      <td><button type="button" className="gd-secondary" onClick={() => setActiveOrderId(o.id)}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty text="No orders match the current filters." />
          )}
        </Panel>
      )}

      {selectedOrder && (
        <BusinessOwnerOrderDetailDrawer order={selectedOrder} data={data} onClose={() => setActiveOrderId(null)} />
      )}
    </div>
  );
}
