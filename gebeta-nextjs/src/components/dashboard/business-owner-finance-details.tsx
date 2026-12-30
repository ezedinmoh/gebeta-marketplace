import { useState } from "react";
import { Download, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import {
  maskAccountNumber,
  type computeOwnerFinanceMetrics,
} from "@/services/dashboard/business-finance-rules";
import { disputeStatusLabel, refundStatusLabel } from "@/services/dashboard/finance-rules";
import type { Dispute, PayoutRun } from "@/services/dashboard/types";
import { useDashboardMutation } from "./hooks";
import { csvCell } from "./super-admin/hooks";
import { Badge, Empty, Panel } from "./shared";

type FinanceMetrics = ReturnType<typeof computeOwnerFinanceMetrics>;

function downloadCsv(filename: string, header: string[], body: Array<Array<string | number>>) {
  const url = URL.createObjectURL(
    new Blob([[header, ...body].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Downloaded ${filename} (${body.length} row(s))`);
}

export function OwnerFinancePayoutsTab({ metrics }: { metrics: FinanceMetrics }) {
  const mutation = useDashboardMutation();
  const [selectedRun, setSelectedRun] = useState<PayoutRun | null>(null);
  const [showDestForm, setShowDestForm] = useState(false);
  const [destType, setDestType] = useState<"bank" | "mobile_money">("bank");
  const [institution, setInstitution] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  function requestDestination() {
    mutation.mutate(
      { resource: "finance", action: "review", value: "request_payout_destination", payload: { destinationType: destType, institution, accountNumber } },
      { onSuccess: () => { setShowDestForm(false); setInstitution(""); setAccountNumber(""); } },
    );
  }

  return (
    <div className="gd-bb-stack">
      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat"><span>Total payable balance</span><strong>{formatPrice(metrics.kpis.netPayable.value)}</strong></div>
        <div className="gd-bb-stat"><span>Pending payout</span><strong>{formatPrice(metrics.kpis.pendingPayout.value)}</strong></div>
        <div className="gd-bb-stat"><span>Last completed payout</span><strong>{metrics.payoutSummary.lastCompleted ? formatPrice(metrics.payoutSummary.lastCompleted.amount) : "—"}</strong></div>
        <div className="gd-bb-stat"><span>Next expected payout</span><strong>{new Date(metrics.payoutSummary.nextExpectedDate).toLocaleDateString()}</strong></div>
        <div className="gd-bb-stat"><span>Total historical payouts</span><strong>{formatPrice(metrics.payoutSummary.totalHistorical)}</strong></div>
        <div className="gd-bb-stat"><span>Failed / on hold</span><strong>{formatPrice(metrics.payoutSummary.failedOrHeld)}</strong></div>
      </div>

      <Panel
        title="Registered payout destinations"
        action={<button type="button" className="gd-secondary" onClick={() => setShowDestForm((v) => !v)}>Request destination update</button>}
      >
        <div className="gd-bb-meta-list">
          <div className="gd-bb-meta-row">
            <span>Primary bank account (masked)</span>
            <strong>{maskAccountNumber(metrics.payoutRuns[0]?.destinationAccount ?? metrics.settlements[0]?.bankRef ?? "0000")}</strong>
          </div>
          <div className="gd-bb-meta-row"><span>Processing schedule</span><strong>Monthly · Manual by Gebeta Finance</strong></div>
        </div>
        {showDestForm && (
          <div className="gd-bb-form" style={{ marginTop: 12 }}>
            <div className="gd-bb-form-grid">
              <label className="gd-bb-field">
                Destination type
                <select value={destType} onChange={(e) => setDestType(e.target.value === "mobile_money" ? "mobile_money" : "bank")}>
                  <option value="bank">Bank account</option>
                  <option value="mobile_money">Mobile money</option>
                </select>
              </label>
              <label className="gd-bb-field">Bank / provider name<input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. Commercial Bank of Ethiopia" /></label>
            </div>
            <label className="gd-bb-field">Account / mobile number<input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="Full account number (masked after save)" /></label>
            <div className="gd-bb-card-actions">
              <button type="button" className="gd-primary" onClick={requestDestination}>Submit for verification</button>
              <button type="button" className="gd-secondary" onClick={() => setShowDestForm(false)}>Cancel</button>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Payout history & statements">
        {metrics.payoutRuns.length > 0 || metrics.settlements.length > 0 ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Payout ID</th><th>Period</th><th>Amount</th><th>Destination</th><th>Date</th><th>Status</th><th /></tr></thead>
              <tbody>
                {metrics.payoutRuns.map((run) => (
                  <tr key={run.id}>
                    <td><strong>{run.id.slice(-8)}</strong></td>
                    <td>{run.period}</td>
                    <td>{formatPrice(run.amount)}</td>
                    <td>{run.destinationType ?? "bank"} · {maskAccountNumber(run.destinationAccount)}</td>
                    <td>{new Date(run.paidAt ?? run.createdAt).toLocaleDateString()}</td>
                    <td><Badge status={run.status} /></td>
                    <td><button type="button" className="gd-secondary" onClick={() => setSelectedRun(run)}>Statement</button></td>
                  </tr>
                ))}
                {metrics.settlements.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.id.slice(-8)}</strong></td>
                    <td>{s.period ?? "Monthly"}</td>
                    <td>{formatPrice(s.amount)}</td>
                    <td>Bank · {maskAccountNumber(s.bankRef)}</td>
                    <td>{new Date(s.date).toLocaleDateString()}</td>
                    <td><Badge status={s.status} /></td>
                    <td><small>Legacy record</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No payout statements recorded yet." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Owners cannot initiate or approve payouts. Gebeta Finance processes monthly settlements manually (demo).</p>
      </Panel>

      {selectedRun && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Payout statement details">
          <div className="gd-bb-drawer">
            <div className="gd-bb-drawer-head">
              <h2>Payout {selectedRun.period}</h2>
              <button type="button" className="gd-secondary" onClick={() => setSelectedRun(null)} aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <div className="gd-bb-drawer-body">
              <div className="gd-bb-meta-list">
                <div className="gd-bb-meta-row"><span>Status</span><Badge status={selectedRun.status} /></div>
                <div className="gd-bb-meta-row"><span>Included orders</span><strong>{selectedRun.orderIds?.length ?? "—"}</strong></div>
                <div className="gd-bb-meta-row"><span>Gross eligible sales</span><strong>{formatPrice(selectedRun.eligibleGross ?? selectedRun.amount)}</strong></div>
                <div className="gd-bb-meta-row"><span>Commission deducted</span><strong>− {formatPrice(selectedRun.commissionDeducted ?? 0)}</strong></div>
                <div className="gd-bb-meta-row"><span>Refund deductions</span><strong>− {formatPrice(selectedRun.refundDeductions ?? 0)}</strong></div>
                <div className="gd-bb-meta-row"><span>Other adjustments</span><strong>{formatPrice(selectedRun.otherAdjustments ?? 0)}</strong></div>
                <div className="gd-bb-meta-row"><span>Final payable amount</span><strong>{formatPrice(selectedRun.amount)}</strong></div>
                <div className="gd-bb-meta-row"><span>Destination</span><strong>{selectedRun.destinationType ?? "bank"} · {maskAccountNumber(selectedRun.destinationAccount)}</strong></div>
                <div className="gd-bb-meta-row"><span>Transfer reference</span><strong>{selectedRun.providerRef ?? "Pending"}</strong></div>
              </div>
              <button type="button" className="gd-secondary" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print / PDF statement</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OwnerFinanceRefundsTab({ metrics }: { metrics: FinanceMetrics }) {
  const mutation = useDashboardMutation();
  const [activeDispute, setActiveDispute] = useState<Dispute | null>(null);
  const [responseText, setResponseText] = useState("");
  const [evidenceText, setEvidenceText] = useState("");

  function sendResponse() {
    if (!activeDispute) return;
    mutation.mutate(
      { resource: "finance", action: "review", id: activeDispute.id, value: "respond_dispute", message: responseText, payload: { evidence: evidenceText } },
      { onSuccess: () => { setActiveDispute(null); setResponseText(""); setEvidenceText(""); } },
    );
  }

  return (
    <div className="gd-bb-stack">
      <div className="gd-bb-grid-4">
        <div className="gd-bb-stat"><span>Total refund requests</span><strong>{metrics.refundSummary.total}</strong></div>
        <div className="gd-bb-stat"><span>Pending</span><strong>{metrics.refundSummary.pending}</strong></div>
        <div className="gd-bb-stat"><span>Approved</span><strong>{metrics.refundSummary.approved}</strong></div>
        <div className="gd-bb-stat"><span>Rejected</span><strong>{metrics.refundSummary.rejected}</strong></div>
        <div className="gd-bb-stat"><span>Partial / Full orders</span><strong>{metrics.refundSummary.partialOrders} / {metrics.refundSummary.fullOrders}</strong></div>
        <div className="gd-bb-stat"><span>Total refunded</span><strong>{formatPrice(metrics.refundSummary.totalRefunded)}</strong></div>
      </div>

      <Panel title={`Refund records (${metrics.refunds.length})`}>
        {metrics.refunds.length ? (
          <div className="gd-bb-table-wrap">
            <table className="gd-bb-table">
              <thead><tr><th>Refund ID</th><th>Order</th><th>Branch</th><th>Type</th><th>Amount</th><th>Reason</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {metrics.refunds.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.id.slice(-8)}</strong></td>
                    <td>{r.orderCode}</td>
                    <td>{r.branchName}</td>
                    <td>{r.refundType}</td>
                    <td>{formatPrice(r.amount)}</td>
                    <td>{r.reason}</td>
                    <td><Badge status={refundStatusLabel(r.status)} /></td>
                    <td>{new Date(r.date).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty text="No refund records in this period." />}
        <p className="gd-bb-note" style={{ marginTop: 8 }}>Owners cannot approve, reject, or process refunds. Gebeta Finance retains final decision authority.</p>
      </Panel>

      <Panel title={`Payment disputes (${metrics.disputes.length})`}>
        {metrics.disputes.length ? (
          <div className="gd-bb-meta-list">
            {metrics.disputes.map((d) => (
              <div className="gd-bb-meta-row" key={d.id}>
                <span><strong>{formatPrice(d.amount)}</strong> · {d.type} — {d.reason ?? "Under review"}</span>
                <div className="gd-bb-card-actions">
                  <Badge status={disputeStatusLabel(d.status)} />
                  <button type="button" className="gd-secondary" onClick={() => setActiveDispute(d)}>Respond</button>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty text="No payment disputes recorded in this period." />}
      </Panel>

      {activeDispute && (
        <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label="Respond to dispute">
          <div className="gd-bb-dialog">
            <h2>Respond to dispute {activeDispute.id.slice(-6)}</h2>
            <p className="gd-bb-note">{activeDispute.type} · {formatPrice(activeDispute.amount)}</p>
            <div className="gd-bb-form">
              <label className="gd-bb-field">Business explanation<textarea value={responseText} onChange={(e) => setResponseText(e.target.value)} placeholder="Explain what happened with this order..." /></label>
              <label className="gd-bb-field">Supporting evidence reference (optional)<input value={evidenceText} onChange={(e) => setEvidenceText(e.target.value)} placeholder="e.g. packaging-photo.jpg or receipt ref" /></label>
              <div className="gd-bb-card-actions">
                <button type="button" className="gd-primary" onClick={sendResponse}>Submit response</button>
                <button type="button" className="gd-secondary" onClick={() => setActiveDispute(null)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OwnerFinanceReportsTab({ metrics }: { metrics: FinanceMetrics }) {
  const reports: Array<{ id: string; title: string; info: string; run: () => void }> = [
    { id: "rev", title: "Revenue Report", info: "Sales & previous-period revenue", run: () => downloadCsv("revenue-report.csv", ["Period", "Revenue (ETB)", "Prior (ETB)", "Orders"], metrics.trendSeries.map((t) => [t.label, t.revenue, t.previousRevenue, t.orders])) },
    { id: "branch", title: "Branch Report", info: "Financial comparison across branches", run: () => downloadCsv("branch-finance-report.csv", ["Branch", "Orders", "Revenue", "Commission", "Refunds", "Net Payable"], metrics.branchComparison.map((b) => [b.branchName, b.orders, b.revenue, b.commission, b.refunds, b.netPayable])) },
    { id: "orders", title: "Order Report", info: "Orders with payment, refund & net amounts", run: () => downloadCsv("order-finance-report.csv", ["Order", "Branch", "Gross", "Payment", "Status", "Refund", "Commission", "Net"], metrics.orderFinancialRows.map((o) => [o.orderCode, o.branchName, o.gross, o.paymentMethod, o.paymentStatus, o.refundAmount, o.commission, o.netAmount])) },
    { id: "pay", title: "Payment Report", info: "Customer payment transactions", run: () => downloadCsv("payment-report.csv", ["Transaction", "Order", "Branch", "Method", "Amount", "Status", "Date"], metrics.payments.map((p) => [p.payment.id, p.orderCode, p.branchName, p.payment.method, p.payment.amount, p.payment.status, p.payment.date])) },
    { id: "comm", title: "Commission Report", info: "Gebeta commission per delivered order", run: () => downloadCsv("commission-report.csv", ["Order", "Branch", "Eligible Base", "Rate %", "Commission", "Earnings"], metrics.commissionRows.map((c) => [c.orderCode, c.branchName, c.eligibleBase, c.rate, c.commission, c.businessEarnings])) },
    { id: "ref", title: "Refund Report", info: "Refund history and deductions", run: () => downloadCsv("refund-report.csv", ["Refund", "Order", "Branch", "Type", "Amount", "Reason", "Status", "Date"], metrics.refunds.map((r) => [r.id, r.orderCode, r.branchName, r.refundType, r.amount, r.reason, r.status, r.date])) },
    { id: "payrun", title: "Payout Report", info: "Monthly settlement statements", run: () => downloadCsv("payout-report.csv", ["ID", "Period", "Amount", "Status", "Reference"], metrics.payoutRuns.map((p) => [p.id, p.period, p.amount, p.status, p.providerRef ?? ""])) },
    { id: "sum", title: "Financial Summary", info: "Overall consolidated position", run: () => downloadCsv("financial-summary.csv", ["Metric", "Value (ETB)"], [["Gross Sales", metrics.kpis.totalGrossSales.value], ["Net Sales", metrics.kpis.netSales.value], ["Commission", metrics.kpis.platformCommission.value], ["Refunds", metrics.kpis.totalRefunds.value], ["Net Payable", metrics.kpis.netPayable.value], ["Paid Out", metrics.kpis.paidOut.value], ["Pending Payout", metrics.kpis.pendingPayout.value]]) },
  ];

  return (
    <Panel title="Financial reports & exports" action={<button type="button" className="gd-secondary" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print / PDF view</button>}>
      <div className="gd-bb-branch-cards">
        {reports.map((rep) => (
          <article className="gd-bb-branch-card" key={rep.id}>
            <div><h3>{rep.title}</h3><small>{rep.info}</small></div>
            <button type="button" className="gd-secondary" onClick={rep.run}><Download size={14} aria-hidden="true" /> Export CSV (Excel-ready)</button>
          </article>
        ))}
      </div>
      <p className="gd-bb-note" style={{ marginTop: 10 }}>Exports respect your selected branch ({metrics.selectedBranchId === "all" ? "All Branches" : metrics.selectedBranchId}) and date range ({metrics.bounds.label}). CSV files open directly in Excel; use Print / PDF view for PDF statements.</p>
    </Panel>
  );
}
