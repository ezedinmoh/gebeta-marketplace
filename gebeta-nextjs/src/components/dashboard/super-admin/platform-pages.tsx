"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Banknote,
  Bike,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Image as ImageIcon,
  KeyRound,
  Megaphone,
  MessageSquareText,
  Pencil,
  Plug,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  Star,
  Tags,
  Eye,
  EyeOff,
  Wallet,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import { can, roleLabels } from "@/services/dashboard/policy";
import type { Action, Resource, StaffRole } from "@/services/dashboard/types";
import type {
  Banner,
  Campaign,
  CategoryRecord,
  CustomRole,
  Dispute,
  Integration,
  PayoutRun,
  Review,
  RiderApplication,
} from "@/services/dashboard/types";
import type { Rider } from "@/services/types";
import { useDashboardMutation } from "../hooks";
import { DemoBadge } from "../shared";
import { DataTable } from "./data-table";
import {
  ConfirmDialog,
  DetailDrawer,
  EmptyState,
  MetricCard,
  PageHeader,
  RelativeTime,
  SectionPanel,
  Status,
} from "./ui";
import {
  DetailList,
  FormDrawer,
  SearchToolbar,
  dateLabel,
  initials,
  orderTotal,
  type SuperAdminPageProps,
} from "./page-utils";

const contains = (q: string, ...values: Array<string | number | undefined>) =>
  values.join(" ").toLowerCase().includes(q.trim().toLowerCase());

const resourceLabels: Array<{ resource: Resource; label: string }> = [
  { resource: "dashboard", label: "Overview" },
  { resource: "orders", label: "Orders" },
  { resource: "delivery", label: "Delivery" },
  { resource: "businesses", label: "Businesses" },
  { resource: "products", label: "Products" },
  { resource: "categories", label: "Categories" },
  { resource: "reviews", label: "Reviews" },
  { resource: "customers", label: "Customers" },
  { resource: "riders", label: "Riders" },
  { resource: "team", label: "Team" },
  { resource: "finance", label: "Finance" },
  { resource: "payouts", label: "Payouts" },
  { resource: "disputes", label: "Refunds & Disputes" },
  { resource: "promotions", label: "Promotions" },
  { resource: "campaigns", label: "Campaigns" },
  { resource: "banners", label: "Banners" },
  { resource: "support", label: "Support" },
  { resource: "reports", label: "Reports" },
  { resource: "activity", label: "Activity" },
  { resource: "settings", label: "Settings" },
  { resource: "roles", label: "Roles" },
  { resource: "integrations", label: "Integrations" },
  { resource: "health", label: "System Health" },
];
const permissionActions: Action[] = ["view", "create", "update", "delete", "assign", "refund", "review"];

import { SuperAdminRolesPage } from "./roles-page";
export { SuperAdminRolesPage as RolesPage };

export function CategoriesPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const [editing, setEditing] = useState<CategoryRecord | "new" | null>(null);
  const categories = (data.superAdmin?.categories ?? [])
    .filter((item) => (status === "all" || (item.active ? "active" : "hidden") === status) && contains(q, item.name, item.icon))
    .toSorted((a, b) => a.order - b.order);
  return <div className="gd-sa-page-stack">
    <PageHeader title="Categories & Cuisines" description="Organise how customers discover local food, with reorderable demo taxonomy." actions={<button className="gd-primary" onClick={() => setEditing("new")}><Plus size={16} />Add category</button>} />
    <div className="gd-sa-grid-4">
      <MetricCard label="Categories" value={data.superAdmin?.categories.length ?? 0} icon={Tags} tone="plum" detail="Across the marketplace" />
      <MetricCard label="Visible" value={data.superAdmin?.categories.filter((item) => item.active).length ?? 0} icon={Eye} tone="green" detail="Shown in demo navigation" />
      <MetricCard label="Hidden" value={data.superAdmin?.categories.filter((item) => !item.active).length ?? 0} icon={EyeOff} tone="orange" detail="Excluded from discovery" />
      <MetricCard label="Catalog products" value={data.products.length} icon={Tags} tone="blue" detail="Cross-business menu" />
    </div>
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All categories"], ["active", "Visible"], ["hidden", "Hidden"]]} placeholder="Search categories…" />
    {categories.length ? <div className="gd-sa-category-grid">{categories.map((category, index) => <article className="gd-sa-category-card" key={category.id}>
      <div className="gd-sa-card-heading"><span className="gd-sa-category-icon">{category.icon}</span><Status value={category.active ? "Visible" : "Hidden"} /></div>
      <h3>{category.name}</h3><p>{category.productCount} products · position {category.order + 1} · Demo data</p>
      <div className="gd-sa-card-actions">
        <button className="gd-icon-btn" aria-label={`Move ${category.name} up`} disabled={index === 0} onClick={() => mutation.mutate({ resource: "categories", action: "update", id: category.id, value: "up" })}><ArrowUp size={15} /></button>
        <button className="gd-icon-btn" aria-label={`Move ${category.name} down`} disabled={index === categories.length - 1} onClick={() => mutation.mutate({ resource: "categories", action: "update", id: category.id, value: "down" })}><ArrowDown size={15} /></button>
        <button className="gd-secondary" onClick={() => setEditing(category)}><Pencil size={13} />Edit</button>
        <button className="gd-secondary" onClick={() => mutation.mutate({ resource: "categories", action: "update", id: category.id })}>{category.active ? <EyeOff size={13} /> : <Eye size={13} />}{category.active ? "Hide" : "Show"}</button>
      </div>
    </article>)}</div> : <EmptyState title="No categories match" text="Try a different search or make a hidden category visible again." />}
    {editing && <CategoryEditor category={editing === "new" ? undefined : editing} pending={mutation.isPending} onClose={() => setEditing(null)} onSubmit={(name, icon) => {
      if (editing === "new") mutation.mutate({ resource: "categories", action: "create", name, payload: { icon } });
      else mutation.mutate({ resource: "categories", action: "update", id: editing.id, value: "edit", name, payload: { icon } });
      setEditing(null);
    }} />}
  </div>;
}

