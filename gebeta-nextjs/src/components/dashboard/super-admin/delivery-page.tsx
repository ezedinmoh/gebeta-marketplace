"use client";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@/lib/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  CheckCircle2,
  Download,
  Eye,
  MapPinned,
  Phone,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { formatOrderDate, displayOrderNumber } from "@/lib/order-status";
import {
  DEFAULT_DELIVERY_FILTERS,
  DELIVERY_TABS,
  computeDeliveryMetrics,
  deliveryId,
  filterDeliveries,
  getDeliveryTabCounts,
  isEligibleForDelivery,
  resolveDeliveryStatus,
  type DeliveryFilters,
  type DeliveryTab,
} from "@/services/dashboard/delivery-rules";
import { readJson, writeJson } from "@/services/storage";
import type { Order } from "@/services/types";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { ActionMenu } from "./controls";
import { DataTable, type DataColumn } from "./data-table";
import {
  AddDeliveryNoteModal,
  CancelDeliveryModal,
  DeliveryActionConfirmModal,
  DeliveryAssignModal,
  ReassignRiderModal,
  ReportDeliveryIssueModal,
} from "./delivery-dialogs";
import { DeliveryDispatchView } from "./delivery-dispatch";
import { DeliveryDetailDrawer } from "./delivery-drawer";
import { DeliveryMapView } from "./delivery-map-view";
import { csvCell } from "./hooks";
import { SearchToolbar, type SuperAdminPageProps } from "./page-utils";
import {
  EmptyState,
  FilterChips,
  MetricCard,
  PageHeader,
  SectionPanel,
  Status,
  useSuperAdminRange,
} from "./ui";

type DeliveryView = "overview" | "dispatch" | "tracking";
const FILTERS_KEY = "gebeta.sa.delivery.filters.v1";

