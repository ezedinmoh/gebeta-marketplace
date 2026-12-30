import { useState } from "react";
import { Download, X } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import type { computeOwnerFinanceMetrics } from "@/services/dashboard/business-finance-rules";
import { disputeStatusLabel, paymentStatusLabel, refundStatusLabel } from "@/services/dashboard/finance-rules";
import { useDashboardMutation } from "./hooks";
import { csvCell } from "./super-admin/hooks";
import { Badge, Empty, Panel } from "./shared";

type FinanceMetrics = ReturnType<typeof computeOwnerFinanceMetrics>;

function exportCsv(filename: string, header: string[], body: Array<Array<string | number>>) {
  const url = URL.createObjectURL(
    new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${body.length} row(s) (${filename})`);
}

function DiscrepancyBox({ kind, referenceId, onDone }: { kind: string; referenceId: string; onDone: () => void }) {
  const mutation = useDashboardMutation();
  const [detail, setDetail] = useState("");
  return (
    <div className="gd-bb-form" style={{ marginTop: 10, padding: 10, borderRadius: 10, border: "1px solid var(--gd-line)" }}>
      <label className="gd-bb-field">
        Report {kind} discrepancy ({referenceId || "general"})
        <textarea value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Describe the amount, reference, or issue for Gebeta Finance..." />
      </label>
      <div className="gd-bb-card-actions">
        <button
          type="button"
          className="gd-primary"
          onClick={() =>
            mutation.mutate(
              { resource: "finance", action: "review", id: referenceId, value: "report_discrepancy", message: detail, payload: { kind, referenceId } },
              { onSuccess: () => { setDetail(""); onDone(); } },
            )
          }
        >
          Submit report
        </button>
        <button type="button" className="gd-secondary" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

export function OwnerFinanceOrdersPanel({ metrics }: { metrics: FinanceMetrics }) {
  const { ordersSummary, branchComparison, orderFinancialRows } = metrics;
  return (
    <div className="gd-bb-stack">
      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat"><span>Total orders</span><strong>{ordersSummary.total}</strong></div>
        <div className="gd-bb-stat"><span>Completed</span><strong>{ordersSummary.completed}</strong></div>
        <div className="gd-bb-stat"><span>Paid orders</span><strong>{ordersSummary.paid}</strong></div>
        <div className="gd-bb-stat"><span>Pending</span><strong>{ordersSummary.pending}</strong></div>
        <div className="gd-bb-stat"><span>Cancelled</span><strong>{ordersSummary.cancelled}</strong></div>
        <div className="gd-bb-stat"><span>Refunded</span><strong>{ordersSummary.refunded}</strong></div>
        <div className="gd-bb-stat"><span>Avg order value</span><strong>{formatPrice(ordersSummary.aov)}</strong></div>
      </div>

      <Panel
        title="Branch financial comparison"
        action={
          <button
            type="button"
            className="gd-secondary"
            onClick={() =>
              exportCsv(
                "gebeta-branch-finance.csv",
                ["Branch", "Orders", "Gross Revenue (ETB)", "Commission (ETB)", "Refunds (ETB)", "Net Payable (ETB)"],
                branchComparison.map((b) => [b.branchName, b.orders, b.revenue, b.commission, b.refunds, b.netPayable]),
              )
            }
          >
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
        }
      >
        <div className="gd-bb-table-wrap">
          <table className="gd-bb-table">
            <thead><tr><th>Branch</th><th>Orders</th><th>Gross revenue</th><th>Commission</th><th>Refunds</th><th>Net payable</th><th>Trend</th></tr></thead>
            <tbody>
              {branchComparison.map((b) => (
                <tr key={b.branchId}>
                  <td><strong>{b.branchName}</strong>{b.isDeclining && <span className="gd-bo-tag is-warn">Declining</span>}</td>
                  <td>{b.orders}</td>
                  <td>{formatPrice(b.revenue)}</td>
                  <td>− {formatPrice(b.commission)}</td>
                  <td>− {formatPrice(b.refunds)}</td>
                  <td><strong>{formatPrice(b.netPayable)}</strong></td>
                  <td>{b.deltaPct === null ? "New" : `${b.deltaPct > 0 ? "+" : ""}${b.deltaPct}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title={`Order financial details (${orderFinancialRows.length})`}>
        {orderFinancialRows.length ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Order</th><th>Branch</th><th>Amount</th><th>Method</th><th>Payment</th><th>Refund</th><th>Commission</th><th>Net</th></tr></thead>
              <tbody>
                {orderFinancialRows.slice(0, 50).map((row) => (
                  <tr key={row.order.id}>
                    <td><strong>{row.orderCode}</strong></td>
                    <td>{row.branchName}</td>
                    <td>{formatPrice(row.gross)}</td>
                    <td>{row.paymentMethod}</td>
                    <td><Badge status={paymentStatusLabel(row.paymentStatus)} /></td>
                    <td>{row.refundAmount > 0 ? formatPrice(row.refundAmount) : "—"}</td>
                    <td>{row.commission > 0 ? formatPrice(row.commission) : "—"}</td>
                    <td><strong>{formatPrice(row.netAmount)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No orders in selected period." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Order revenue and collected payments are tracked separately; unpaid orders are never counted as collected revenue.</p>
      </Panel>
    </div>
  );
}

export function OwnerFinancePaymentsPanel({ metrics }: { metrics: FinanceMetrics }) {
  const { paymentOverview, payments } = metrics;
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reportRef, setReportRef] = useState<string | null>(null);

  const rows = payments.filter((row) => {
    if (statusFilter !== "all" && row.normalizedStatus !== statusFilter) return false;
    if (methodFilter !== "all" && row.channel !== methodFilter) return false;
    if (q.trim() && !`${row.payment.id} ${row.orderCode} ${row.customer} ${row.branchName}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const active = selectedId ? payments.find((r) => r.payment.id === selectedId) : undefined;

  return (
    <div className="gd-bb-stack">
      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat"><span>Attempts</span><strong>{paymentOverview.attempts}</strong></div>
        <div className="gd-bb-stat"><span>Successful</span><strong>{paymentOverview.successful}</strong></div>
        <div className="gd-bb-stat"><span>Pending</span><strong>{paymentOverview.pending}</strong></div>
        <div className="gd-bb-stat"><span>Failed</span><strong>{paymentOverview.failed}</strong></div>
        <div className="gd-bb-stat"><span>Collected</span><strong>{formatPrice(paymentOverview.collected)}</strong></div>
        <div className="gd-bb-stat"><span>Success rate</span><strong>{paymentOverview.successRate}%</strong></div>
        <div className="gd-bb-stat"><span>Chapa</span><strong>{formatPrice(paymentOverview.byMethod.chapa)}</strong></div>
        <div className="gd-bb-stat"><span>Direct transfer</span><strong>{formatPrice(paymentOverview.byMethod.direct_transfer)}</strong></div>
      </div>

      <div className="gd-bo-ord-filters">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transaction, order, customer..." />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Payment status">
          <option value="all">All statuses</option>
          <option value="successful">Successful</option>
          <option value="pending">Pending</option>
          <option value="pending_verification">Pending verification</option>
          <option value="failed">Failed</option>
        </select>
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} aria-label="Payment method">
          <option value="all">All methods</option>
          <option value="chapa">Chapa</option>
          <option value="direct_transfer">Direct transfer</option>
        </select>
        <button
          type="button"
          className="gd-secondary"
          onClick={() =>
            exportCsv(
              "gebeta-business-payments.csv",
              ["Transaction", "Order", "Branch", "Method", "Amount (ETB)", "Status", "Date"],
              rows.map((r) => [r.payment.id, r.orderCode, r.branchName, r.payment.method, r.payment.amount, r.payment.status, r.payment.date]),
            )
          }
        >
          <Download size={14} aria-hidden="true" /> Export CSV
        </button>
      </div>

      <Panel title={`Payment transactions (${rows.length})`}>
        {rows.length ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Transaction</th><th>Order</th><th>Branch</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.slice(0, 60).map((row) => (
                  <tr key={row.payment.id}>
                    <td><strong>{row.payment.id.slice(-10)}</strong></td>
                    <td>{row.orderCode}</td>
                    <td>{row.branchName}</td>
                    <td>{row.payment.method}</td>
                    <td>{formatPrice(row.payment.amount)}</td>
                    <td>{new Date(row.payment.date).toLocaleDateString()}</td>
                    <td><Badge status={paymentStatusLabel(row.payment.status)} /></td>
                    <td><button type="button" className="gd-secondary" onClick={() => setSelectedId(row.payment.id)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No payment transactions match the filters." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Read-only ledger. Owners cannot mark Chapa payments successful or override Gebeta verification.</p>
      </Panel>

      {active && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Payment details">
          <div className="gd-bb-drawer">
            <div className="gd-bb-drawer-head">
              <h2>Payment {active.payment.id.slice(-10)}</h2>
              <button type="button" className="gd-secondary" onClick={() => { setSelectedId(null); setReportRef(null); }} aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <div className="gd-bb-drawer-body">
              <div className="gd-bb-meta-list">
                <div className="gd-bb-meta-row"><span>Order</span><strong>{active.orderCode}</strong></div>
                <div className="gd-bb-meta-row"><span>Branch</span><strong>{active.branchName}</strong></div>
                <div className="gd-bb-meta-row"><span>Method</span><strong>{active.payment.method}</strong></div>
                <div className="gd-bb-meta-row"><span>Amount</span><strong>{formatPrice(active.payment.amount)}</strong></div>
                <div className="gd-bb-meta-row"><span>Status</span><Badge status={paymentStatusLabel(active.payment.status)} /></div>
                <div className="gd-bb-meta-row"><span>Provider ref</span><strong>{active.payment.providerRef ?? "—"}</strong></div>
              </div>
              <button type="button" className="gd-secondary" onClick={() => setReportRef(active.payment.id)}>Report payment discrepancy</button>
              {reportRef === active.payment.id && <DiscrepancyBox kind="payment" referenceId={active.payment.id} onDone={() => setReportRef(null)} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OwnerFinanceCommissionPanel({ metrics }: { metrics: FinanceMetrics }) {
  const [showReport, setShowReport] = useState(false);
  return (
    <div className="gd-bb-stack">
      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat"><span>Applied global rate</span><strong>{metrics.commissionRate}%</strong></div>
        <div className="gd-bb-stat"><span>Total commission</span><strong>{formatPrice(metrics.kpis.platformCommission.value)}</strong></div>
        <div className="gd-bb-stat"><span>Approved refunds</span><strong>{formatPrice(metrics.kpis.totalRefunds.value)}</strong></div>
        <div className="gd-bb-stat"><span>Net payable</span><strong>{formatPrice(metrics.kpis.netPayable.value)}</strong></div>
      </div>

      <Panel
        title={`Commission breakdown (${metrics.commissionRows.length} delivered order(s))`}
        action={
          <div className="gd-bb-card-actions">
            <button type="button" className="gd-secondary" onClick={() => setShowReport((v) => !v)}>Report discrepancy</button>
            <button
              type="button"
              className="gd-secondary"
              onClick={() =>
                exportCsv(
                  "gebeta-commission-statement.csv",
                  ["Order", "Branch", "Eligible Base (ETB)", "Rate (%)", "Commission (ETB)", "Snapshot"],
                  metrics.commissionRows.map((r) => [r.orderCode, r.branchName, r.eligibleBase, r.rate, r.commission, r.usedSnapshot ? "Snapshot" : "Global"]),
                )
              }
            >
              <Download size={14} aria-hidden="true" /> Statement CSV
            </button>
          </div>
        }
      >
        {showReport && <DiscrepancyBox kind="commission" referenceId={metrics.bounds.label} onDone={() => setShowReport(false)} />}
        {metrics.commissionRows.length ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Order</th><th>Branch</th><th>Eligible base</th><th>Rate</th><th>Commission</th><th>Source</th></tr></thead>
              <tbody>
                {metrics.commissionRows.slice(0, 60).map((r) => (
                  <tr key={r.orderId}>
                    <td><strong>{r.orderCode}</strong></td>
                    <td>{r.branchName}</td>
                    <td>{formatPrice(r.eligibleBase)}</td>
                    <td>{r.rate}%</td>
                    <td>− {formatPrice(r.commission)}</td>
                    <td>{r.usedSnapshot ? "Order snapshot" : "Global rate"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No delivered orders in this period." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Commission rates and calculation bases are globally configured by Gebeta. Historical order snapshots are preserved.</p>
      </Panel>
    </div>
  );
}

export function OwnerFinancePayoutsAndRefundsPanel({ metrics, mode }: { metrics: FinanceMetrics; mode: "payouts" | "refunds" }) {
  if (mode === "payouts") {
    return (
      <div className="gd-bb-stack">
        <div className="gd-bb-grid-4">
          <div className="gd-bb-stat"><span>Net payable</span><strong>{formatPrice(metrics.kpis.netPayable.value)}</strong></div>
          <div className="gd-bb-stat"><span>Paid out</span><strong>{formatPrice(metrics.kpis.paidOut.value)}</strong></div>
          <div className="gd-bb-stat"><span>Pending payout</span><strong>{formatPrice(metrics.kpis.pendingPayout.value)}</strong></div>
          <div className="gd-bb-stat"><span>Schedule</span><strong>Monthly (Manual)</strong></div>
        </div>
        <Panel title="Payout statements & settlements">
          {metrics.payoutRuns.length > 0 || metrics.settlements.length > 0 ? (
            <div className="gd-bb-table-wrap">
              <table className="gd-bb-table">
                <thead><tr><th>Period / ID</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
                <tbody>
                  {metrics.payoutRuns.map((run) => (
                    <tr key={run.id}><td><strong>{run.period}</strong> · {run.id.slice(-6)}</td><td>{formatPrice(run.amount)}</td><td><Badge status={run.status} /></td><td>{run.providerRef ?? "—"}</td></tr>
                  ))}
                  {metrics.settlements.map((s) => (
                    <tr key={s.id}><td><strong>{s.period ?? s.id.slice(-6)}</strong></td><td>{formatPrice(s.amount)}</td><td><Badge status={s.status} /></td><td>{s.bankRef ?? "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty text="No payout statements recorded yet." />}
          <p className="gd-bb-note" style={{ marginTop: 8 }}>Payouts are processed manually each month by Gebeta Finance (demo — no transfer initiated).</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="gd-bb-grid-2">
      <Panel title={`Refund records (${metrics.refunds.length})`}>
        {metrics.refunds.length ? (
          <div className="gd-bb-meta-list">
            {metrics.refunds.map((r) => (
              <div className="gd-bb-meta-row" key={r.id}>
                <span><strong>{formatPrice(r.amount)}</strong> · {r.reason}</span>
                <Badge status={refundStatusLabel(r.status)} />
              </div>
            ))}
          </div>
        ) : <Empty text="No refund records in this period." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Gebeta Finance approves and processes all refunds.</p>
      </Panel>
      <Panel title={`Disputes (${metrics.disputes.length})`}>
        {metrics.disputes.length ? (
          <div className="gd-bb-meta-list">
            {metrics.disputes.map((d) => (
              <div className="gd-bb-meta-row" key={d.id}>
                <span><strong>{formatPrice(d.amount)}</strong> · {d.type}</span>
                <Badge status={disputeStatusLabel(d.status)} />
              </div>
            ))}
          </div>
        ) : <Empty text="No financial disputes in this period." />}
      </Panel>
    </div>
  );
}
