"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  Clock3,
  Code2,
  FileText,
  Globe2,
  Image as ImageIcon,
  Languages,
  LockKeyhole,
  Mail,
  MapPin,
  Megaphone,
  Palette,
  ReceiptText,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import type { ActivityLog, Notification, Zone } from "@/services/dashboard/types";
import { useDashboardMutation } from "../hooks";
import { DemoBadge } from "../shared";
import { DataTable } from "./data-table";
import {
  DetailDrawer,
  EmptyState,
  MetricCard,
  PageHeader,
  RelativeTime,
  SectionPanel,
  Status,
  useSuperAdminRange,
} from "./ui";
import { DetailList, SearchToolbar, dateLabel, orderTotal, type SuperAdminPageProps } from "./page-utils";

const contains = (q: string, ...values: Array<string | number | undefined>) => values.join(" ").toLowerCase().includes(q.trim().toLowerCase());
const csvCell = (value: string | number | boolean) => `"${String(value).replaceAll('"', '""')}"`;
function downloadCsv(name: string, lines: Array<Array<string | number | boolean>>) {
  const url = URL.createObjectURL(new Blob([lines.map((line) => line.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
  toast.success("CSV exported from demo records");
}

const reportLibrary = [
  { id: "sales", title: "Sales", description: "GMV, orders, completion and average order value.", icon: Wallet },
  { id: "businesses", title: "Businesses", description: "Partner sales, order volume and zone performance.", icon: Store },
  { id: "products", title: "Products", description: "Menu sales, product mix and catalog performance.", icon: ReceiptText },
  { id: "customers", title: "Customers & retention", description: "New customers, repeat orders and customer value.", icon: Users },
  { id: "delivery", title: "Delivery", description: "Delivery volume, rider workload and SLA signals.", icon: Bike },
  { id: "finance", title: "Finance", description: "Commission, refunds, payments and settlements.", icon: BanknoteIcon },
];
function BanknoteIcon(props: { size?: number }) { return <Wallet {...props} />; }

export function ReportsPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const { days, range } = useSuperAdminRange();
  const [now] = useState(() => new Date());
  const [report, setReport] = useState("sales");
  const [compare, setCompare] = useState(true);
  const currentStart = now.getTime() - days * 86400000;
  const previousStart = now.getTime() - days * 2 * 86400000;
  const orders = data.orders.filter((order) => new Date(order.created_at).getTime() >= currentStart);
  const previous = data.orders.filter((order) => { const time = new Date(order.created_at).getTime(); return time >= previousStart && time < currentStart; });
  const delivered = orders.filter((order) => order.status === "delivered");
  const previousDelivered = previous.filter((order) => order.status === "delivered");
  const gmv = delivered.reduce((sum, order) => sum + orderTotal(order), 0);
  const previousGmv = previousDelivered.reduce((sum, order) => sum + orderTotal(order), 0);
  const aov = delivered.length ? gmv / delivered.length : 0;
  const previousAov = previousDelivered.length ? previousGmv / previousDelivered.length : 0;
  const completion = orders.length ? delivered.length / orders.length * 100 : 0;
  const previousCompletion = previous.length ? previousDelivered.length / previous.length * 100 : 0;
  const commission = delivered.reduce((sum, order) => sum + order.subtotal * ((data.platformSettings?.commission ?? 10) / 100), 0);
  const chartRows = useMemo(() => Array.from({ length: 8 }, (_, index) => {
    const end = new Date(now.getTime() - (7 - index) * (days / 8) * 86400000);
    const start = new Date(end.getTime() - (days / 8) * 86400000);
    const value = delivered.filter((order) => { const time = new Date(order.created_at).getTime(); return time > start.getTime() && time <= end.getTime(); }).reduce((sum, order) => sum + orderTotal(order), 0);
    const previousValue = previousDelivered.filter((order) => { const time = new Date(order.created_at).getTime() + days * 86400000; return time > start.getTime() && time <= end.getTime(); }).reduce((sum, order) => sum + orderTotal(order), 0);
    return { label: end.toLocaleDateString("en", { month: "short", day: "numeric" }), current: value, previous: previousValue };
  }), [days, delivered, now, previousDelivered]);
  const businessRows = data.vendors.map((vendor) => {
    const vendorOrders = orders.filter((order) => order.shop_id === vendor.id);
    const revenue = vendorOrders.filter((order) => order.status === "delivered").reduce((sum, order) => sum + orderTotal(order), 0);
    return { id: vendor.id, business: vendor.name, zone: vendor.location, orders: vendorOrders.length, revenue, completion: vendorOrders.length ? Math.round(vendorOrders.filter((order) => order.status === "delivered").length / vendorOrders.length * 100) : 0 };
  }).toSorted((a, b) => b.revenue - a.revenue);
  const delta = (value: number, previousValue: number) => previousValue ? Math.round((value - previousValue) / previousValue * 1000) / 10 : 0;
  const selectedReport = reportLibrary.find((item) => item.id === report) ?? reportLibrary[0]!;
  const visibleLibrary = reportLibrary.filter((item) => contains(q, item.title, item.description) && (status === "all" || status === item.id));
  function exportReport() {
    downloadCsv(`gebeta-${report}-report.csv`, [["Business", "Zone", "Orders", "Completed GMV ETB", "Completion %"], ...businessRows.map((row) => [row.business, row.zone, row.orders, row.revenue, row.completion])]);
  }
  return <div className="gd-sa-page-stack">
    <PageHeader title="Reports" description={`A report library for the ${range === "12m" ? "last 12 months" : `last ${days} days`}, with an optional previous-period comparison.`} actions={<button className="gd-primary" onClick={exportReport}><ArrowDownToLine size={16} />Export CSV</button>} />
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All reports"], ...reportLibrary.map((item) => [item.id, item.title] as [string, string])]} placeholder="Find a report…"><button className={compare ? "gd-primary" : "gd-secondary"} onClick={() => setCompare(!compare)}>{compare ? "Comparing previous period" : "Compare previous period"}</button></SearchToolbar>
    <div className="gd-sa-report-library">{visibleLibrary.map((item) => <button className={`gd-sa-report-card ${report === item.id ? "active" : ""}`} key={item.id} onClick={() => setReport(item.id)}><span><item.icon size={19} /></span><strong>{item.title}</strong><p>{item.description}</p><ArrowRight size={15} /></button>)}</div>
    <SectionPanel title={selectedReport.title} description={selectedReport.description} action={<DemoBadge />}>
      <div className="gd-sa-grid-4">
        <MetricCard label="Orders" value={orders.length} icon={ShoppingBag} tone="plum" delta={delta(orders.length, previous.length)} detail={compare ? "vs previous period" : "Selected period"} />
        <MetricCard label="Completed GMV" value={gmv} icon={Wallet} tone="green" delta={delta(gmv, previousGmv)} format={(value) => formatPrice(Math.round(value))} detail={compare ? "vs previous period" : "Incl. delivery"} />
        <MetricCard label="Average order value" value={aov} icon={ReceiptText} tone="blue" delta={delta(aov, previousAov)} format={(value) => formatPrice(Math.round(value))} detail={compare ? "vs previous period" : "Completed orders"} />
        <MetricCard label="Completion rate" value={completion} icon={CheckCircle2} tone="orange" delta={delta(completion, previousCompletion)} format={(value) => `${value.toFixed(1)}%`} detail={compare ? "vs previous period" : "Selected period"} />
      </div>
    </SectionPanel>
    <div className="gd-sa-grid-2-wide"><SectionPanel title="Current vs previous period" description={compare ? "Completed GMV in ETB · previous period dashed" : "Completed GMV in ETB"}><div className="gd-sa-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartRows} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--gd-line)" strokeDasharray="4 4" /><XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 10, fill: "var(--gd-muted)" }} axisLine={false} tickLine={false} /><Tooltip formatter={(value: number, name: string) => [formatPrice(value), name === "current" ? "Current" : "Previous"]} contentStyle={{ background: "var(--gd-card)", border: "1px solid var(--gd-line)", borderRadius: 10 }} /><Area type="monotone" dataKey="current" stroke="var(--gd-plum)" strokeWidth={2.5} fill="var(--gd-tint-plum)" isAnimationActive />{compare && <Area type="monotone" dataKey="previous" stroke="var(--gd-orange)" strokeWidth={2} strokeDasharray="5 5" fill="transparent" isAnimationActive />}</AreaChart></ResponsiveContainer></div></SectionPanel><SectionPanel title="Finance snapshot"><DetailList items={[["Completed GMV", formatPrice(gmv)], ["Platform commission", formatPrice(commission)], ["Average order value", formatPrice(aov)], ["Previous GMV", compare ? formatPrice(previousGmv) : "Comparison off"], ["Completed orders", delivered.length]]} /></SectionPanel></div>
    <SectionPanel title="Business performance" description="Sorted by completed GMV for the selected period"><DataTable rows={businessRows} viewKey={`report-${report}`} getId={(row) => row.id} columns={[{ id: "business", label: "Business", sortValue: (row) => row.business, exportValue: (row) => row.business, render: (row) => <><strong>{row.business}</strong><small>{row.zone}</small></> }, { id: "orders", label: "Orders", sortValue: (row) => row.orders, exportValue: (row) => row.orders, render: (row) => row.orders }, { id: "revenue", label: "Completed GMV", sortValue: (row) => row.revenue, exportValue: (row) => row.revenue, render: (row) => <strong>{formatPrice(row.revenue)}</strong> }, { id: "completion", label: "Completion", sortValue: (row) => row.completion, exportValue: (row) => row.completion, render: (row) => `${row.completion}%` }]} /></SectionPanel>
  </div>;
}

function activityResource(log: ActivityLog) {
  if (log.resource) return log.resource;
  const text = log.title.toLowerCase();
  if (text.includes("refund") || text.includes("payout")) return "finance";
  if (text.includes("seller") || text.includes("business")) return "businesses";
  if (text.includes("banner") || text.includes("campaign")) return "growth";
  if (text.includes("delivery") || text.includes("rider")) return "delivery";
  return "workspace";
}

export function ActivityPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const { days } = useSuperAdminRange();
  const [nowMs] = useState(() => Date.now());
  const [person, setPerson] = useState("all");
  const [selected, setSelected] = useState<ActivityLog | null>(null);
  const cutoff = nowMs - days * 86400000;
  const people = data.accounts.filter((account) => data.activityLogs.some((log) => log.accountId === account.id));
  const logs = data.activityLogs.filter((log) => new Date(log.date).getTime() >= cutoff && (person === "all" || log.accountId === person) && (status === "all" || activityResource(log) === status) && contains(q, log.title, activityResource(log), data.accounts.find((account) => account.id === log.accountId)?.name));
  return <div className="gd-sa-page-stack">
    <PageHeader title="Activity Log" description="See who changed what, with before-and-after context and exportable demo history." />
    <div className="gd-sa-grid-4"><MetricCard label="Events in period" value={logs.length} icon={Activity} tone="plum" detail="Filtered demo activity" /><MetricCard label="People active" value={new Set(logs.map((log) => log.accountId)).size} icon={Users} tone="blue" detail="Unique actors" /><MetricCard label="Finance changes" value={logs.filter((log) => activityResource(log) === "finance").length} icon={Wallet} tone="orange" detail="Refunds, payouts and fees" /><MetricCard label="Latest event" value={logs.length ? Math.max(0, Math.floor((nowMs - new Date(logs[0]!.date).getTime()) / 3600000)) : 0} icon={Clock3} tone="green" format={(value) => `${Math.round(value)}h ago`} detail="Most recent activity" /></div>
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All resources"], ["workspace", "Workspace"], ["orders", "Orders"], ["businesses", "Businesses"], ["delivery", "Delivery"], ["finance", "Finance"], ["growth", "Growth"]]} placeholder="Search activity, person or resource…"><select aria-label="Filter activity by person" value={person} onChange={(event) => setPerson(event.target.value)}><option value="all">All people</option>{people.map((account) => <option value={account.id} key={account.id}>{account.name}</option>)}</select></SearchToolbar>
    <DataTable rows={logs} viewKey="activity" getId={(log) => log.id} onRowClick={setSelected} columns={[
      { id: "actor", label: "Person", sortValue: (log) => data.accounts.find((account) => account.id === log.accountId)?.name ?? log.accountId, exportValue: (log) => log.accountId, render: (log) => <><strong>{data.accounts.find((account) => account.id === log.accountId)?.name ?? log.accountId}</strong><small>{log.accountId}</small></> },
      { id: "action", label: "Change", sortValue: (log) => log.title, exportValue: (log) => log.title, render: (log) => <><strong>{log.title}</strong><small>{log.demo ? "Demo data" : "Local change"}</small></> },
      { id: "resource", label: "Resource", sortValue: activityResource, render: (log) => <Status value={activityResource(log)} /> },
      { id: "date", label: "When", sortValue: (log) => log.date, exportValue: (log) => log.date, render: (log) => <RelativeTime date={log.date} /> },
    ]} />
    {selected && <DetailDrawer title="Activity details" eyebrow="BEFORE & AFTER" onClose={() => setSelected(null)}><div className="gd-sa-page-stack"><DetailList items={[["Person", data.accounts.find((account) => account.id === selected.accountId)?.name ?? selected.accountId], ["Resource", activityResource(selected)], ["Date", dateLabel(selected.date)], ["Record", selected.demo ? "Demo data" : "Local change"]]} /><SectionPanel title={selected.title}><div className="gd-sa-diff"><div><span>Before</span><p>{selected.before ?? "No before value recorded for this demo event."}</p></div><div><span>After</span><p>{selected.after ?? "The recorded change is shown in the activity title."}</p></div></div></SectionPanel></div></DetailDrawer>}
  </div>;
}