function exportDeliveriesCsv(
  rows: Order[],
  vendorName: (id: string) => string,
  customerName: (order: Order) => string,
  riderName: (id: string | null) => string,
) {
  const header = [
    "Delivery ID",
    "Order number",
    "Customer",
    "Business",
    "Pickup zone",
    "Destination",
    "Rider",
    "Zone",
    "ETA (min)",
    "Delivery status",
  ];
  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((order) =>
      [
        deliveryId(order.id),
        displayOrderNumber(order),
        customerName(order),
        vendorName(order.shop_id),
        vendorName(order.shop_id),
        order.address,
        riderName(order.rider_id),
        order.zone,
        order.delivery_minutes,
        resolveDeliveryStatus(order),
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "gebeta-deliveries.csv";
  anchor.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${rows.length} ${rows.length === 1 ? "delivery" : "deliveries"} (demo CSV)`);
}

export function SuperAdminDeliveryPage({ data, section }: SuperAdminPageProps) {
  const navigate = useNavigate();
  const { days } = useSuperAdminRange();
  const refresh = useDashboardRefresh();
  const mutation = useDashboardMutation();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [view, setView] = useState<DeliveryView>("overview");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Omit<DeliveryFilters, "periodDays">>(() => ({
    ...DEFAULT_DELIVERY_FILTERS,
    ...readJson<Partial<Omit<DeliveryFilters, "periodDays">>>(FILTERS_KEY, {}),
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<Order | "pick" | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Order | null>(null);
  const [issueTarget, setIssueTarget] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [noteTarget, setNoteTarget] = useState<Order | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    order: Order;
    next: "picked_up" | "in_transit" | "delivered";
  } | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    writeJson(FILTERS_KEY, filters);
  }, [filters]);

  useEffect(() => {
    setActionError("");
  }, [assignTarget, reassignTarget, issueTarget, cancelTarget, noteTarget, statusConfirm]);

  const vendorName = (id: string) => data.vendors.find((v) => v.id === id)?.name ?? id;
  const vendorLocation = (id: string) => data.vendors.find((v) => v.id === id)?.location ?? "—";
  const customerName = (order: Order) =>
    order.checkout?.name ?? data.accounts.find((a) => a.id === order.customer_id)?.name ?? "Guest customer";
  const riderName = (id: string | null) =>
    id ? (data.riders.find((r) => r.id === id)?.name ?? "Assigned") : "Unassigned";

  const fullFilters: DeliveryFilters = useMemo(() => ({ ...filters, periodDays: days }), [filters, days]);
  const eligiblePool = useMemo(() => data.orders.filter(isEligibleForDelivery), [data.orders]);
  const scopedOrders = useMemo(
    () => filterDeliveries(eligiblePool, data.vendors, data.accounts, data.riders, fullFilters, nowMs, { ignoreTab: true }),
    [eligiblePool, data.vendors, data.accounts, data.riders, fullFilters, nowMs],
  );
  const filteredRows = useMemo(
    () => filterDeliveries(eligiblePool, data.vendors, data.accounts, data.riders, fullFilters, nowMs),
    [eligiblePool, data.vendors, data.accounts, data.riders, fullFilters, nowMs],
  );
  const tabCounts = useMemo(() => getDeliveryTabCounts(scopedOrders), [scopedOrders]);
  const metrics = useMemo(() => computeDeliveryMetrics(data.orders, data.riders, nowMs), [data.orders, data.riders, nowMs]);
  const selectedOrder = selectedId ? data.orders.find((o) => o.id === selectedId) ?? null : null;

  if (section === "map") return <DeliveryMapView data={data} />;

  if (section === "riders") {
    return (
      <div className="gd-sa-page-stack">
        <PageHeader
          eyebrow="DELIVERY OPERATIONS"
          title="Riders Directory"
          description="Full rider onboarding, verification, and profile management live in the Riders module."
          actions={
            <Link className="gd-primary" to="/dashboard/riders">
              Open Riders module <ArrowRight size={15} aria-hidden="true" />
            </Link>
          }
        />
        <SectionPanel title="Active riders overview" description="Quick read-only snapshot for dispatch coordination.">
          <DataTable
            rows={data.riders}
            viewKey="delivery-riders-snapshot"
            getId={(r) => r.id}
            columns={[
              { id: "name", label: "Rider", sortValue: (r) => r.name, render: (r) => <><strong>{r.name}</strong><small>{r.email}</small></> },
              { id: "zone", label: "Zone", sortValue: (r) => r.zone ?? "", render: (r) => r.zone ?? "Unassigned" },
              { id: "online", label: "Availability", sortValue: (r) => (r.online ? "online" : "offline"), render: (r) => <Status value={r.online ? "online" : "offline"} domain="delivery" /> },
              { id: "status", label: "Account", render: (r) => <Status value={r.active ? "active" : "inactive"} domain="account" /> },
            ]}
          />
        </SectionPanel>
      </div>
    );
  }

  function updateFilter<K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }
  const clearFilters = () => setFilters(DEFAULT_DELIVERY_FILTERS);
  const activeFilterCount =
    Number(filters.riderId !== "all") +
    Number(filters.zone !== "all") +
    Number(filters.businessId !== "all") +
    Number(filters.assignment !== "all") +
    Number(filters.delayedOnly);

  const columns: DataColumn<Order>[] = [
    {
      id: "order",
      label: "Order",
      sortValue: (o) => o.id,
      render: (o) => (
        <>
          <strong>{displayOrderNumber(o)}</strong>
          <small>{deliveryId(o.id)}</small>
        </>
      ),
    },
    { id: "customer", label: "Customer", sortValue: customerName, render: (o) => customerName(o) },
    { id: "business", label: "Business", sortValue: (o) => vendorName(o.shop_id), render: (o) => vendorName(o.shop_id) },
    { id: "pickup", label: "Pickup", render: (o) => vendorLocation(o.shop_id) },
    { id: "destination", label: "Destination", render: (o) => o.address },
    { id: "rider", label: "Rider", sortValue: (o) => riderName(o.rider_id), render: (o) => riderName(o.rider_id) },
    { id: "zone", label: "Zone", sortValue: (o) => o.zone, render: (o) => o.zone },
    {
      id: "assigned",
      label: "Assigned",
      sortValue: (o) => o.status_times?.assigned ?? "",
      render: (o) => (o.status_times?.assigned ? formatOrderDate(o.status_times.assigned) : "—"),
    },
    { id: "eta", label: "ETA", align: "right", sortValue: (o) => o.delivery_minutes, render: (o) => `${o.delivery_minutes} min` },
    {
      id: "status",
      label: "Delivery status",
      sortValue: resolveDeliveryStatus,
      render: (o) => <Status value={resolveDeliveryStatus(o)} domain="delivery" />,
    },
    {
      id: "actions",
      label: "Actions",
      align: "center",
      render: (o) => {
        const ds = resolveDeliveryStatus(o);
        const terminal = ds === "delivered" || ds === "cancelled";
        const rider = data.riders.find((r) => r.id === o.rider_id);
        return (
          <ActionMenu
            label={`Actions for ${deliveryId(o.id)}`}
            items={[
              { id: "view", label: "View delivery details", icon: Eye, onSelect: () => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } }) },
              { id: "assign", label: "Assign rider", icon: Bike, hidden: terminal || Boolean(o.rider_id), onSelect: () => setAssignTarget(o) },
              { id: "reassign", label: "Reassign rider", icon: Bike, hidden: terminal || !o.rider_id, onSelect: () => setReassignTarget(o) },
              { id: "map", label: "View on map", icon: MapPinned, onSelect: () => void navigate({ to: "/dashboard/delivery/map" }) },
              { id: "contact", label: "Contact rider", icon: Phone, hidden: !rider, onSelect: () => { if (rider) window.location.href = `mailto:${rider.email}`; } },
              { id: "issue", label: "Report issue", icon: AlertTriangle, onSelect: () => setIssueTarget(o) },
              { id: "cancel", label: "Cancel delivery", icon: XCircle, destructive: true, dividerBefore: true, hidden: terminal, onSelect: () => setCancelTarget(o) },
            ]}
          />
        );
      },
    },
  ];

  const trackingOrders = filteredRows.filter((o) =>
    ["assigned", "picked_up", "in_transit"].includes(resolveDeliveryStatus(o)),
  );

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        eyebrow="DELIVERY MANAGEMENT"
        title="Delivery Management"
        description="Monitor deliveries, manage dispatch operations and coordinate riders across Gebeta."
        actions={
          <>
            <button
              type="button"
              className="gd-secondary"
              disabled={refresh.isPending}
              onClick={() => void refresh.mutateAsync().then(() => setNowMs(Date.now()))}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh
            </button>
            <Link className="gd-secondary" to="/dashboard/delivery/map">
              <MapPinned size={15} aria-hidden="true" />
              Open map
            </Link>
            <button
              type="button"
              className="gd-primary"
              disabled={!filteredRows.length}
              onClick={() => exportDeliveriesCsv(filteredRows, vendorName, customerName, riderName)}
            >
              <Download size={15} aria-hidden="true" />
              Export
            </button>
          </>
        }
      />

      <div className="gd-sa-grid-4">
        <MetricCard label="Active deliveries" value={metrics.activeCount} icon={Truck} tone="blue" detail="Not yet completed" />
        <MetricCard label="Unassigned" value={metrics.unassignedCount} icon={Bike} tone="orange" detail="Awaiting rider assignment" />
        <MetricCard label="Riders available" value={metrics.availableRiderCount} icon={CheckCircle2} tone="green" detail="Online & ready" />
        <MetricCard label="Delivered today" value={metrics.deliveredTodayCount} icon={CheckCircle2} tone="plum" detail="Successfully completed" />
      </div>

      <div className="gd-sa-ops-strip">
        <div className="gd-sa-ops-pill"><span>Avg duration</span><strong>{metrics.avgMinutes} min</strong></div>
        <div className="gd-sa-ops-pill"><span>Delayed deliveries</span><strong>{metrics.delayedCount}</strong></div>
        <div className="gd-sa-ops-pill"><span>Failed attempts</span><strong>{metrics.failedCount}</strong></div>
        <div className="gd-sa-ops-pill"><span>Rider utilization</span><strong>{metrics.utilization}%</strong></div>
      </div>

      <div className="gd-sa-tabs" role="tablist" aria-label="Delivery workspace views">
        <button type="button" role="tab" aria-selected={view === "overview"} className={view === "overview" ? "active" : ""} onClick={() => setView("overview")}>Delivery Overview</button>
        <button type="button" role="tab" aria-selected={view === "dispatch"} className={view === "dispatch" ? "active" : ""} onClick={() => setView("dispatch")}>Dispatch Management</button>
        <button type="button" role="tab" aria-selected={view === "tracking"} className={view === "tracking" ? "active" : ""} onClick={() => setView("tracking")}>Delivery Tracking ({trackingOrders.length})</button>
      </div>

      {view === "overview" && (
        <>
          <FilterChips<DeliveryTab>
            label="Delivery status filter"
            value={filters.tab}
            onChange={(tab) => updateFilter("tab", tab)}
            options={DELIVERY_TABS.map((t) => ({ value: t.id, label: t.label, count: tabCounts[t.id] }))}
          />
          <SearchToolbar
            q={filters.q}
            setQ={(q) => updateFilter("q", q)}
            status={filters.tab}
            setStatus={(v) => {
              const found = DELIVERY_TABS.find((t) => t.id === v);
              if (found) updateFilter("tab", found.id);
            }}
            choices={DELIVERY_TABS.map((t) => [t.id, t.label])}
            placeholder="Search order ID, customer, phone, rider, business…"
            activeFilterCount={activeFilterCount}
            onOpenFilters={() => setShowFilters((v) => !v)}
            onReset={clearFilters}
          />
          {showFilters && (
            <section className="gd-sa-filter-panel" aria-label="Advanced delivery filters">
              <div className="gd-sa-form-grid">
                <label>Rider<select value={filters.riderId} onChange={(e) => updateFilter("riderId", e.target.value)}><option value="all">All riders</option>{data.riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
                <label>Zone<select value={filters.zone} onChange={(e) => updateFilter("zone", e.target.value)}><option value="all">All zones</option>{data.zones.map((z) => <option key={z.id} value={z.name}>{z.name}</option>)}</select></label>
                <label>Business<select value={filters.businessId} onChange={(e) => updateFilter("businessId", e.target.value)}><option value="all">All businesses</option>{data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
                <label>Assignment<select value={filters.assignment} onChange={(e) => { const v = e.target.value; if (v === "all" || v === "assigned" || v === "unassigned") updateFilter("assignment", v); }}><option value="all">All</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select></label>
                <label className="gd-sa-check-label"><input type="checkbox" checked={filters.delayedOnly} onChange={(e) => updateFilter("delayedOnly", e.target.checked)} />Delayed deliveries only</label>
              </div>
            </section>
          )}
          <DataTable
            rows={filteredRows}
            columns={columns}
            viewKey="deliveries"
            getId={(o) => o.id}
            loading={refresh.isPending}
            emptyTitle="No deliveries match"
            emptyText="Adjust filters or wait for accepted orders to enter dispatch."
            {...(eligiblePool.length > 0 ? { onClearFilters: clearFilters } : {})}
            onRowClick={(o) => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } })}
          />
        </>
      )}

      {view === "dispatch" && (
        <DeliveryDispatchView
          data={data}
          orders={scopedOrders}
          nowMs={nowMs}
          onSelectOrder={(o) => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } })}
          onAssignOrder={(o) => setAssignTarget(o)}
          onReassignOrder={(o) => setReassignTarget(o)}
          onRetryOrder={(o) =>
            mutation.mutate({
              resource: "delivery",
              action: "update",
              id: o.id,
              payload: { deliveryAction: "retry" },
            })
          }
        />
      )}

      {view === "tracking" && (
        <SectionPanel
          title="Active delivery tracking"
          description="Sample progress tracking · Open Map for Addis Ababa zone overview (not live GPS)."
          action={
            <Link className="gd-primary" to="/dashboard/delivery/map">
              <MapPinned size={14} aria-hidden="true" />
              Open full map
            </Link>
          }
        >
          {trackingOrders.length ? (
            <DataTable
              rows={trackingOrders}
              columns={columns.slice(0, 10)}
              viewKey="delivery-tracking"
              getId={(o) => o.id}
              onRowClick={(o) => void navigate({ to: "/dashboard/orders/$id", params: { id: o.id } })}
            />
          ) : (
            <EmptyState title="No active deliveries in transit" text="Assigned and in-transit deliveries appear here." />
          )}
        </SectionPanel>
      )}

      {selectedOrder && (
        <DeliveryDetailDrawer
          order={selectedOrder}
          data={data}
          onClose={() => setSelectedId(null)}
          onAssign={() => setAssignTarget(selectedOrder)}
          onReassign={() => setReassignTarget(selectedOrder)}
          onReportIssue={() => setIssueTarget(selectedOrder)}
          onCancel={() => setCancelTarget(selectedOrder)}
          onAddNote={() => setNoteTarget(selectedOrder)}
          onRetry={() =>
            mutation.mutate({
              resource: "delivery",
              action: "update",
              id: selectedOrder.id,
              payload: { deliveryAction: "retry" },
            })
          }
          onResolveIssue={(issueId) =>
            mutation.mutate({
              resource: "delivery",
              action: "update",
              id: selectedOrder.id,
              payload: { deliveryAction: "resolve_issue", issueId },
            })
          }
          onAdvanceStatus={(next) => setStatusConfirm({ order: selectedOrder, next })}
        />
      )}

      {assignTarget && (
        <DeliveryAssignModal
          order={assignTarget === "pick" ? null : assignTarget}
          data={data}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setAssignTarget(null)}
          onConfirm={(orderId, riderId) =>
            mutation.mutate(
              { resource: "delivery", action: "assign", id: orderId, value: riderId, payload: { deliveryAction: "assign" } },
              { onSuccess: () => setAssignTarget(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}

      {reassignTarget && (
        <ReassignRiderModal
          order={reassignTarget}
          data={data}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setReassignTarget(null)}
          onConfirm={(riderId, reason) =>
            mutation.mutate(
              { resource: "delivery", action: "assign", id: reassignTarget.id, value: riderId, payload: { deliveryAction: "reassign", reason } },
              { onSuccess: () => setReassignTarget(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}

      {issueTarget && (
        <ReportDeliveryIssueModal
          order={issueTarget}
          riderName={riderName(issueTarget.rider_id)}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setIssueTarget(null)}
          onConfirm={(payload) =>
            mutation.mutate(
              { resource: "delivery", action: "update", id: issueTarget.id, payload: { deliveryAction: "issue", ...payload } },
              { onSuccess: () => setIssueTarget(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}

      {cancelTarget && (
        <CancelDeliveryModal
          order={cancelTarget}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setCancelTarget(null)}
          onConfirm={(reason, explanation) =>
            mutation.mutate(
              { resource: "delivery", action: "update", id: cancelTarget.id, payload: { deliveryAction: "cancel", reason, explanation } },
              { onSuccess: () => setCancelTarget(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}

      {noteTarget && (
        <AddDeliveryNoteModal
          orderLabel={displayOrderNumber(noteTarget)}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setNoteTarget(null)}
          onConfirm={(text) =>
            mutation.mutate(
              { resource: "delivery", action: "update", id: noteTarget.id, message: text, payload: { deliveryAction: "note" } },
              { onSuccess: () => setNoteTarget(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}

      {statusConfirm && (
        <DeliveryActionConfirmModal
          title={`Confirm ${statusConfirm.next.replaceAll("_", " ")}?`}
          description="This records a permitted delivery progression and logs it in the Activity Log."
          order={statusConfirm.order}
          riderName={riderName(statusConfirm.order.rider_id)}
          confirmLabel={`Confirm ${statusConfirm.next.replaceAll("_", " ")}`}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setStatusConfirm(null)}
          onConfirm={() =>
            mutation.mutate(
              { resource: "delivery", action: "update", id: statusConfirm.order.id, value: statusConfirm.next, payload: { deliveryAction: "status" } },
              { onSuccess: () => setStatusConfirm(null), onError: (err) => setActionError(err.message) },
            )
          }
        />
      )}
    </div>
  );
}
