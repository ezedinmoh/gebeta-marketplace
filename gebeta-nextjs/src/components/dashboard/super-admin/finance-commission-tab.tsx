import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgePercent, Banknote, History, Settings2, Wallet } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import {
  computeOrderCommission,
  fromSantim,
  getEffectiveCommissionBase,
  sumSantim,
  type FinanceOverviewResult,
} from "@/services/dashboard/finance-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { dateLabel, type SuperAdminPageProps } from "./page-utils";
import { InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

export function FinanceCommissionTab({
  data,
  overview,
}: {
  data: SuperAdminPageProps["data"];
  overview: FinanceOverviewResult;
}) {
  const mutation = useDashboardMutation();
  const isSuper = Boolean(data.superAdmin);
  const currentRate = data.platformSettings?.commission ?? 10;
  const base = getEffectiveCommissionBase(data.platformSettings);
  const history = data.platformSettings?.commissionHistory ?? [];

  const [view, setView] = useState<"businesses" | "orders" | "history">("businesses");
  const [showConfig, setShowConfig] = useState(false);
  const [rate, setRate] = useState(currentRate);
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [includeItemSubtotal, setIncludeItemSubtotal] = useState(base.includeItemSubtotal);
  const [includeDeliveryFee, setIncludeDeliveryFee] = useState(base.includeDeliveryFee);
  const [deductDiscounts, setDeductDiscounts] = useState(base.deductDiscounts);
  const [includeTax, setIncludeTax] = useState(base.includeTax);
  const [taxRatePct, setTaxRatePct] = useState(base.taxRatePct);
  const [refundPolicy, setRefundPolicy] = useState<"proportional" | "retained" | "recalculated">(base.refundCommissionPolicy ?? "proportional");

  const previewTotal = fromSantim(
    sumSantim(
      data.orders
        .filter((o) => o.status === "delivered")
        .map((o) => {
          const { commissionRate: _snap, ...cleanOrder } = o;
          return computeOrderCommission(
            cleanOrder,
            rate,
            {
              includeItemSubtotal,
              includeDeliveryFee,
              deductDiscounts,
              includeTax,
              taxRatePct,
              refundCommissionPolicy: refundPolicy,
            },
          ).commissionAmount;
        }),
    ),
  );

  const settledCommission = overview.commissionRows
    .filter((r) => r.settlementStatus === "paid")
    .reduce((s, r) => s + r.commission, 0);
  const pendingCommission = Math.max(0, overview.kpis.platformCommission - settledCommission);

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Global rate" value={currentRate} icon={BadgePercent} tone="plum" format={(v) => `${v}%`} detail="No per-business overrides" />
        <MetricCard label="Commission generated" value={overview.kpis.platformCommission} icon={Banknote} tone="green" format={(v) => formatPrice(Math.round(v))} detail={`${overview.orderCommissions.length} completed order(s)`} />
        <MetricCard label="Realized (settled)" value={settledCommission} icon={Wallet} tone="blue" format={(v) => formatPrice(Math.round(v))} detail="From paid settlements" />
        <MetricCard label="Pending settlement" value={pendingCommission} icon={History} tone="orange" format={(v) => formatPrice(Math.round(v))} detail="Open settlement balance" />
      </div>

      <div className="gd-sa-grid-2-wide">
        <SectionPanel
          title="Global commission base rules"
          description="Explicit inclusion/exclusion rules applied to new eligible orders. Historical snapshots are never recalculated."
          action={
            isSuper ? (
              <button
                className="gd-primary"
                onClick={() => {
                  setRate(currentRate);
                  setIncludeItemSubtotal(base.includeItemSubtotal);
                  setIncludeDeliveryFee(base.includeDeliveryFee);
                  setDeductDiscounts(base.deductDiscounts);
                  setIncludeTax(base.includeTax);
                  setTaxRatePct(base.taxRatePct);
                  setReason("");
                  setShowConfig(true);
                }}
              >
                <Settings2 size={14} /> Update global rate
              </button>
            ) : undefined
          }
        >
          <div className="gd-sa-grid-4">
            <div className="gd-sa-mini-stat"><span>Item subtotal</span><strong>{base.includeItemSubtotal ? "Included" : "Excluded"}</strong></div>
            <div className="gd-sa-mini-stat"><span>Delivery fee</span><strong>{base.includeDeliveryFee ? "Included" : "Excluded"}</strong></div>
            <div className="gd-sa-mini-stat"><span>Discounts</span><strong>{base.deductDiscounts ? "Deducted" : "Ignored"}</strong></div>
            <div className="gd-sa-mini-stat"><span>Refund policy</span><strong style={{ textTransform: "capitalize" }}>{base.refundCommissionPolicy ?? "proportional"}</strong></div>
          </div>
          <InlineNotice tone="info" title="Historical preservation rule">
            Each delivered order keeps the rate snapshotted when processed. Updating the global rate only applies to future eligible orders after the effective date.
          </InlineNotice>
        </SectionPanel>

        <SectionPanel title="Commission by category">
          {overview.categoryBreakdown.length ? (
            <div className="gd-sa-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.categoryBreakdown} layout="vertical" margin={{ top: 4, right: 12, left: 6, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number) => formatPrice(value)} contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                  <Bar dataKey="commission" fill="var(--gd-plum)" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="gd-sa-kpi-note">No completed order commissions in the selected filter.</p>
          )}
        </SectionPanel>
      </div>

      <div className="gd-sa-tabs">
        <button className={view === "businesses" ? "active" : ""} onClick={() => setView("businesses")}>By Business</button>
        <button className={view === "orders" ? "active" : ""} onClick={() => setView("orders")}>Order Records ({overview.orderCommissions.length})</button>
        <button className={view === "history" ? "active" : ""} onClick={() => setView("history")}>Change History ({history.length})</button>
      </div>

      {view === "businesses" && (
        <DataTable
          rows={overview.commissionRows}
          viewKey="finance-commission-biz-v2"
          getId={(row) => row.id}
          columns={[
            { id: "business", label: "Business", sortValue: (r) => r.business, exportValue: (r) => r.business, render: (r) => <><strong>{r.business}</strong><small>{r.zone}</small></> },
            { id: "orders", label: "Orders", sortValue: (r) => r.orders, exportValue: (r) => r.orders, render: (r) => r.orders },
            { id: "gross", label: "Eligible base", sortValue: (r) => r.eligibleGross, exportValue: (r) => r.eligibleGross, render: (r) => formatPrice(r.eligibleGross) },
            { id: "commission", label: "Commission", sortValue: (r) => r.commission, exportValue: (r) => r.commission, render: (r) => <strong>{formatPrice(r.commission)}</strong> },
            { id: "refunds", label: "Refunds", sortValue: (r) => r.refunds, render: (r) => formatPrice(r.refunds) },
            { id: "net", label: "Net earnings", sortValue: (r) => r.netEarnings, exportValue: (r) => r.netEarnings, render: (r) => formatPrice(r.netEarnings) },
            { id: "status", label: "Settlement", sortValue: (r) => r.settlementStatus, render: (r) => <Status value={r.settlementStatus} /> },
          ]}
        />
      )}

      {view === "orders" && (
        <DataTable
          rows={overview.orderCommissions}
          viewKey="finance-commission-orders-v2"
          getId={(row) => row.orderId}
          columns={[
            { id: "order", label: "Order", sortValue: (r) => r.orderId, exportValue: (r) => r.orderId, render: (r) => orderNumber(r.orderId) },
            { id: "biz", label: "Business", sortValue: (r) => data.vendors.find((v) => v.id === r.shopId)?.name ?? "", render: (r) => data.vendors.find((v) => v.id === r.shopId)?.name ?? r.shopId },
            { id: "eligible", label: "Eligible amount", sortValue: (r) => r.eligibleAmount, exportValue: (r) => r.eligibleAmount, render: (r) => formatPrice(r.eligibleAmount) },
            { id: "rate", label: "Rate", sortValue: (r) => r.commissionRate, render: (r) => `${r.commissionRate}%${r.usedSnapshotRate ? " (snap)" : ""}` },
            { id: "comm", label: "Commission", sortValue: (r) => r.commissionAmount, exportValue: (r) => r.commissionAmount, render: (r) => <strong>{formatPrice(r.commissionAmount)}</strong> },
            { id: "earn", label: "Business earnings", sortValue: (r) => r.businessEarnings, exportValue: (r) => r.businessEarnings, render: (r) => formatPrice(r.businessEarnings) },
            { id: "date", label: "Date", sortValue: (r) => r.date, render: (r) => dateLabel(r.date) },
          ]}
        />
      )}

      {view === "history" && (
        history.length ? (
          <DataTable
            rows={history}
            viewKey="finance-commission-history-v2"
            getId={(row) => row.id}
            columns={[
              { id: "change", label: "Rate change", sortValue: (r) => r.createdAt, render: (r) => <strong>{r.previousRate}% → {r.newRate}%</strong> },
              { id: "effective", label: "Effective date", sortValue: (r) => r.effectiveDate, render: (r) => r.effectiveDate },
              { id: "actor", label: "Admin", sortValue: (r) => r.actor, render: (r) => r.actor },
              { id: "reason", label: "Reason", sortValue: (r) => r.reason, render: (r) => r.reason },
              { id: "recorded", label: "Recorded", sortValue: (r) => r.createdAt, render: (r) => dateLabel(r.createdAt) },
            ]}
          />
        ) : (
          <SectionPanel title="No rate changes recorded yet">
            <p className="gd-sa-kpi-note">
              Current global commission rate is {currentRate}%. Changes made here append an immutable audit entry while preserving existing order snapshots.
            </p>
          </SectionPanel>
        )
      )}

      {showConfig && (
        <ModalDialog
          title="Update global commission & base rules"
          description="Applies only to future eligible orders after the effective date. Historical orders retain their original rate."
          onClose={() => setShowConfig(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowConfig(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    value: "commission_config",
                    payload: {
                      rate,
                      effectiveDate,
                      reason,
                      includeItemSubtotal,
                      includeDeliveryFee,
                      deductDiscounts,
                      includeTax,
                      taxRatePct,
                      refundCommissionPolicy: refundPolicy,
                    },
                  });
                  setShowConfig(false);
                }}
              >
                Save configuration
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <div className="gd-sa-form-grid">
              <label>
                Global commission (%)
                <input type="number" min={0} max={50} step="0.5" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
              </label>
              <label>
                Effective date
                <input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
              </label>
            </div>
            <SectionPanel title="Commission calculation base">
              <div className="gd-sa-form-stack">
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={includeItemSubtotal} onChange={(e) => setIncludeItemSubtotal(e.target.checked)} />
                  Include item / product subtotal
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={includeDeliveryFee} onChange={(e) => setIncludeDeliveryFee(e.target.checked)} />
                  Include delivery fee
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={deductDiscounts} onChange={(e) => setDeductDiscounts(e.target.checked)} />
                  Deduct promotional discounts
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={includeTax} onChange={(e) => setIncludeTax(e.target.checked)} />
                  Include tax
                </label>
                {includeTax && (
                  <label>
                    Tax rate (%)
                    <input type="number" min={0} max={30} step="0.5" value={taxRatePct} onChange={(e) => setTaxRatePct(Number(e.target.value))} />
                  </label>
                )}
                <label>
                  Refund & commission policy
                  <select value={refundPolicy} onChange={(e) => setRefundPolicy(e.target.value === "retained" || e.target.value === "recalculated" ? e.target.value : "proportional")}>
                    <option value="proportional">Reversed proportionally</option>
                    <option value="retained">Retained by Gebeta</option>
                    <option value="recalculated">Recalculated on remaining base</option>
                  </select>
                </label>
              </div>
            </SectionPanel>
            <InlineNotice tone="info" title={`Impact preview (future orders only): ${formatPrice(Math.round(previewTotal))}`}>
              Current recorded commission: {formatPrice(Math.round(overview.kpis.platformCommission))}. Preview delta: {previewTotal >= overview.kpis.platformCommission ? "+" : ""}{formatPrice(Math.round(previewTotal - overview.kpis.platformCommission))}. Historical order snapshots are never altered.
            </InlineNotice>
            <label>
              Change reason (required)
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Annual marketplace fee adjustment…" />
            </label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
