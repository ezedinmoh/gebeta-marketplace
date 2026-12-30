"use client";
import { useMemo, useState } from "react";
import { useNavigate } from "@/lib/navigation";
import { Download, Filter, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import {
  DEFAULT_SEGMENT_THRESHOLDS,
  computeCustomerMetrics,
  defaultCustomerFilters,
  filterCustomers,
  getCustomerSegments,
  type CustomerFilters,
  type SafeCustomer,
  type SegmentThresholds,
} from "@/services/dashboard/customer-rules";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { ActionMenu } from "./controls";
import { DataTable } from "./data-table";
import {
  ChangeCustomerStatusDialog,
  CreateCustomerDialog,
  CustomerNoteDialog,
  EditCustomerDialog,
} from "./customers-dialogs";
import { CustomersOverviewTab } from "./customers-overview-tab";
import { csvCell } from "./hooks";
import { initials, type SuperAdminPageProps } from "./page-utils";
import { EmptyState, InlineNotice, PageHeader, RelativeTime, SectionPanel, Status } from "./ui";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "all", label: "All Customers" },
  { id: "verification", label: "Verification & Accounts" },
  { id: "segmentation", label: "Segmentation" },
  { id: "restrictions", label: "Restrictions & Reports" },
] as const;

export function SuperAdminCustomersPage({ data }: SuperAdminPageProps) {
  const navigate = useNavigate();
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();
  const [nowMs] = useState(() => Date.now());
  const [filters, setFilters] = useState<CustomerFilters>(() => defaultCustomerFilters());
  const [thresholds, setThresholds] = useState<SegmentThresholds>(DEFAULT_SEGMENT_THRESHOLDS);
  const [showFilters, setShowFilters] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [statusTarget, setStatusTarget] = useState<SafeCustomer | null>(null);
  const [editTarget, setEditTarget] = useState<SafeCustomer | null>(null);
  const [noteTarget, setNoteTarget] = useState<SafeCustomer | null>(null);

  const customers: SafeCustomer[] = useMemo(
    () => data.accounts.filter((a) => a.roles.includes("customer")),
    [data.accounts],
  );
  const filtered = useMemo(
    () => filterCustomers(customers, data.orders, data.payments, filters, nowMs, thresholds),
    [customers, data.orders, data.payments, filters, nowMs, thresholds],
  );

  const segmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    customers.forEach((c) => {
      getCustomerSegments(c, data.orders, nowMs, thresholds).forEach((seg) => {
        map.set(seg, (map.get(seg) ?? 0) + 1);
      });
    });
    return [...map.entries()].map(([name, count]) => ({ name, count })).toSorted((a, b) => b.count - a.count);
  }, [customers, data.orders, nowMs, thresholds]);

  function exportCsv(rows: SafeCustomer[]) {
    const header = ["ID", "Name", "Email", "Phone", "City", "Completed Orders", "LTV (ETB)", "Verified", "Status"];
    const body = rows.map((c) => {
      const m = computeCustomerMetrics(c, data.orders, data.payments, data.refunds, nowMs);
      return [c.id, c.name, c.email, c.phone, c.city ?? "Addis Ababa", m.completedOrders, m.lifetimeValue, c.verified || c.phoneVerified ? "Yes" : "No", c.status ?? "active"];
    });
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-customers.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} customer(s) (demo CSV)`);
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="PEOPLE & ACCOUNTS"
        title="Customers"
        description="Manage customer accounts, verification, rule-based segments, and restrictions."
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="gd-secondary" onClick={() => exportCsv(filtered)}>
              <Download size={15} aria-hidden="true" /> Export
            </button>
            <button type="button" className="gd-primary" onClick={() => setShowCreate(true)}>
              <Plus size={15} aria-hidden="true" /> Add customer
            </button>
          </div>
        }
      />

      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Customer sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={filters.tab === t.id ? "active" : ""} onClick={() => setFilters((f) => ({ ...f, tab: t.id }))}>
            {t.label}
          </button>
        ))}
      </nav>

      {filters.tab === "overview" && (
        <CustomersOverviewTab customers={customers} data={data} nowMs={nowMs} onOpenAll={() => setFilters((f) => ({ ...f, tab: "all" }))} />
      )}

      {(filters.tab === "all" || filters.tab === "restrictions") && (
        <>
          {filters.tab === "restrictions" && (
            <InlineNotice tone="info">
              Displays suspended, blocked, and deletion-requested accounts. Restricting an account preserves all orders, payments, and review history.
            </InlineNotice>
          )}
          <div className="gd-sa-biz-toolbar">
            <input
              aria-label="Search customers"
              placeholder="Search name, ID, phone, email, or order ID..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <button type="button" className="gd-secondary" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
              <Filter size={14} aria-hidden="true" /> Filters
            </button>
            <button type="button" className="gd-text-btn" onClick={() => setFilters((f) => ({ ...defaultCustomerFilters(), tab: f.tab }))}>Clear</button>
          </div>

          {showFilters && (
            <div className="gd-sa-biz-filters">
              <label>Account status
                <select
                  value={filters.status}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "all" || v === "active" || v === "suspended" || v === "blocked" || v === "pending" || v === "deactivated") setFilters((f) => ({ ...f, status: v }));
                  }}
                >
                  <option value="all">All</option><option value="active">Active</option><option value="suspended">Suspended</option>
                  <option value="blocked">Blocked</option><option value="pending">Pending</option><option value="deactivated">Deactivated</option>
                </select>
              </label>
              <label>Verification
                <select value={filters.verified} onChange={(e) => setFilters((f) => ({ ...f, verified: e.target.value === "yes" ? "yes" : e.target.value === "no" ? "no" : "all" }))}>
                  <option value="all">All</option><option value="yes">Verified</option><option value="no">Unverified</option>
                </select>
              </label>
              <label>Segment
                <select value={filters.segment} onChange={(e) => setFilters((f) => ({ ...f, segment: e.target.value }))}>
                  <option value="all">All segments</option>
                  {segmentCounts.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}
                </select>
              </label>
              <label>Min LTV (ETB)<input type="number" min={0} value={filters.minSpend} onChange={(e) => setFilters((f) => ({ ...f, minSpend: e.target.value }))} /></label>
            </div>
          )}

          <DataTable
            rows={filtered}
            viewKey={`customers-${filters.tab}`}
            getId={(c) => c.id}
            onRowClick={(c) => void navigate({ to: "/dashboard/customers/$id", params: { id: c.id } })}
            bulkActions={[{ label: "Export selected", onRun: (rows) => exportCsv(rows) }]}
            columns={[
              {
                id: "customer",
                label: "Customer",
                sortValue: (c) => c.name,
                render: (c) => (
                  <div className="gd-sa-table-person">
                    <span className="gd-avatar">{initials(c.name)}</span>
                    <span><strong>{c.name}</strong><small>{c.id}</small></span>
                  </div>
                ),
              },
              { id: "contact", label: "Contact", render: (c) => <><strong>{c.phone}</strong><small>{c.email}</small></> },
              { id: "city", label: "Location", render: (c) => c.city ?? "Addis Ababa" },
              { id: "joined", label: "Joined", sortValue: (c) => c.createdAt, render: (c) => <RelativeTime date={c.createdAt} /> },
              {
                id: "orders",
                label: "Completed",
                align: "right",
                render: (c) => computeCustomerMetrics(c, data.orders, [], [], nowMs).completedOrders,
              },
              {
                id: "spend",
                label: "LTV (ETB)",
                align: "right",
                render: (c) => <strong>{formatPrice(computeCustomerMetrics(c, data.orders, [], [], nowMs).lifetimeValue)}</strong>,
              },
              { id: "verified", label: "Verification", render: (c) => <Status domain="verification" value={c.verified || c.phoneVerified ? "verified" : "pending"} /> },
              { id: "status", label: "Status", sortValue: (c) => c.status ?? "active", render: (c) => <Status domain="account" value={c.status ?? "active"} /> },
              {
                id: "actions",
                label: "Actions",
                render: (c) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ActionMenu
                      label={`Actions for ${c.name}`}
                      items={[
                        { id: "view", label: "Open full profile", onSelect: () => void navigate({ to: "/dashboard/customers/$id", params: { id: c.id } }) },
                        { id: "edit", label: "Edit info", onSelect: () => setEditTarget(c) },
                        { id: "note", label: "Add internal note", onSelect: () => setNoteTarget(c) },
                        { id: "status", label: c.status === "suspended" || c.status === "blocked" ? "Restore / status" : "Suspend / block", destructive: c.status !== "suspended" && c.status !== "blocked", onSelect: () => setStatusTarget(c) },
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {filters.tab === "verification" && (
        <SectionPanel title="Phone & email verification (independent from account status)">
          <div className="gd-sa-doc-list">
            {customers.slice(0, 20).map((c) => (
              <div className="gd-sa-doc-row" key={c.id}>
                <div>
                  <strong>{c.name}</strong>
                  <small>{c.email} ({c.verified ? "email verified" : "unverified"}) · {c.phone} ({c.phoneVerified ? "phone verified" : "unverified"})</small>
                </div>
                <div className="gd-sa-badge-row">
                  <Status domain="account" value={c.status ?? "active"} />
                  <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: c.id, value: "verify", payload: { verified: !c.verified } })}>
                    <ShieldCheck size={13} aria-hidden="true" /> {c.verified ? "Unverify email" : "Verify email"}
                  </button>
                  <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "customers", action: "update", id: c.id, value: "verify", payload: { phoneVerified: !c.phoneVerified } })}>
                    {c.phoneVerified ? "Unverify phone" : "Verify phone"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionPanel>
      )}

      {filters.tab === "segmentation" && (
        <div className="gd-sa-page-stack">
          <InlineNotice tone="info">
            Configurable rule-based segments (plus manual tags). Promotions consumes these segments so marketing never duplicates customer grouping logic.
          </InlineNotice>
          <SectionPanel title="Segment thresholds (live preview)">
            <div className="gd-sa-biz-filters">
              <label>Returning min orders<input type="number" min={1} value={thresholds.returningMinOrders} onChange={(e) => setThresholds((t) => ({ ...t, returningMinOrders: Math.max(1, Number(e.target.value) || 2) }))} /></label>
              <label>Loyal min orders<input type="number" min={2} value={thresholds.loyalMinOrders} onChange={(e) => setThresholds((t) => ({ ...t, loyalMinOrders: Math.max(2, Number(e.target.value) || 5) }))} /></label>
              <label>High-value min LTV (ETB)<input type="number" min={500} value={thresholds.highValueMinSpend} onChange={(e) => setThresholds((t) => ({ ...t, highValueMinSpend: Math.max(0, Number(e.target.value) || 3000) }))} /></label>
              <label>Inactive after (days)<input type="number" min={7} value={thresholds.inactiveDays} onChange={(e) => setThresholds((t) => ({ ...t, inactiveDays: Math.max(1, Number(e.target.value) || 30) }))} /></label>
            </div>
          </SectionPanel>
          <SectionPanel title="Computed segment counts">
            <div className="gd-sa-mini-grid">
              {segmentCounts.map((s) => (
                <button type="button" className="gd-sa-mini-stat gd-sa-kpi-link" key={s.name} onClick={() => setFilters((f) => ({ ...f, tab: "all", segment: s.name }))}>
                  <span>{s.name}</span>
                  <strong>{s.count}</strong>
                </button>
              ))}
            </div>
            {!segmentCounts.length && <EmptyState compact title="No segments" text="Customers populate segments automatically." />}
          </SectionPanel>
        </div>
      )}

      {showCreate && <CreateCustomerDialog onClose={() => setShowCreate(false)} />}
      {statusTarget && <ChangeCustomerStatusDialog customer={statusTarget} onClose={() => setStatusTarget(null)} />}
      {editTarget && <EditCustomerDialog customer={editTarget} onClose={() => setEditTarget(null)} />}
      {noteTarget && <CustomerNoteDialog customer={noteTarget} onClose={() => setNoteTarget(null)} />}
    </div>
  );
}
