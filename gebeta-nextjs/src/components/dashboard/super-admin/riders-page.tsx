"use client";
import { useMemo, useState } from "react";
import { Link } from "@/lib/navigation";
import { Download, Filter, MapPinned, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  computeRiderMetrics,
  defaultRiderFilters,
  filterRiders,
  getActiveVehicle,
  getEffectiveRiderZones,
  getRiderAccountStatus,
  getRiderOperationalStatus,
  isRiderDispatchEligible,
  type RiderFilters,
} from "@/services/dashboard/rider-rules";
import type { Rider } from "@/services/types";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { ActionMenu } from "./controls";
import { DataTable } from "./data-table";
import { csvCell } from "./hooks";
import { initials, type SuperAdminPageProps } from "./page-utils";
import { RegisterRiderModal } from "./riders-dialogs";
import { RiderDetailDrawer } from "./riders-drawer";
import { RidersOverviewTab } from "./riders-overview-tab";
import { InlineNotice, PageHeader, SectionPanel, Status } from "./ui";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "all", label: "All Riders" },
  { id: "verification", label: "Verification & Onboarding" },
  { id: "availability", label: "Availability & Status" },
  { id: "performance", label: "Performance" },
  { id: "zones", label: "Delivery Zones" },
  { id: "restrictions", label: "Restrictions & Reports" },
] as const;

