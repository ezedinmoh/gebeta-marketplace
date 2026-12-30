"use client";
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
import { ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import type { PlatformOverviewSummary } from "@/services/dashboard/overview-metrics";
import { EmptyState, InlineNotice, SectionPanel } from "./ui";

export function OverviewFinanceSection({
  finance,
  commissionRate,
}: {
  finance: PlatformOverviewSummary["finance"];
  commissionRate: number;
}) {
  return (
    <SectionPanel
      title="Financial performance"
      description={`Gross order value is separate from platform commission (${Math.round(commissionRate * 100)}%). Refunds and payouts are not counted as new revenue.`}
      action={
        <Link className="gd-text-btn" to="/dashboard/finance">
          View Finance &amp; Payments <ArrowRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Gross order value</span><strong>{formatPrice(finance.gov)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Platform commission</span><strong>{formatPrice(finance.commission)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Successful payments</span><strong>{formatPrice(finance.successfulPayments)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Pending payments</span><strong>{formatPrice(finance.pendingPayments)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Failed payments</span><strong>{formatPrice(finance.failedPayments)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Refunds</span><strong>{formatPrice(finance.refundTotal)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Business payouts (paid)</span><strong>{formatPrice(finance.paidPayouts)}</strong></div>
        <div className="gd-sa-mini-stat"><span>Outstanding payouts</span><strong>{formatPrice(finance.outstandingPayouts)}</strong></div>
      </div>

      <div className="gd-sa-grid-2-wide gd-sa-spacer-sm">
        <div>
          <h3 className="gd-sa-subheading">GOV &amp; commission trend</h3>
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={finance.trendSeries} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatPrice(value),
                    name === "gov" ? "GOV" : "Commission",
                  ]}
                  contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }}
                />
                <Area type="monotone" dataKey="gov" stroke="var(--gd-plum)" strokeWidth={2.5} fill="var(--gd-tint-plum)" isAnimationActive={false} />
                <Area type="monotone" dataKey="commission" stroke="var(--gd-green)" strokeWidth={2} fill="transparent" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h3 className="gd-sa-subheading">Revenue by category</h3>
          {finance.revenueByCategory.length ? (
            <div className="gd-sa-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={finance.revenueByCategory} layout="vertical" margin={{ top: 8, right: 12, left: 6, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="category" width={92} tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: number) => [formatPrice(value), "GOV"]}
                    contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }}
                  />
                  <Bar dataKey="revenue" fill="var(--gd-orange)" radius={[0, 5, 5, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact title="No category sales" text="Delivered orders in this period will populate category revenue." />
          )}
        </div>
      </div>
      <div className="gd-sa-spacer-sm">
        <InlineNotice tone="info">
          Demo accounting values come from local orders, payments, refunds, and settlements. No live settlement has occurred.
        </InlineNotice>
      </div>
    </SectionPanel>
  );
}

export function OverviewMarketplaceSection({
  marketplace,
}: {
  marketplace: PlatformOverviewSummary["marketplace"];
}) {
  return (
    <SectionPanel
      title="Marketplace performance"
      description="Current business, customer, and catalog health across Gebeta."
    >
      <div className="gd-sa-grid-3">
        <div className="gd-sa-mini-grid cols-2">
          <div className="gd-sa-mini-stat"><span>Registered businesses</span><strong>{marketplace.totalBusinesses}</strong></div>
          <div className="gd-sa-mini-stat"><span>Active / Open</span><strong>{marketplace.activeBusinesses} / {marketplace.openBusinesses}</strong></div>
          <div className="gd-sa-mini-stat"><span>Offline</span><strong>{marketplace.offlineBusinesses}</strong></div>
          <div className="gd-sa-mini-stat"><span>Pending apps</span><strong>{marketplace.pendingApps}</strong></div>
        </div>
        <div className="gd-sa-mini-grid cols-2">
          <div className="gd-sa-mini-stat"><span>Total customers</span><strong>{marketplace.totalCustomers}</strong></div>
          <div className="gd-sa-mini-stat"><span>New in period</span><strong>{marketplace.newCustomers}</strong></div>
          <div className="gd-sa-mini-stat"><span>Verified</span><strong>{marketplace.verifiedCustomers}</strong></div>
          <div className="gd-sa-mini-stat"><span>Suspended</span><strong>{marketplace.suspendedCustomers}</strong></div>
        </div>
        <div className="gd-sa-mini-grid cols-2">
          <div className="gd-sa-mini-stat"><span>Total products</span><strong>{marketplace.totalProducts}</strong></div>
          <div className="gd-sa-mini-stat"><span>Active listings</span><strong>{marketplace.activeProducts}</strong></div>
          <div className="gd-sa-mini-stat"><span>Hidden / inactive</span><strong>{marketplace.inactiveProducts}</strong></div>
          <div className="gd-sa-mini-stat"><span>Suspended shops</span><strong>{marketplace.suspendedBusinesses}</strong></div>
        </div>
      </div>

      <div className="gd-sa-grid-2 gd-sa-spacer-sm">
        <div>
          <h3 className="gd-sa-subheading">Top businesses (period GOV)</h3>
          {marketplace.topBusinesses.map((biz, idx) => (
            <Link
              className="gd-sa-rank-row"
              key={biz.id}
              to="/dashboard/businesses/$id"
              params={{ id: biz.id }}
            >
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <div>
                <strong>{biz.name}</strong>
                <small>{biz.orders} orders · ★ {biz.rating}</small>
              </div>
              <b>{formatPrice(biz.revenue)}</b>
            </Link>
          ))}
        </div>
        <div>
          <h3 className="gd-sa-subheading">Popular products</h3>
          {marketplace.popularProducts.map((item, idx) => (
            <Link
              className="gd-sa-rank-row"
              key={item.id}
              to="/dashboard/products/$id"
              params={{ id: item.id }}
            >
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <div>
                <strong>{item.name}</strong>
                <small>{item.vendorName}</small>
              </div>
              <b>{item.sold} sold</b>
            </Link>
          ))}
        </div>
      </div>
    </SectionPanel>
  );
}
