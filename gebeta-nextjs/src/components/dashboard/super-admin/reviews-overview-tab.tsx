import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bike,
  CheckCircle2,
  Flag,
  MessageSquareText,
  Package,
  ShieldCheck,
  Smartphone,
  Star,
  Store,
} from "lucide-react";
import {
  computeReviewKpis,
  computeReviewTargetBreakdowns,
} from "@/services/dashboard/review-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Review } from "@/services/dashboard/types";
import { EmptyState, InlineNotice, MetricCard, SectionPanel } from "./ui";

export function ReviewsOverviewTab({
  reviews,
  data,
  onSelectTab,
}: {
  reviews: Review[];
  data: DashboardData;
  onSelectTab: (tab: "product" | "business" | "delivery" | "platform" | "moderation") => void;
}) {
  const kpis = computeReviewKpis(reviews, data.orders);
  const breakdowns = computeReviewTargetBreakdowns(reviews, data.vendors, data.products, data.riders);
  const maxDist = Math.max(1, ...kpis.distribution.map((d) => d.count));

  const compareData = [
    { type: "Products", avg: kpis.product.avg, count: kpis.product.count },
    { type: "Businesses", avg: kpis.business.avg, count: kpis.business.count },
    { type: "Delivery", avg: kpis.delivery.avg, count: kpis.delivery.count },
    { type: "Platform", avg: kpis.platform.avg, count: kpis.platform.count },
  ];

  const volumeLabel = (count: number, insufficient: boolean) =>
    insufficient ? `${count} reviews · low volume` : `${count} reviews`;

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Each rating category is calculated separately from eligible <strong>published</strong> reviews only. The balanced platform indicator is the equal-weight mean of active category averages ({kpis.totalReviews} reviews from {kpis.uniqueCustomers} unique customers).
      </InlineNotice>

      <div className="gd-sa-grid-4">
        <MetricCard label="Total reviews" value={kpis.totalReviews} icon={MessageSquareText} tone="plum" detail={`${kpis.uniqueCustomers} unique customers`} />
        <MetricCard label="Balanced platform score" value={kpis.balancedPlatformScore} icon={Star} tone="orange" format={(v) => `★ ${v.toFixed(1)}`} detail="Mean of active category averages" />
        <button type="button" className="gd-sa-kpi-link" onClick={() => onSelectTab("product")}>
          <MetricCard label="Product rating" value={kpis.product.avg} icon={Package} tone="green" format={(v) => `★ ${v.toFixed(1)}`} detail={volumeLabel(kpis.product.count, kpis.product.insufficientVolume)} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onSelectTab("business")}>
          <MetricCard label="Business & branch" value={kpis.business.avg} icon={Store} tone="blue" format={(v) => `★ ${v.toFixed(1)}`} detail={volumeLabel(kpis.business.count, kpis.business.insufficientVolume)} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onSelectTab("delivery")}>
          <MetricCard label="Delivery & rider" value={kpis.delivery.avg} icon={Bike} tone="orange" format={(v) => `★ ${v.toFixed(1)}`} detail={volumeLabel(kpis.delivery.count, kpis.delivery.insufficientVolume)} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onSelectTab("platform")}>
          <MetricCard label="Gebeta platform" value={kpis.platform.avg} icon={Smartphone} tone="plum" format={(v) => `★ ${v.toFixed(1)}`} detail={volumeLabel(kpis.platform.count, kpis.platform.insufficientVolume)} />
        </button>
        <button type="button" className="gd-sa-kpi-link" onClick={() => onSelectTab("moderation")}>
          <MetricCard label="Reported / pending" value={kpis.reported + kpis.pendingModeration} icon={Flag} tone="red" detail={`${kpis.reported} reported · ${kpis.pendingModeration} pending`} />
        </button>
        <MetricCard label="Verified purchases" value={kpis.verifiedCount} icon={ShieldCheck} tone="green" detail="Matched to delivered orders" />
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel title="Average rating by review type" description="Never conflated into one raw average.">
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="type" tick={{ fontSize: 11, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                <Bar dataKey="avg" name="Avg rating" fill="var(--gd-plum)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionPanel>

        <SectionPanel title="Published rating distribution (1–5 stars)">
          <div className="gd-sa-status-bars">
            {kpis.distribution.map((row) => (
              <div className="gd-sa-status-bar-row" key={row.stars}>
                <span>{row.stars} ★</span>
                <div className="gd-sa-status-track">
                  <i style={{ width: `${Math.round((row.count / maxDist) * 100)}%` }} />
                </div>
                <b>{row.count}</b>
              </div>
            ))}
          </div>
        </SectionPanel>
      </div>

      <div className="gd-sa-grid-3">
        <SectionPanel title="Top & lowest businesses">
          {breakdowns.byBusiness.slice(0, 5).map((row) => (
            <div className="gd-sa-rank-row" key={row.id}>
              <div><strong>{row.name}</strong><small>{volumeLabel(row.count, row.insufficientVolume)}</small></div>
              <b>★ {row.avg.toFixed(1)}</b>
            </div>
          ))}
          {!breakdowns.byBusiness.length && <EmptyState compact title="No business ratings" text="Published business reviews appear here." />}
        </SectionPanel>

        <SectionPanel title="Top & lowest products">
          {breakdowns.byProduct.slice(0, 5).map((row) => (
            <div className="gd-sa-rank-row" key={row.id}>
              <div><strong>{row.name}</strong><small>{volumeLabel(row.count, row.insufficientVolume)}</small></div>
              <b>★ {row.avg.toFixed(1)}</b>
            </div>
          ))}
          {!breakdowns.byProduct.length && <EmptyState compact title="No product ratings" text="Published product reviews appear here." />}
        </SectionPanel>

        <SectionPanel title="Delivery & rider snapshot">
          {breakdowns.byRider.slice(0, 5).map((row) => (
            <div className="gd-sa-rank-row" key={row.id}>
              <div><strong>{row.name}</strong><small>{volumeLabel(row.count, row.insufficientVolume)}</small></div>
              <b>★ {row.avg.toFixed(1)}</b>
            </div>
          ))}
          <p className="gd-sa-kpi-note gd-sa-spacer-xs">
            <CheckCircle2 size={12} aria-hidden="true" /> Low ratings never automatically suspend or penalize a rider.
          </p>
        </SectionPanel>
      </div>
    </div>
  );
}
