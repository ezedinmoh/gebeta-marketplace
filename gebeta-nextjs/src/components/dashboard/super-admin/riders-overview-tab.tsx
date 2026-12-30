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
  Bike,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Pause,
  ShieldAlert,
  Users,
} from "lucide-react";
import {
  computeRiderKpis,
  detectRiderAttentionFlags,
  getEffectiveRiderZones,
} from "@/services/dashboard/rider-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { EmptyState, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

export function RidersOverviewTab({
  data,
  onSelectRider,
}: {
  data: DashboardData;
  onSelectRider: (riderId: string) => void;
}) {
  const kpis = computeRiderKpis(data.riders, data.orders);
  const flags = detectRiderAttentionFlags(data.riders, data.orders, data.superAdmin?.reviews ?? []);

  const zoneCounts = data.zones.map((z) => ({
    zone: z.name,
    riders: data.riders.filter((r) => getEffectiveRiderZones(r).some((rz) => rz.toLowerCase() === z.name.toLowerCase())).length,
  }));

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Riders are registered directly by Gebeta admins (no public applications, no shift scheduling, no rider payments in this module). Attention signals inform reviews—never auto-penalize.
      </InlineNotice>

      <div className="gd-sa-grid-4">
        <MetricCard label="Total riders" value={kpis.total} icon={Users} tone="plum" detail="Admin-registered workforce" />
        <MetricCard label="Active riders" value={kpis.active} icon={CheckCircle2} tone="green" detail="Active accounts" />
        <MetricCard label="Available now" value={kpis.available} icon={Bike} tone="blue" detail="Eligible for dispatch" />
        <MetricCard label="On delivery" value={kpis.onDelivery} icon={Clock3} tone="orange" detail="Active assignments" />
        <MetricCard label="Offline / unavail." value={kpis.offline} icon={Pause} tone="blue" detail="Admin-controlled status" />
        <MetricCard label="Pending verification" value={kpis.pendingVerification} icon={FileCheck2} tone="orange" detail="Mandatory docs pending" />
        <MetricCard label="Suspended" value={kpis.suspended} icon={ShieldAlert} tone="red" detail="Restricted accounts" />
        <MetricCard label="Not dispatch-eligible" value={kpis.unverified} icon={AlertTriangle} tone="red" detail="Incomplete checks" />
      </div>

      <SectionPanel
        title="Eligible riders by delivery zone"
        action={<Link className="gd-text-btn" to="/dashboard/delivery/map">Open Delivery Map</Link>}
      >
        <div className="gd-sa-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={zoneCounts} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" />
              <XAxis dataKey="zone" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} />
              <Bar dataKey="riders" name="Eligible riders" fill="var(--gd-green)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionPanel>

      <SectionPanel title={`Attention center (${flags.length})`}>
        {flags.length ? (
          <div className="gd-sa-alert-list">
            {flags.map((f) => (
              <div className={`gd-sa-alert-row sev-${f.severity}`} key={f.id}>
                <AlertTriangle size={16} aria-hidden="true" />
                <div><strong>{f.riderName}</strong><small>{f.reason}</small></div>
                <Status value={f.severity === "high" ? "urgent" : "pending"} />
                <button type="button" className="gd-secondary" onClick={() => onSelectRider(f.riderId)}>Review</button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState compact title="All clear" text="No rider warnings or pending document issues." />
        )}
      </SectionPanel>
    </div>
  );
}
