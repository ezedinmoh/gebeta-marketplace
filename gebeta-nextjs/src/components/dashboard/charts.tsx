import {
  Area,
  AreaChart,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useState } from "react";
import type { DashboardData } from "@/services/dashboard/repository";
import { formatPrice } from "@/lib/catalog";
import { Panel } from "./shared";
export function RevenueChart({
  data,
  title = "Revenue overview",
}: {
  data: DashboardData;
  title?: string;
}) {
  const [range, setRange] = useState(30);
  const [now] = useState(() => new Date());
  const count = range === 7 ? 7 : range === 30 ? 15 : 12;
  const rows = Array.from({ length: count }, (_, i) => {
    const end = new Date(now.getTime() - (((count - i - 1) * range) / count) * 86400000);
    const start = new Date(end.getTime() - (range / count) * 86400000);
    return {
      date: end.toLocaleDateString("en", { month: "short", day: "numeric" }),
      revenue: data.orders
        .filter(
          (o) =>
            new Date(o.created_at) > start &&
            new Date(o.created_at) <= end &&
            o.status !== "cancelled",
        )
        .reduce((s, o) => s + o.subtotal, 0),
    };
  });
  return (
    <Panel
      title={title}
      className="gd-chart-panel"
      action={
        <div className="gd-range" aria-label="Chart range">
          {[7, 30, 90, 365].map((n) => (
            <button aria-pressed={range === n} key={n} onClick={() => setRange(n)}>
              {n === 365 ? "1Y" : `${n}D`}
            </button>
          ))}
        </div>
      }
    >
      <div className="gd-chart-summary">
        <strong>{formatPrice(rows.reduce((s, r) => s + r.revenue, 0))}</strong>
        <span>Selected period · demo + local orders</span>
      </div>
      <div className="gd-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="gdRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--gd-plum)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--gd-plum)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: "var(--gd-muted)" }}
              axisLine={false}
              tickLine={false}
              minTickGap={32}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--gd-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: number) => formatPrice(value)}
              contentStyle={{
                background: "var(--gd-card)",
                border: "1px solid var(--gd-line)",
                borderRadius: 12,
                color: "var(--gd-ink)",
              }}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--gd-plum)"
              strokeWidth={3}
              fill="url(#gdRevenue)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
export function StatusChart({ data }: { data: DashboardData }) {
  const groups = [
    ["Delivered", "delivered", "var(--gd-green)"],
    ["Preparing", "accepted", "var(--gd-blue)"],
    ["New orders", "placed", "var(--gd-orange)"],
    ["On the way", "picked_up", "var(--gd-plum)"],
    ["Ready", "ready", "var(--gd-purple)"],
    ["Cancelled", "cancelled", "var(--gd-red)"],
  ].map(([name, status, color]) => ({
    name: name ?? "",
    value: data.orders.filter((o) => o.status === status).length,
    color: color ?? "",
  }));
  return (
    <Panel title="Order status">
      <div className="gd-donut">
        <ResponsiveContainer width="100%" height={190}>
          <PieChart>
            <Pie
              data={groups}
              dataKey="value"
              innerRadius={62}
              outerRadius={82}
              paddingAngle={3}
              stroke="none"
              isAnimationActive={false}
            >
              {groups.map((g) => (
                <Cell key={g.name} fill={g.color} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div>
          <strong>{data.orders.length}</strong>
          <span>Total orders</span>
        </div>
      </div>
      <div className="gd-legend">
        {groups.map((g) => (
          <div key={g.name}>
            <i style={{ background: g.color }} />
            <span>{g.name}</span>
            <strong>{g.value}</strong>
          </div>
        ))}
      </div>
    </Panel>
  );
}
