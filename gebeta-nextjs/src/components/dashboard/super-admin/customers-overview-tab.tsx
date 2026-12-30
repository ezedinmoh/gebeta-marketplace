"use client";
import { Link } from "@/lib/navigation";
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
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Pause,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import {
  computeCustomerAnalytics,
  computeCustomerKpis,
  detectCustomerAttentionFlags,
  type SafeCustomer,
} from "@/services/dashboard/customer-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { EmptyState, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

export function CustomersOverviewTab({
  customers,
  data,
  nowMs,
  onOpenAll,
}: {
  customers: SafeCustomer[];
  data: DashboardData;
  nowMs: number;
  onOpenAll: () => void;
}) {
  const kpis = computeCustomerKpis(customers, data.orders, nowMs);
  const analytics = computeCustomerAnalytics(customers, data.orders, nowMs);
  const flags = detectCustomerAttentionFlags(customers, data.orders, data.refunds, data.supportTickets, nowMs);

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Lifetime value (LTV) and spend totals use completed (delivered) orders only—pending orders and refunds are kept separate. Attention flags are investigation indicators, not proof of wrongdoing.
      </InlineNotice>

      <div className="gd-sa-grid-4">
        <MetricCard label="Total registered" value={kpis.total} icon={Users} tone="plum" detail="Customer accounts" />
        <MetricCard label="Active customers" value={kpis.active} icon={CheckCircle2} tone="green" detail="Account status active" />
        <MetricCard label="New (last 30d)" value={kpis.newCount} icon={UserPlus} tone="blue" detail="Recent signups" />
        <MetricCard label="Inactive (30d+)" value={kpis.inactive} icon={Pause} tone="orange" detail="No recent activity" />
        <MetricCard label="Suspended / blocked" value={kpis.suspended} icon={AlertTriangle} tone="red" detail="Restricted accounts" />
        <MetricCard label="Verified (email/phone)" value={kpis.verified} icon={ShieldCheck} tone="green" detail="At least one channel verified" />
        <MetricCard label="Placed orders" value={kpis.ordered} icon={ShoppingBag} tone="blue" detail="At least 1 order" />
        <MetricCard label="Returning (2+)" value={kpis.returning} icon={Wallet} tone="plum" detail="2+ completed orders" />
      </div>

      <div className="gd-sa-grid-2">
        <SectionPanel title="Customers by city / region">
          <div className="gd-sa-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byCity.slice(0, 6)} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
                <XAxis dataKey="city" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
                <Bar dataKey="count" name="Customers" fill="var(--gd-plum)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionPanel>

        <SectionPanel
          title="Top customers (completed order value)"
          action={<button type="button" className="gd-text-btn" onClick={onOpenAll}>All customers <ArrowRight size={13} /></button>}
        >
          {analytics.topByLtv.map((row, idx) => (
            <Link className="gd-sa-rank-row" to="/dashboard/customers/$id" params={{ id: row.customer.id }} key={row.customer.id}>
              <span className="gd-sa-rank-number">{idx + 1}</span>
              <div>
                <strong>{row.customer.name}</strong>
                <small>{row.metrics.completedOrders} completed orders · AOV {formatPrice(row.metrics.avgOrderValue)}</small>
              </div>
              <b>{formatPrice(row.metrics.lifetimeValue)}</b>
            </Link>
          ))}
        </SectionPanel>
      </div>

      <SectionPanel title={`Attention center (${flags.length} indicator(s))`} description="Investigation signals across login failures, cancellations, refunds, tickets, and verification.">
        {flags.length ? (
          <div className="gd-sa-alert-list">
            {flags.slice(0, 12).map((f) => (
              <div className={`gd-sa-alert-row sev-${f.severity}`} key={f.id}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{f.customerName}</strong>
                  <small>{f.reason}</small>
                </div>
                <Status value={f.severity === "high" ? "urgent" : f.severity === "medium" ? "pending" : "normal"} />
                <Link className="gd-secondary" to="/dashboard/customers/$id" params={{ id: f.customerId }}>Investigate</Link>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="All clear" text="No customer investigation indicators active." />
        )}
      </SectionPanel>
    </div>
  );
}