function CategoryEditor({ category, pending, onClose, onSubmit }: { category: CategoryRecord | undefined; pending: boolean; onClose: () => void; onSubmit: (name: string, icon: string) => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "🍽️");
  return <FormDrawer title={category ? `Edit ${category.name}` : "Add a category"} description="Changes the local demo taxonomy only." pending={pending} onClose={onClose} onSubmit={(event) => { event.preventDefault(); onSubmit(name, icon); }}>
    <label>Category name<input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} /></label>
    <label>Icon<select value={icon} onChange={(event) => setIcon(event.target.value)}>{["🍽️", "🍲", "🍔", "🍕", "🥭", "☕", "🥐", "🍰", "🥗", "🛒", "🥤"].map((item) => <option key={item}>{item}</option>)}</select></label>
  </FormDrawer>;
}

import { SuperAdminReviewsPage } from "./reviews-page";
import { SuperAdminRidersPage } from "./riders-page";
export { SuperAdminReviewsPage as ReviewsPage, SuperAdminRidersPage as RidersPage };

import { SuperAdminDisputesPage, SuperAdminPayoutsPage } from "./finance-page";
export { SuperAdminPayoutsPage as PayoutsPage, SuperAdminDisputesPage as DisputesPage };

import { GrowthBannersEntry, GrowthCampaignsEntry } from "./growth-page";
export { GrowthCampaignsEntry as CampaignsPage, GrowthBannersEntry as BannersPage };

export function IntegrationsPage({ data, q, setQ, status, setStatus }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const [selected, setSelected] = useState<Integration | null>(null);
  const integrations = (data.superAdmin?.integrations ?? []).filter((integration) => (status === "all" || integration.status === status) && contains(q, integration.name, integration.category, integration.description));
  return <div className="gd-sa-page-stack">
    <PageHeader title="Integrations" description="Review provider configuration cards. Everything here is demo-only and nothing connects externally." />
    <div className="gd-sa-grid-4"><MetricCard label="Provider cards" value={data.superAdmin?.integrations.length ?? 0} icon={Plug} tone="plum" detail="Payments, messaging and maps" /><MetricCard label="Demo configured" value={data.superAdmin?.integrations.filter((item) => item.status === "demo_configured").length ?? 0} icon={CheckCircle2} tone="green" detail="Local configuration only" /><MetricCard label="Not connected" value={data.superAdmin?.integrations.filter((item) => item.status === "not_connected").length ?? 0} icon={XCircle} tone="orange" detail="No live credentials" /><MetricCard label="Live connections" value={0} icon={Plug} tone="blue" detail="Intentionally disabled" /></div>
    <div className="gd-sa-notice"><ShieldCheck size={17} /><span>No provider credentials are required or stored here. Configuration buttons only change demo status.</span></div>
    <SearchToolbar q={q} setQ={setQ} status={status} setStatus={setStatus} choices={[["all", "All integrations"], ["not_connected", "Not connected"], ["demo_configured", "Demo configured"]]} placeholder="Search providers…" />
    <div className="gd-sa-integration-grid">{integrations.map((integration) => <article className="gd-sa-integration-card" key={integration.id}><div className="gd-sa-card-heading"><span className="gd-sa-category-icon"><Plug size={20} /></span><Status value={integration.status} /></div><h3>{integration.name}</h3><p>{integration.category}</p><p>{integration.description}</p><div className="gd-sa-card-actions"><button className="gd-secondary" onClick={() => setSelected(integration)}>Settings</button><button className="gd-primary" onClick={() => mutation.mutate({ resource: "integrations", action: "update", id: integration.id })}>Configure demo</button></div></article>)}</div>
    {selected && <DetailDrawer title={selected.name} eyebrow="DEMO INTEGRATION" onClose={() => setSelected(null)} footer={<><button className="gd-secondary" onClick={() => mutation.mutate({ resource: "integrations", action: "update", id: selected.id, value: "reset" })}>Reset demo</button><button className="gd-primary" onClick={() => mutation.mutate({ resource: "integrations", action: "update", id: selected.id })}>Save demo configuration</button></>}><div className="gd-sa-page-stack"><Status value={selected.status} /><DetailList items={[["Category", selected.category], ["Provider status", "Demo only · not connected"], ["Credentials", "Not required or stored"]]} /><div className="gd-sa-form-stack"><label>Demo display name<input value={selected.name} readOnly /></label><label>Configuration note<textarea value={selected.description} readOnly /></label></div><p className="gd-sa-kpi-note">No payment, SMS, email or map provider is contacted.</p></div></DetailDrawer>}
  </div>;
}