export function SuperAdminRidersPage({ data }: SuperAdminPageProps) {
  const mutation = useDashboardMutation();
  const refresh = useDashboardRefresh();
  const [filters, setFilters] = useState<RiderFilters>(() => defaultRiderFilters());
  const [showFilters, setShowFilters] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const zones = useMemo(() => data.zones.map((z) => z.name), [data.zones]);
  const reviews = data.superAdmin?.reviews ?? [];
  const filtered = useMemo(() => filterRiders(data.riders, data.orders, filters), [data.riders, data.orders, filters]);
  const selected = selectedId ? data.riders.find((r) => r.id === selectedId) ?? null : null;

  function exportCsv(rows: Rider[]) {
    const header = ["ID", "Name", "Phone", "Email", "Vehicle", "Plate", "Zones", "Eligible", "Availability", "Account"];
    const body = rows.map((r) => {
      const veh = getActiveVehicle(r);
      return [
        r.id,
        r.name,
        r.phone ?? "",
        r.email,
        veh?.type ?? "",
        veh?.plateNumber ?? "",
        getEffectiveRiderZones(r).join(" | "),
        isRiderDispatchEligible(r).eligible ? "Yes" : "No",
        getRiderOperationalStatus(r, data.orders),
        getRiderAccountStatus(r),
      ];
    });
    const url = URL.createObjectURL(
      new Blob([[header, ...body].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gebeta-riders.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} rider(s) (demo CSV)`);
  }

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="PEOPLE & WORKFORCE"
        title="Riders"
        description="Admin-registered delivery workforce, verification, multi-zone eligibility, and availability."
        actions={
          <div className="gd-sa-ov-toolbar">
            <button type="button" className="gd-secondary" disabled={refresh.isPending} onClick={() => void refresh.mutateAsync()}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="gd-secondary" onClick={() => exportCsv(filtered)}>
              <Download size={15} aria-hidden="true" /> Export
            </button>
            <button type="button" className="gd-primary" onClick={() => setShowRegister(true)}>
              <Plus size={15} aria-hidden="true" /> Register rider
            </button>
          </div>
        }
      />

      <nav className="gd-sa-tabs gd-sa-tabs-wrap" aria-label="Rider sections">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={filters.tab === t.id ? "active" : ""} onClick={() => setFilters((f) => ({ ...f, tab: t.id }))}>
            {t.label}
          </button>
        ))}
      </nav>

      {filters.tab === "overview" && <RidersOverviewTab data={data} onSelectRider={setSelectedId} />}

      {(filters.tab === "all" || filters.tab === "restrictions" || filters.tab === "verification") && (
        <>
          {filters.tab === "verification" && (
            <InlineNotice tone="info">
              No public rider applications exist. Gebeta administrators register riders directly; mandatory documents must be verified before dispatch eligibility.
            </InlineNotice>
          )}
          <div className="gd-sa-biz-toolbar">
            <input
              aria-label="Search riders"
              placeholder="Search name, ID, phone, email, zone, or vehicle plate..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <button type="button" className="gd-secondary" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
              <Filter size={14} aria-hidden="true" /> Filters
            </button>
            <button type="button" className="gd-text-btn" onClick={() => setFilters((f) => ({ ...defaultRiderFilters(), tab: f.tab }))}>Clear</button>
          </div>

          {showFilters && (
            <div className="gd-sa-biz-filters">
              <label>Account status
                <select value={filters.status} onChange={(e) => { const v = e.target.value; if (v === "all" || v === "active" || v === "suspended" || v === "pending" || v === "deactivated") setFilters((f) => ({ ...f, status: v })); }}>
                  <option value="all">All</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="pending">Pending</option><option value="deactivated">Deactivated</option>
                </select>
              </label>
              <label>Availability
                <select value={filters.availability} onChange={(e) => { const v = e.target.value; if (v === "all" || v === "available" || v === "on_delivery" || v === "offline" || v === "temporarily_unavailable" || v === "restricted") setFilters((f) => ({ ...f, availability: v })); }}>
                  <option value="all">All</option><option value="available">Available</option><option value="on_delivery">On delivery</option><option value="offline">Offline</option><option value="temporarily_unavailable">Temp. unavailable</option><option value="restricted">Restricted</option>
                </select>
              </label>
              <label>Zone
                <select value={filters.zone} onChange={(e) => setFilters((f) => ({ ...f, zone: e.target.value }))}>
                  <option value="all">All zones</option>
                  {zones.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </label>
              <label>Vehicle type
                <select value={filters.vehicleType} onChange={(e) => { const v = e.target.value; if (v === "all" || v === "motorcycle" || v === "bicycle" || v === "car" || v === "other") setFilters((f) => ({ ...f, vehicleType: v })); }}>
                  <option value="all">All</option><option value="motorcycle">Motorcycle</option><option value="bicycle">Bicycle</option><option value="car">Car</option>
                </select>
              </label>
            </div>
          )}

          <DataTable
            rows={filtered}
            viewKey={`riders-${filters.tab}`}
            getId={(r) => r.id}
            onRowClick={(r) => setSelectedId(r.id)}
            bulkActions={[{ label: "Export selected", onRun: (rows) => exportCsv(rows) }]}
            columns={[
              {
                id: "rider",
                label: "Rider",
                sortValue: (r) => r.name,
                render: (r) => (
                  <div className="gd-sa-table-person">
                    <span className="gd-avatar">{initials(r.name)}</span>
                    <span><strong>{r.name}</strong><small>{r.id}</small></span>
                  </div>
                ),
              },
              { id: "contact", label: "Contact", render: (r) => <><strong>{r.phone ?? "—"}</strong><small>{r.email}</small></> },
              {
                id: "vehicle",
                label: "Active vehicle",
                render: (r) => {
                  const v = getActiveVehicle(r);
                  return v ? <><strong>{v.type}</strong><small>{v.plateNumber}</small></> : "—";
                },
              },
              { id: "zones", label: "Zones", render: (r) => getEffectiveRiderZones(r).join(", ") || "Unassigned" },
              { id: "verification", label: "Eligibility", render: (r) => <Status domain="verification" value={isRiderDispatchEligible(r).eligible ? "verified" : "pending"} /> },
              { id: "availability", label: "Availability", render: (r) => <Status domain="delivery" value={getRiderOperationalStatus(r, data.orders)} /> },
              { id: "deliveries", label: "Completed", align: "right", render: (r) => computeRiderMetrics(r, data.orders, reviews).completed },
              { id: "rating", label: "Rating", align: "right", render: (r) => { const m = computeRiderMetrics(r, data.orders, reviews); return m.reviewCount ? `★ ${m.avgRating}` : "—"; } },
              { id: "status", label: "Account", render: (r) => <Status domain="account" value={getRiderAccountStatus(r)} /> },
              {
                id: "actions",
                label: "Actions",
                render: (r) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ActionMenu
                      label={`Actions for ${r.name}`}
                      items={[
                        { id: "open", label: "Open rider workspace", onSelect: () => setSelectedId(r.id) },
                        { id: "toggle-avail", label: r.online ? "Set offline" : "Set available", onSelect: () => void mutation.mutateAsync({ resource: "riders", action: "update", id: r.id, value: "availability", payload: { availabilityState: r.online ? "offline" : "available" } }) },
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {filters.tab === "availability" && (
        <SectionPanel title="Admin-controlled availability & status" description="Riders cannot independently toggle operational availability. No shift schedules are enforced.">
          <div className="gd-sa-doc-list">
            {data.riders.map((r) => {
              const op = getRiderOperationalStatus(r, data.orders);
              const elig = isRiderDispatchEligible(r);
              return (
                <div className="gd-sa-doc-row" key={r.id}>
                  <div>
                    <div className="gd-sa-badge-row">
                      <strong>{r.name}</strong>
                      <Status domain="delivery" value={op} />
                      {!elig.eligible && <small className="gd-sa-text-danger">Docs pending</small>}
                    </div>
                    <small>{getEffectiveRiderZones(r).join(", ")}</small>
                  </div>
                  <div className="gd-sa-badge-row">
                    <button type="button" className="gd-secondary" disabled={!elig.eligible} onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: r.id, value: "availability", payload: { availabilityState: "available" } })}>Available</button>
                    <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: r.id, value: "availability", payload: { availabilityState: "offline" } })}>Offline</button>
                    <button type="button" className="gd-secondary" onClick={() => void mutation.mutateAsync({ resource: "riders", action: "update", id: r.id, value: "availability", payload: { availabilityState: "temporarily_unavailable" } })}>Temp. unavail.</button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {filters.tab === "performance" && (
        <div className="gd-sa-page-stack">
          <InlineNotice tone="info">Do not penalize riders based solely on delivery duration—traffic, weather, and kitchen prep delays affect timing.</InlineNotice>
          <SectionPanel title="Rider delivery performance">
            {data.riders.map((r) => {
              const m = computeRiderMetrics(r, data.orders, reviews);
              return (
                <div className="gd-sa-doc-row" key={r.id}>
                  <div>
                    <strong>{r.name}</strong>
                    <small>{m.completed} completed · {m.failed} failed · {m.cancelled} cancelled · {m.avgDurationMin}m avg</small>
                  </div>
                  <div className="gd-sa-badge-row">
                    <span>{m.successRate}% success</span>
                    <b>{m.reviewCount ? `★ ${m.avgRating}` : "—"}</b>
                    <button type="button" className="gd-secondary" onClick={() => setSelectedId(r.id)}>Inspect</button>
                  </div>
                </div>
              );
            })}
          </SectionPanel>
        </div>
      )}

      {filters.tab === "zones" && (
        <SectionPanel
          title="Delivery zone allocation (multi-zone eligibility)"
          description="Zone definitions are owned by Settings/Delivery; Riders manages eligibility."
          action={<Link className="gd-secondary" to="/dashboard/delivery/map"><MapPinned size={14} aria-hidden="true" /> Open Delivery Map</Link>}
        >
          <div className="gd-sa-doc-list">
            {data.zones.map((zone) => {
              const eligibleRiders = data.riders.filter((r) => getEffectiveRiderZones(r).some((rz) => rz.toLowerCase() === zone.name.toLowerCase()));
              return (
                <div className="gd-sa-doc-row" key={zone.id}>
                  <div>
                    <strong>{zone.name}</strong>
                    <small>{eligibleRiders.length} eligible rider(s) · {eligibleRiders.map((r) => r.name).join(", ") || "None assigned"}</small>
                  </div>
                  {eligibleRiders.length === 0 ? <Status value="urgent" /> : <Status domain="account" value="active" />}
                </div>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {showRegister && <RegisterRiderModal zones={zones} onClose={() => setShowRegister(false)} />}
      {selected && <RiderDetailDrawer key={selected.id} rider={selected} data={data} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