export function NotificationsPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<"all" | "unread" | "mentions">("all");
  const [selected, setSelected] = useState<Notification | null>(null);
  const notifications = data.notifications.filter((notification) => (tab === "all" || (tab === "unread" ? !notification.read : notification.kind === "mention" || notification.title.toLowerCase().includes("mention"))) && (status === "all" || (notification.kind ?? "update") === status) && contains(q, notification.title, notification.body));
  return <div className="gd-sa-page-stack">
    <PageHeader title="Notifications" description="Review platform alerts and mentions, mark items read and keep the inbox focused." actions={<button className="gd-primary" onClick={() => mutation.mutate({ resource: "notifications", action: "update" })}><Check size={16} />Mark all read</button>} />
    <div className="gd-sa-grid-4"><MetricCard label="Total" value={data.notifications.length} icon={Bell} tone="plum" detail="Demo inbox" /><MetricCard label="Unread" value={data.notifications.filter((notification) => !notification.read).length} icon={Bell} tone="orange" detail="Needs attention" /><MetricCard label="Mentions" value={data.notifications.filter((notification) => notification.kind === "mention").length} icon={Mail} tone="blue" detail="Team mentions" /><MetricCard label="Alerts" value={data.notifications.filter((notification) => notification.kind === "alert").length} icon={Clock3} tone="green" detail="Operational alerts" /></div>
    <div className="gd-sa-tabs"><button className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>All</button><button className={tab === "unread" ? "active" : ""} onClick={() => setTab("unread")}>Unread</button><button className={tab === "mentions" ? "active" : ""} onClick={() => setTab("mentions")}>Mentions</button></div>
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All types"], ["alert", "Alerts"], ["mention", "Mentions"], ["update", "Updates"]]} placeholder="Search notifications…" />
    {notifications.length ? <SectionPanel title={`${tab === "all" ? "All" : tab === "unread" ? "Unread" : "Mentions"} notifications`}><div className="gd-sa-notification-list">{notifications.map((notification) => <button className={`gd-sa-notification-row ${notification.read ? "" : "gd-unread"}`} key={notification.id} onClick={() => setSelected(notification)}><span className="gd-sa-notification-icon"><Bell size={17} /></span><div><strong>{notification.title}</strong><p>{notification.body}</p><small><RelativeTime date={notification.date} /> · {notification.kind ?? "update"} · Demo data</small></div>{!notification.read && <i />}</button>)}</div></SectionPanel> : <EmptyState title="Inbox clear" text="No notifications match this filter. New demo alerts will appear here." />}
    {selected && <DetailDrawer title={selected.title} eyebrow="NOTIFICATION" onClose={() => setSelected(null)} footer={!selected.read ? <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "notifications", action: "update", id: selected.id }); setSelected(null); }}>Mark as read</button> : undefined}><div className="gd-sa-page-stack"><Status value={selected.kind ?? "update"} /><p>{selected.body}</p><DetailList items={[["Received", dateLabel(selected.date)], ["Type", selected.kind ?? "update"], ["Status", selected.read ? "Read" : "Unread"], ["Source", "Demo data · no external message"]]} /></div></DetailDrawer>}
  </div>;
}

import { SuperAdminSettingsPage } from "./settings-page";
export { SuperAdminSettingsPage as SettingsPage };
