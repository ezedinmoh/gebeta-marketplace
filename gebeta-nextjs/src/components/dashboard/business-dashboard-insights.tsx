"use client";
import { Link } from "@/lib/navigation";
import {
  ArrowRight,
  Bell,
  Building2,
  Clock3,
  Megaphone,
  MessageSquare,
  Package,
  RotateCcw,
  ShoppingBag,
  Star,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type {
  BusinessActivityItem,
  computeBusinessDashboardMetrics,
} from "@/services/dashboard/business-dashboard-metrics";
import { Empty, Panel } from "./shared";

type Metrics = ReturnType<typeof computeBusinessDashboardMetrics>;

function ActivityIcon({ kind }: { kind: BusinessActivityItem["kind"] }) {
  switch (kind) {
    case "cancelled": return <Clock3 size={15} aria-hidden="true" />;
    case "branch": return <Building2 size={15} aria-hidden="true" />;
    case "review": return <Star size={15} aria-hidden="true" />;
    case "payout": return <Wallet size={15} aria-hidden="true" />;
    case "refund": return <RotateCcw size={15} aria-hidden="true" />;
    case "product": return <Package size={15} aria-hidden="true" />;
    case "announcement": return <Megaphone size={15} aria-hidden="true" />;
    default: return <ShoppingBag size={15} aria-hidden="true" />;
  }
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

export function BusinessDashboardInsights({ metrics }: { metrics: Metrics }) {
  const { productInsights, customerInsights, financeSummary, activityFeed } = metrics;
  const ratingTrendLabel =
    customerInsights.ratingDelta > 0
      ? `↑ +${customerInsights.ratingDelta.toFixed(1)} vs prior period`
      : customerInsights.ratingDelta < 0
        ? `↓ ${customerInsights.ratingDelta.toFixed(1)} vs prior period`
        : "→ Stable vs prior period";

  return (
    <>
      {/* E. Product & Menu Insights + F. Customer & Review Insights */}
      <div className="gd-bo-grid-even">
        <Panel
          title="Product & menu insights"
          action={<Link to="/dashboard/products">View catalog <ArrowRight size={14} aria-hidden="true" /></Link>}
        >
          <div className="gd-bo-mini-grid">
            <div className="gd-bo-mini"><span>Assigned</span><strong>{productInsights.totalAssigned}</strong></div>
            <div className="gd-bo-mini"><span>Available</span><strong>{productInsights.availableCount}</strong></div>
            <div className="gd-bo-mini"><span>Unavailable</span><strong>{productInsights.unavailableCount}</strong></div>
            <div className="gd-bo-mini"><span>Price overrides</span><strong>{productInsights.priceOverrideCount}</strong></div>
          </div>

          <div className="gd-bo-subhead">Best-selling products</div>
          {productInsights.bestSellers.length ? (
            <div className="gd-bo-list">
              {productInsights.bestSellers.map((item) => (
                <div className="gd-bo-list-row" key={`best-${item.id}`}>
                  <div>
                    <strong>{item.name}</strong>
                    <small>{item.quantity} sold · {item.available ? "Available" : "Unavailable"}</small>
                  </div>
                  <strong>{formatPrice(item.revenue)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <Empty text="No completed product sales in this period." />
          )}

          <div className="gd-bo-subhead">Lowest-performing products</div>
          {productInsights.lowestPerformers.length ? (
            <div className="gd-bo-list">
              {productInsights.lowestPerformers.map((item) => (
                <div className="gd-bo-list-row" key={`low-${item.id}`}>
                  <div>
                    <strong>{item.name}</strong>
                    <small>{item.quantity} sold · {item.available ? "Available" : "Unavailable"}</small>
                  </div>
                  <strong>{formatPrice(item.revenue)}</strong>
                </div>
              ))}
            </div>
          ) : null}

          {productInsights.byBranch.length > 0 && (
            <>
              <div className="gd-bo-subhead">Product coverage by branch</div>
              <div className="gd-bo-table-wrap">
                <table className="gd-bo-table">
                  <thead>
                    <tr>
                      <th>Branch</th>
                      <th className="num">Assigned</th>
                      <th className="num">Avail.</th>
                      <th className="num">Unavail.</th>
                      <th className="num">Overrides</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productInsights.byBranch.map((b) => (
                      <tr key={b.branchId}>
                        <td>{b.branchName}</td>
                        <td className="num">{b.total}</td>
                        <td className="num">{b.available}</td>
                        <td className="num">{b.unavailable}</td>
                        <td className="num">{b.overrides}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <p className="gd-bo-note">
            <UtensilsCrossed size={12} aria-hidden="true" /> Monitoring only — global product creation, editing, and publishing remain controlled by Gebeta administrators.
          </p>
        </Panel>

        <Panel
          title="Customer & review insights"
          action={<Link to="/dashboard/customers">Customers & feedback <ArrowRight size={14} aria-hidden="true" /></Link>}
        >
          <div className="gd-bo-mini-grid">
            <div className="gd-bo-mini"><span>Served</span><strong>{customerInsights.totalCustomers}</strong></div>
            <div className="gd-bo-mini"><span>Returning</span><strong>{customerInsights.returningCustomers}</strong></div>
            <div className="gd-bo-mini"><span>Avg rating</span><strong>{customerInsights.averageRating.toFixed(1)} ★</strong></div>
            <div className="gd-bo-mini"><span>Unanswered</span><strong>{customerInsights.unansweredReviews}</strong></div>
          </div>
          <p className={`gd-bo-delta ${customerInsights.ratingDelta > 0 ? "is-up" : customerInsights.ratingDelta < 0 ? "is-down" : ""}`} style={{ marginBottom: 10 }}>
            Rating trend: {ratingTrendLabel}
          </p>
          {customerInsights.recentReviews.length ? (
            <div className="gd-bo-list">
              {customerInsights.recentReviews.map((review) => (
                <div className="gd-bo-list-row" key={review.id}>
                  <div>
                    <strong>{review.rating} ★ · {review.reply || review.officialResponse ? "Replied" : "Awaiting reply"}</strong>
                    <small>{review.comment}</small>
                  </div>
                  <MessageSquare size={14} aria-hidden="true" />
                </div>
              ))}
            </div>
          ) : (
            <Empty text="No customer reviews recorded for this branch yet." />
          )}
          <p className="gd-bo-note">
            <Users size={12} aria-hidden="true" /> Returning customers placed 2+ non-cancelled orders. Full Reviews & Ratings workspace for owners is scoped via permissions.
          </p>
        </Panel>
      </div>

      {/* G. Finance Summary + H. Prioritized Notifications & Activity */}
      <div className="gd-bo-grid-even">
        <Panel
          title="Finance summary"
          action={<Link to="/dashboard/finance">Open finance <ArrowRight size={14} aria-hidden="true" /></Link>}
        >
          <div className="gd-bo-finance-rows">
            <div className="gd-bo-fin-row"><span>Gross sales (before deductions)</span><strong>{formatPrice(financeSummary.grossSales)}</strong></div>
            <div className="gd-bo-fin-row"><span>Platform commission ({financeSummary.commissionRate}%)</span><strong>− {formatPrice(financeSummary.platformCommission)}</strong></div>
            <div className="gd-bo-fin-row"><span>Approved refund deductions</span><strong>− {formatPrice(financeSummary.refundDeductions)}</strong></div>
            <div className="gd-bo-fin-row is-total"><span>Net payable</span><strong>{formatPrice(financeSummary.netPayable)}</strong></div>
            <div className="gd-bo-fin-row">
              <span>Last payout</span>
              <strong>{financeSummary.lastPayout ? `${formatPrice(financeSummary.lastPayout.amount)} (${financeSummary.lastPayout.period})` : "None recorded"}</strong>
            </div>
            <div className="gd-bo-fin-row">
              <span>Next expected monthly payout</span>
              <strong>{formatDate(financeSummary.nextExpectedPayoutDate)}</strong>
            </div>
          </div>
          <div className="gd-bo-links">
            <Link to="/dashboard/finance/payments">Payment history</Link>
            <Link to="/dashboard/finance/settlements">Payout statements</Link>
            <Link to="/dashboard/finance/refunds">Refund records</Link>
            <Link to="/dashboard/finance/earnings">Commission breakdown</Link>
          </div>
          <p className="gd-bo-note">Read-only summary (demo). Owners cannot approve payouts, refunds, or modify the global commission rate.</p>
        </Panel>

        <Panel
          title="Notifications & recent activity"
          action={<Link to="/dashboard/notifications">View all <ArrowRight size={14} aria-hidden="true" /></Link>}
        >
          {activityFeed.length ? (
            <div className="gd-bo-list">
              {activityFeed.map((item) => (
                <Link key={item.id} to={item.href as never} className="gd-bo-list-row gd-bo-link-row">
                  <div>
                    <strong>
                      <span className={`gd-bo-prio is-${item.priority}`} aria-label={`${item.priority} priority`} />
                      <ActivityIcon kind={item.kind} /> {item.title}
                    </strong>
                    <small>{item.detail}</small>
                  </div>
                  <small>{formatDate(item.timestamp)}</small>
                </Link>
              ))}
            </div>
          ) : (
            <Empty text="No recent business events." />
          )}
          <p className="gd-bo-note">
            <Bell size={12} aria-hidden="true" /> Sorted by importance: new/cancelled orders, pending refunds, low ratings, payouts, branch updates, and Gebeta announcements (demo).
          </p>
        </Panel>
      </div>
    </>
  );
}