export function HealthPage({ data }: SuperAdminPageProps) {
  const incidents = data.superAdmin?.incidents ?? [];
  const bars = useMemo(() => [42, 55, 48, 66, 59, 72, 68, 78, 62, 74, 81, 70], []);
  return <div className="gd-sa-page-stack">
    <PageHeader title="System Health" description="Monitor demo uptime, errors, queues and recent incidents. These are sample signals, not live telemetry." actions={<span className="gd-live"><i />All demo systems operational</span>} />
    <div className="gd-sa-grid-4"><MetricCard label="Demo uptime" value={99.97} icon={Activity} tone="green" format={(value) => `${value.toFixed(2)}%`} detail="Last 30 days · sample" /><MetricCard label="Error rate" value={0.18} icon={XCircle} tone="orange" format={(value) => `${value.toFixed(2)}%`} detail="Sample application errors" /><MetricCard label="Queued jobs" value={7} icon={Clock3} tone="blue" detail="Demo background queue" /><MetricCard label="Open incidents" value={incidents.filter((incident) => incident.status !== "resolved").length} icon={ShieldCheck} tone="plum" detail="Monitoring and resolved" /></div>
    <div className="gd-sa-grid-2-wide"><SectionPanel title="Request success rate" description="Illustrative 12-hour demo series"><div className="gd-sa-health-chart">{bars.map((value, index) => <div key={index}><span style={{ height: `${value}%` }} /><small>{index + 1}h</small></div>)}</div></SectionPanel><SectionPanel title="Queue status"><DetailList items={[["Order events", "Operational · 2 waiting"], ["Notification demos", "Operational · 0 waiting"], ["Receipt reviews", "Operational · 5 waiting"], ["Report exports", "Operational · 0 waiting"], ["Provider connections", "Disabled · demo only"]]} /></SectionPanel></div>
    <SectionPanel title="Service signals"><div className="gd-sa-health-grid">{[["Web application", "99.99%", "Operational"], ["Order processing", "99.96%", "Operational"], ["Payment review", "99.91%", "Monitoring"], ["Maps & routing", "Demo", "Not connected"], ["Messaging", "Demo", "Not connected"], ["Database", "Local", "Browser storage"]].map(([name, value, status]) => <article className="gd-sa-health-card" key={name}><div><h3>{name}</h3><span className={status === "Operational" ? "gd-sa-health-good" : "gd-sa-health-warn"}>●</span></div><strong>{value}</strong><p>{status} · Demo data</p></article>)}</div></SectionPanel>
    <SectionPanel title="Recent incidents" description="Sample incident history for the demo workspace"><div className="gd-sa-timeline">{incidents.map((incident) => <div className="gd-sa-timeline-item" key={incident.id}><span className="gd-sa-timeline-dot" /><div><strong>{incident.title}</strong><small><RelativeTime date={incident.date} /> · {incident.duration} · {incident.severity}</small><p>{incident.status} · Demo incident, no live service impact.</p></div><Status value={incident.status} /></div>)}</div></SectionPanel>
  </div>;
}
