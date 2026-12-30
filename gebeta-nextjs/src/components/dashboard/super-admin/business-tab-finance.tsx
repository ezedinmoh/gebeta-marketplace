"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowRight } from "lucide-react";
import type { Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import {
  buildBusinessActivity,
  computeBusinessFinancials,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Settlement } from "@/services/dashboard/types";
import { PayoutReviewDialog } from "./business-verify-dialogs";
import { dateLabel } from "./page-utils";
import { EmptyState, InlineNotice, SectionPanel, Status } from "./ui";

export function BusinessFinanceTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const defaultRate = data.platformSettings?.commission ?? 10;
  const globalCommissionLogs = useMemo(
    () =>
      data.activityLogs
        .filter((log) => {
          const text = `${log.title} ${log.resource ?? ""} ${log.after ?? ""}`.toLowerCase();
          return text.includes("commission") || (log.resource === "settings" && text.includes("settings"));
        })
        .slice(0, 6),
    [data.activityLogs],
  );
  const finance = useMemo(
    () =>
      computeBusinessFinancials(
        vendor,
        data.orders,
        data.payments,
        data.refunds,
        data.settlements,
        defaultRate,
      ),
    [vendor, data.orders, data.payments, data.refunds, data.settlements, defaultRate],
  );
  const [reviewSettlement, setReviewSettlement] = useState<Settlement | null>(null);

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Gross order value</span><strong>{formatPrice(finance.grossOrderValue)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Platform commission ({finance.commissionRate}%)</span><strong>{formatPrice(finance.commissionGenerated)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Delivery fees (platform)</span><strong>{formatPrice(finance.deliveryFees)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Business earnings</span><strong>{formatPrice(finance.businessEarnings)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Successful payments</span><strong>{formatPrice(finance.successfulPayments)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Pending payments</span><strong>{formatPrice(finance.pendingPayments)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Refunded amount</span><strong>{formatPrice(finance.refundedAmount)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Paid / Outstanding payouts</span><strong>{formatPrice(finance.totalPaidPayouts)} / {formatPrice(finance.outstandingPayouts)}</strong></div>
      </div>

      <InlineNotice tone="info">
        Business earnings = delivered order subtotals − platform commission − approved refunds. Delivery fees and gross order value are kept strictly separate. All ledger figures are local demo records.
      </InlineNotice>

      <div className="gd-sa-grid-2">
        <SectionPanel
          title="Global platform commission"
          action={<Link className="gd-secondary" to="/dashboard/settings">Platform Settings <ArrowRight size={13} /></Link>}
        >
          <p>
            Gebeta uses one global commission rate: <strong>{finance.commissionRate}%</strong> of delivered food subtotals (inherited by every business and branch).
          </p>
          <InlineNotice tone="info">
            Individual per-business commission overrides are disabled per finalized marketplace policy. Historical orders preserve their applied commission rate when snapshotted on the order.
          </InlineNotice>
          <div className="gd-sa-event-list gd-sa-spacer-sm">
            {globalCommissionLogs.map((log) => (
              <div className="gd-sa-event-item" key={log.id}>
                <strong>{log.title}</strong>
                {log.before && log.after && <p>{log.before} → {log.after}</p>}
                <small>{dateLabel(log.date)}</small>
              </div>
            ))}
            {!globalCommissionLogs.length && (
              <p className="gd-sa-kpi-note">No global commission rate changes logged yet (current rate: {finance.commissionRate}%).</p>
            )}
          </div>
        </SectionPanel>

        <SectionPanel
          title="Settlements & payouts"
          action={<Link className="gd-text-btn" to="/dashboard/payouts">All payouts <ArrowRight size={13} /></Link>}
        >
          {finance.settlements.map((s) => (
            <div className="gd-sa-rank-row" key={s.id}>
              <div>
                <strong>{formatPrice(s.amount)}</strong>
                <small>{s.id} · {dateLabel(s.date)}</small>
              </div>
              <Status domain="payout" value={s.status} />
              {s.status !== "paid" && (
                <button type="button" className="gd-secondary" onClick={() => setReviewSettlement(s)}>
                  Review
                </button>
              )}
            </div>
          ))}
          {!finance.settlements.length && (
            <EmptyState compact title="No settlements yet" text="Completed order settlements will appear here." />
          )}
        </SectionPanel>
      </div>

      {reviewSettlement && (
        <PayoutReviewDialog
          vendor={vendor}
          settlement={reviewSettlement}
          onClose={() => setReviewSettlement(null)}
        />
      )}
    </div>
  );
}

export function BusinessActivityTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const allEntries = useMemo(
    () => buildBusinessActivity(vendor, data.activityLogs, data.accounts),
    [vendor, data.activityLogs, data.accounts],
  );
  const [sectionFilter, setSectionFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("all");
  const [query, setQuery] = useState("");

  const sections = useMemo(() => [...new Set(allEntries.map((e) => e.section))].toSorted(), [allEntries]);
  const actors = useMemo(() => [...new Set(allEntries.map((e) => e.actor))].toSorted(), [allEntries]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (sectionFilter !== "all" && e.section !== sectionFilter) return false;
      if (actorFilter !== "all" && e.actor !== actorFilter) return false;
      if (!q) return true;
      return [e.action, e.section, e.actor, e.reason ?? "", e.previousValue ?? "", e.newValue ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allEntries, sectionFilter, actorFilter, query]);

  return (
    <SectionPanel
      title={`Activity & history (${visible.length})`}
      description="Business-specific view of the platform Activity Log."
      action={<Link className="gd-text-btn" to="/dashboard/activity">Full Activity Log <ArrowRight size={13} /></Link>}
    >
      <div className="gd-sa-biz-toolbar gd-sa-spacer-xs">
        <input placeholder="Filter actions or reasons..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Filter section" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
          <option value="all">All sections</option>
          {sections.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter administrator" value={actorFilter} onChange={(e) => setActorFilter(e.target.value)}>
          <option value="all">All administrators</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      {visible.length ? (
        <div className="gd-sa-event-list">
          {visible.map((e) => (
            <div className="gd-sa-event-item" key={e.id}>
              <div className="gd-sa-badge-row">
                <strong>{e.action}</strong>
                <Status value={e.status === "danger" ? "urgent" : e.status === "warning" ? "pending" : "active"} />
              </div>
              {(e.previousValue || e.newValue) && (
                <p>
                  {e.previousValue ? `${e.previousValue} → ` : ""}
                  {e.newValue ?? ""}
                </p>
              )}
              {e.reason && <p>Reason: {e.reason}</p>}
              <small>{e.section} · {e.actor} · {dateLabel(e.timestamp)}</small>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState compact title="No matching history" text="Administrative changes for this business will appear here." />
      )}
    </SectionPanel>
  );
}
