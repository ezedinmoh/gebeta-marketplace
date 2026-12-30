import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock3,
  Landmark,
  Pause,
  Plus,
  RefreshCw,
  Settings2,
  Smartphone,
  Wallet,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { PayoutRun } from "@/services/dashboard/types";
import {
  computeNetPayoutBreakdown,
  computeOrderCommission,
  currentMonthlyPeriod,
  fromSantim,
  getEffectiveCommissionBase,
  getEffectiveSettlementPolicy,
  getSettledOrderIds,
  normalizeRefundStatus,
  sumSantim,
  toSantim,
  type FinanceFilters,
  type FinanceOverviewResult,
} from "@/services/dashboard/finance-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { DetailDrawer, InlineNotice, LoadingButton, MetricCard, RelativeTime, SectionPanel, Status } from "./ui";

const contains = (q: string, ...vals: Array<string | number | undefined>) =>
  vals.join(" ").toLowerCase().includes(q.trim().toLowerCase());

export function FinancePayoutsTab({
  data,
  overview,
  filters,
}: {
  data: SuperAdminPageProps["data"];
  overview: FinanceOverviewResult;
  filters: FinanceFilters;
}) {
  const mutation = useDashboardMutation();
  const isSuper = Boolean(data.superAdmin);
  const policy = getEffectiveSettlementPolicy(data.platformSettings);
  const [selected, setSelected] = useState<PayoutRun | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [payTarget, setPayTarget] = useState<PayoutRun | null>(null);
  const [holdTarget, setHoldTarget] = useState<PayoutRun | null>(null);
  const [refInput, setRefInput] = useState("");
  const [holdReason, setHoldReason] = useState("");

  // Create form state
  const [shopId, setShopId] = useState(data.vendors[0]?.id ?? "batch");
  const [period, setPeriod] = useState(() => currentMonthlyPeriod());
  const [destType, setDestType] = useState<"bank" | "mobile_money">("bank");
  const [destAccount, setDestAccount] = useState("");
  const [adjustments, setAdjustments] = useState(0);
  const [credits, setCredits] = useState(0);

  // Policy form state
  const [minThreshold, setMinThreshold] = useState(policy.minimumThreshold);
  const [settlementDay, setSettlementDay] = useState(policy.settlementDayOfMonth);
  const [allowBank, setAllowBank] = useState(policy.allowedDestinations.includes("bank"));
  const [allowMobile, setAllowMobile] = useState(policy.allowedDestinations.includes("mobile_money"));

  const runs = useMemo(() => {
    return (data.superAdmin?.payoutRuns ?? [])
      .filter((run) => {
        if (filters.businessId !== "all" && run.shopId && run.shopId !== filters.businessId) return false;
        if (filters.status !== "all" && run.status !== filters.status) return false;
        const bizName = run.shopId ? data.vendors.find((v) => v.id === run.shopId)?.name ?? "" : "Batch";
        return contains(filters.q, run.id, run.period, run.status, run.destinationAccount, bizName);
      })
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.superAdmin?.payoutRuns, data.vendors, filters]);

  const previewBreakdown = useMemo(() => {
    if (shopId === "batch") return null;
    const base = getEffectiveCommissionBase(data.platformSettings);
    const settled = getSettledOrderIds(data.superAdmin?.payoutRuns ?? []);
    const delivered = data.orders.filter(
      (o) => o.shop_id === shopId && o.status === "delivered" && !settled.has(o.id),
    );
    const calcs = delivered.map((o) => computeOrderCommission(o, data.platformSettings?.commission ?? 10, base));
    const eligibleGross = fromSantim(sumSantim(calcs.map((c) => c.eligibleAmount)));
    const commissionDeducted = fromSantim(sumSantim(calcs.map((c) => c.commissionAmount)));
    const businessEarnings = fromSantim(sumSantim(calcs.map((c) => c.businessEarnings)));
    const refundDeductions = fromSantim(
      data.refunds
        .filter((r) => r.shopId === shopId && ["approved", "processing", "successful"].includes(normalizeRefundStatus(r.status)))
        .reduce((acc, r) => acc + toSantim(r.amount), 0),
    );
    return {
      orderCount: delivered.length,
      ...computeNetPayoutBreakdown({
        eligibleGross,
        commissionDeducted,
        eligibleEarnings: businessEarnings,
        refundDeductions,
        otherAdjustments: adjustments,
        approvedCredits: credits,
      }),
    };
  }, [shopId, data.orders, data.refunds, data.platformSettings, data.superAdmin?.payoutRuns, adjustments, credits]);

  const allRuns = data.superAdmin?.payoutRuns ?? [];
  const processingCount = allRuns.filter((r) => r.status === "processing").length;
  const failedCount = allRuns.filter((r) => r.status === "failed").length;
  const outstandingTotal = overview.commissionRows.reduce((s, r) => s + r.outstanding, 0);

  return (
    <div className="gd-sa-page-stack">
      {!isSuper && (
        <InlineNotice tone="info" title="Super Admin payout control">
          Manual payout runs and settlement policies require Super Admin access.
        </InlineNotice>
      )}
      <div className="gd-sa-grid-4">
        <MetricCard label="Payable business balances" value={outstandingTotal} icon={Wallet} tone="orange" format={(v) => formatPrice(Math.round(v))} detail="Net after commission & refunds" />
        <MetricCard label="Payouts completed" value={overview.kpis.payoutsCompleted} icon={CheckCircle2} tone="green" format={(v) => formatPrice(Math.round(v))} detail={`${allRuns.filter((r) => r.status === "paid").length} settled run(s)`} />
        <MetricCard label="Pending / Processing" value={overview.kpis.pendingPayouts} icon={Clock3} tone="blue" format={(v) => formatPrice(Math.round(v))} detail={`${processingCount} processing · monthly manual`} />
        <MetricCard label="Failed / Held" value={failedCount + allRuns.filter((r) => r.status === "held").length} icon={AlertTriangle} tone="red" detail={`${failedCount} failed attempt(s)`} />
      </div>

      <SectionPanel
        title="Monthly manual settlement policy"
        description="Confirmed operating model: payouts are initiated manually each monthly cycle to registered bank or mobile money accounts."
        action={
          isSuper ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="gd-secondary" onClick={() => setShowPolicy(true)}>
                <Settings2 size={14} /> Settlement rules
              </button>
              <button className="gd-primary" onClick={() => setShowCreate(true)}>
                <Plus size={14} /> Create payout
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="gd-sa-grid-4">
          <div className="gd-sa-mini-stat"><span>Processing</span><strong>Manual only</strong></div>
          <div className="gd-sa-mini-stat"><span>Frequency</span><strong>Monthly (day {policy.settlementDayOfMonth})</strong></div>
          <div className="gd-sa-mini-stat"><span>Minimum threshold</span><strong>{formatPrice(policy.minimumThreshold)}</strong></div>
          <div className="gd-sa-mini-stat">
            <span>Destinations</span>
            <strong>{policy.allowedDestinations.map((d) => (d === "bank" ? "Bank" : "Mobile money")).join(" + ")}</strong>
          </div>
        </div>
      </SectionPanel>

      <DataTable
        rows={runs}
        viewKey="finance-payouts-v2"
        getId={(run) => run.id}
        onRowClick={setSelected}
        columns={[
          {
            id: "id",
            label: "Payout ID",
            sortValue: (r) => r.id,
            exportValue: (r) => r.id,
            render: (r) => (
              <>
                <strong>{r.id}</strong>
                <small>{r.period} · <RelativeTime date={r.createdAt} /></small>
              </>
            ),
          },
          {
            id: "biz",
            label: "Business / Scope",
            sortValue: (r) => r.shopId ?? "batch",
            render: (r) =>
              r.shopId
                ? data.vendors.find((v) => v.id === r.shopId)?.name ?? r.shopId
                : `Batch (${r.businessCount} businesses)`,
          },
          {
            id: "dest",
            label: "Destination",
            sortValue: (r) => r.destinationType ?? "bank",
            render: (r) => (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                {r.destinationType === "mobile_money" ? <Smartphone size={13} /> : <Landmark size={13} />}
                {r.destinationType === "mobile_money" ? "Mobile money" : "Bank"}
                {r.destinationAccount ? ` · ${r.destinationAccount}` : ""}
              </span>
            ),
          },
          {
            id: "amount",
            label: "Net payable",
            sortValue: (r) => r.amount,
            exportValue: (r) => r.amount,
            render: (r) => <strong>{formatPrice(r.amount)}</strong>,
          },
          {
            id: "ref",
            label: "Provider Ref",
            sortValue: (r) => r.providerRef ?? "",
            render: (r) => r.providerRef ?? "—",
          },
          {
            id: "status",
            label: "Status",
            sortValue: (r) => r.status,
            render: (r) => <Status value={r.status} />,
          },
        ]}
      />

      {selected && (
        <DetailDrawer
          title={selected.id}
          eyebrow="PAYOUT SETTLEMENT"
          onClose={() => setSelected(null)}
          footer={
            selected.status !== "paid" ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {selected.status !== "held" && (
                  <button className="gd-secondary" onClick={() => { setHoldTarget(selected); setHoldReason(""); }}>
                    <Pause size={14} /> Hold
                  </button>
                )}
                {selected.status === "held" && (
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "payouts", action: "update", id: selected.id, value: "review" }); setSelected(null); }}>
                    Release hold
                  </button>
                )}
                {selected.status !== "cancelled" && selected.status !== "processing" && (
                  <button className="gd-sa-danger" onClick={() => { mutation.mutate({ resource: "payouts", action: "update", id: selected.id, value: "cancelled" }); setSelected(null); }}>
                    Cancel
                  </button>
                )}
                {(selected.status === "pending" || selected.status === "failed") && (
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "payouts", action: "update", id: selected.id, value: "review" }); setSelected(null); }}>
                    <RefreshCw size={14} /> {selected.status === "failed" ? "Retry" : "Review"}
                  </button>
                )}
                {selected.status === "review" && (
                  <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "payouts", action: "update", id: selected.id, value: "approved" }); setSelected(null); }}>
                    Approve
                  </button>
                )}
                {selected.status === "approved" && (
                  <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "payouts", action: "update", id: selected.id, value: "processing" }); setSelected(null); }}>
                    Mark processing
                  </button>
                )}
                {(selected.status === "approved" || selected.status === "processing") && (
                  <button className="gd-primary" onClick={() => { setPayTarget(selected); setRefInput(selected.providerRef ?? ""); }}>
                    <Banknote size={14} /> Confirm paid
                  </button>
                )}
              </div>
            ) : undefined
          }
        >
          <div className="gd-sa-page-stack">
            <Status value={selected.status} />
            <InlineNotice tone="warning" title="Manual demo settlement">
              Confirming a payout updates local state only. No real bank or mobile money transfer is executed.
            </InlineNotice>
            <DetailList
              items={[
                ["Period", selected.period],
                ["Business", selected.shopId ? data.vendors.find((v) => v.id === selected.shopId)?.name ?? selected.shopId : `${selected.businessCount} business(es)`],
                ["Destination", `${selected.destinationType === "mobile_money" ? "Mobile money" : "Bank"}${selected.destinationAccount ? ` · ${selected.destinationAccount}` : ""}`],
                ["Provider / Bank ref", selected.providerRef ?? "Not confirmed yet"],
                ["Approved by", selected.approvedBy ?? "—"],
                ["Hold reason", selected.holdReason ?? "—"],
                ["Created", dateLabel(selected.createdAt)],
                ["Settled", selected.paidAt ? dateLabel(selected.paidAt) : "—"],
              ]}
            />
            <SectionPanel title="Payout calculation (no double commission deduction)">
              <DetailList
                items={[
                  ["Eligible order amount", formatPrice(selected.eligibleGross ?? selected.eligibleEarnings ?? selected.amount)],
                  ["Commission (deducted once)", `- ${formatPrice(selected.commissionDeducted ?? 0)}`],
                  ["Business earnings", formatPrice(selected.eligibleEarnings ?? selected.amount)],
                  ["Refund / other deductions", `- ${formatPrice((selected.refundDeductions ?? 0) + (selected.otherAdjustments ?? 0))}`],
                  ["Approved credits", `+ ${formatPrice(selected.approvedCredits ?? 0)}`],
                  ["Net payable", formatPrice(selected.amount)],
                  ["Included orders", `${selected.orderIds?.length ?? 0} order reference(s)`],
                ]}
              />
            </SectionPanel>
          </div>
        </DetailDrawer>
      )}

      {showCreate && (
        <ModalDialog
          title="Create manual monthly payout"
          description="Calculates net payable earnings with recorded commission and refund deductions."
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <LoadingButton
                className="gd-primary"
                pending={mutation.isPending}
                onClick={() => {
                  mutation.mutate({
                    resource: "payouts",
                    action: "create",
                    ...(shopId !== "batch" ? { shopId } : {}),
                    payload: {
                      shopId,
                      period,
                      destinationType: destType,
                      destinationAccount: destAccount,
                      otherAdjustments: adjustments,
                      approvedCredits: credits,
                    },
                  });
                  setShowCreate(false);
                }}
              >
                Create payout run
              </LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>
              Target business
              <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
                <option value="batch">All pending settlements (batch)</option>
                {data.vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </label>
            <div className="gd-sa-form-grid">
              <label>
                Monthly period
                <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
              </label>
              <label>
                Destination type
                <select value={destType} onChange={(e) => setDestType(e.target.value === "mobile_money" ? "mobile_money" : "bank")}>
                  <option value="bank">Bank account</option>
                  <option value="mobile_money">Mobile money</option>
                </select>
              </label>
            </div>
            {shopId !== "batch" && (
              <>
                <div className="gd-sa-form-grid">
                  <label>
                    Account / phone reference
                    <input value={destAccount} onChange={(e) => setDestAccount(e.target.value)} placeholder={destType === "bank" ? "CBE 1000xxxxxxxx" : "Telebirr +2519..."} />
                  </label>
                  <label>
                    Deductions (ETB)
                    <input type="number" min={0} value={adjustments} onChange={(e) => setAdjustments(Math.max(0, Number(e.target.value)))} />
                  </label>
                  <label>
                    Approved credits (ETB)
                    <input type="number" min={0} value={credits} onChange={(e) => setCredits(Math.max(0, Number(e.target.value)))} />
                  </label>
                </div>
                {previewBreakdown && (
                  <SectionPanel title={`Unsettled preview (${previewBreakdown.orderCount} order(s))`}>
                    <DetailList
                      items={[
                        ["Eligible order amount", formatPrice(previewBreakdown.eligibleGross)],
                        ["Commission (once)", `- ${formatPrice(previewBreakdown.commissionDeducted)}`],
                        ["Business earnings", formatPrice(previewBreakdown.eligibleEarnings)],
                        ["Approved deductions", `- ${formatPrice(previewBreakdown.refundDeductions + previewBreakdown.otherAdjustments)}`],
                        ["Approved credits", `+ ${formatPrice(previewBreakdown.approvedCredits)}`],
                        ["Net payable", formatPrice(previewBreakdown.netPayable)],
                      ]}
                    />
                  </SectionPanel>
                )}
              </>
            )}
          </div>
        </ModalDialog>
      )}

      {payTarget && (
        <ModalDialog
          title="Confirm payout with provider reference"
          description="Only mark a payout successful after verifying the bank or mobile money reference."
          onClose={() => setPayTarget(null)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setPayTarget(null)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "payouts",
                    action: "update",
                    id: payTarget.id,
                    value: "paid",
                    payload: { providerRef: refInput },
                  });
                  setPayTarget(null);
                  setSelected(null);
                }}
              >
                Mark demo paid
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <p><strong>{payTarget.id}</strong> · {formatPrice(payTarget.amount)}</p>
            <label>
              Bank / Mobile money transfer reference (required)
              <input value={refInput} onChange={(e) => setRefInput(e.target.value)} placeholder="e.g. CBE-FT26120987" />
            </label>
          </div>
        </ModalDialog>
      )}

      {holdTarget && (
        <ModalDialog
          title="Hold payout"
          description="Requires a recorded reason before pausing settlement."
          onClose={() => setHoldTarget(null)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setHoldTarget(null)}>Cancel</button>
              <button
                className="gd-sa-danger"
                onClick={() => {
                  mutation.mutate({
                    resource: "payouts",
                    action: "update",
                    id: holdTarget.id,
                    value: "held",
                    payload: { reason: holdReason },
                  });
                  setHoldTarget(null);
                  setSelected(null);
                }}
              >
                Hold payout
              </button>
            </>
          }
        >
          <label className="gd-sa-form-stack">
            Hold reason
            <textarea value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="Explain why this payout is on hold…" />
          </label>
        </ModalDialog>
      )}

      {showPolicy && (
        <ModalDialog
          title="Monthly settlement rules"
          description="Payouts remain manual and monthly under the confirmed Gebeta policy."
          onClose={() => setShowPolicy(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowPolicy(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "finance",
                    action: "update",
                    value: "settlement_policy",
                    payload: {
                      minimumThreshold: minThreshold,
                      settlementDayOfMonth: settlementDay,
                      allowBank,
                      allowMobile,
                    },
                  });
                  setShowPolicy(false);
                }}
              >
                Save rules
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <div className="gd-sa-form-grid">
              <label>
                Minimum threshold (ETB)
                <input type="number" min={0} value={minThreshold} onChange={(e) => setMinThreshold(Math.max(0, Number(e.target.value)))} />
              </label>
              <label>
                Settlement day (1–28)
                <input type="number" min={1} max={28} value={settlementDay} onChange={(e) => setSettlementDay(Math.min(28, Math.max(1, Number(e.target.value))))} />
              </label>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={allowBank} onChange={(e) => setAllowBank(e.target.checked)} />
              Allow bank account payouts
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={allowMobile} onChange={(e) => setAllowMobile(e.target.checked)} />
              Allow mobile money payouts
            </label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
