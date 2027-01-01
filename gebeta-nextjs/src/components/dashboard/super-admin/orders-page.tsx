"use client";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@/lib/navigation";
import {
  Bike,
  CheckCircle2,
  Download,
  LayoutGrid,
  List,
  MoreHorizontal,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber, formatOrderDate } from "@/lib/order-status";
import {
  DEFAULT_ORDER_FILTERS,
  ORDER_TAB_LABELS,
  canCancelOrder,
  countActiveOrderFilters,
  derivePaymentStatus,
  filterOrders,
  getTabCounts,
  groupUnifiedOrders,
  nextActionLabel,
  nextOrderStatus,
  orderGrandTotal,
  orderItemCount,
  type OrderFilters,
  type OrderTab,
  type UnifiedOrderSummary,
} from "@/services/dashboard/order-rules";
import { execute } from "@/services/dashboard/actions";
import type { Order, OrderStatus } from "@/services/types";
import { useDashboardMutation, useDashboardRefresh } from "../hooks";
import { DataTable } from "./data-table";
import {
  AddNoteModal,
  AssignRiderModal,
  CancelOrderModal,
  OrderStatusConfirmDialog,
  ReceiptPreviewModal,
  RefundRequestModal,
} from "./order-dialogs";
import { OrderQuickViewDrawer } from "./order-drawer";
import { buildOrderColumns, downloadOrdersCsv, OrderFilterPanel } from "./order-table-helpers";
import { SearchToolbar, type SuperAdminPageProps } from "./page-utils";
import {
  ConfirmDialog,
  FilterChips,
  MetricCard,
  PageHeader,
  RelativeTime,
  Status,
  useSuperAdminRange,
} from "./ui";

export function SuperAdminOrdersPage({ data }: SuperAdminPageProps) {
  const navigate = useNavigate();
  const { days } = useSuperAdminRange();
  const refresh = useDashboardRefresh();
  const mutation = useDashboardMutation();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastUpdatedIso, setLastUpdatedIso] = useState(() => new Date().toISOString());
  const [filters, setFilters] = useState<Omit<OrderFilters, "periodDays">>(DEFAULT_ORDER_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order[] | null>(null);
  const [assignTarget, setAssignTarget] = useState<Order | null>(null);
  const [noteTarget, setNoteTarget] = useState<Order | null>(null);
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<Order | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ order: Order; next: OrderStatus } | null>(null);
  const [receiptDecision, setReceiptDecision] = useState<{ order: Order; approve: boolean } | null>(null);
  const [actionError, setActionError] = useState("");
  const [bulkPending, setBulkPending] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  useEffect(() => {
    setActionError("");
  }, [cancelTarget, assignTarget, noteTarget, refundTarget, statusTarget]);

  const fullFilters: OrderFilters = useMemo(
    () => ({ ...filters, periodDays: days }),
    [filters, days],
  );

  const unifiedOrders = useMemo(() => groupUnifiedOrders(data.orders), [data.orders]);

  const vendorName = (id: string) => data.vendors.find((v) => v.id === id)?.name ?? id;
  const customerName = (order: Order) =>
    order.checkout?.name ?? data.accounts.find((a) => a.id === order.customer_id)?.name ?? "Guest customer";
  const riderName = (id: string | null) =>
    id ? (data.riders.find((r) => r.id === id)?.name ?? "Assigned") : "Unassigned";

  const scopedForTabs = useMemo(
    () => filterOrders(unifiedOrders, data.vendors, data.accounts, fullFilters, nowMs, { ignoreTab: true }),
    [unifiedOrders, data.vendors, data.accounts, fullFilters, nowMs],
  );
  const filteredOrders = useMemo(
    () => filterOrders(unifiedOrders, data.vendors, data.accounts, fullFilters, nowMs),
    [unifiedOrders, data.vendors, data.accounts, fullFilters, nowMs],
  );
  const tabCounts = useMemo(() => getTabCounts(scopedForTabs), [scopedForTabs]);
  const selectedOrder = selectedId
    ? unifiedOrders.find((o) => o.id === selectedId) ?? data.orders.find((o) => o.id === selectedId) ?? null
    : null;

  const paymentMethods = useMemo(
    () => Array.from(new Set(unifiedOrders.map((o) => o.payment_method).filter(Boolean))).toSorted(),
    [unifiedOrders],
  );
  const activeFilterCount = countActiveOrderFilters(filters);

  const completedValue = scopedForTabs
    .filter((o) => o.status === "delivered")
    .reduce((sum, o) => sum + orderGrandTotal(o), 0);

  function updateFilter<K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function clearFilters() {
    setFilters(DEFAULT_ORDER_FILTERS);
  }

  async function handleRefresh() {
    await refresh.mutateAsync();
    const now = Date.now();
    setNowMs(now);
    setLastUpdatedIso(new Date(now).toISOString());
  }

  async function runBulkAccept(rows: Order[]) {
    if (bulkPending) return;
    const eligible = rows.filter((o) => o.status === "placed");
    const skipped = rows.length - eligible.length;
    if (!eligible.length) {
      toast.error("No new (placed) orders in your selection. Completed, preparing, and cancelled orders were skipped.");
      return;
    }
    setBulkPending(true);
    let succeeded = 0;
    try {
      for (const order of eligible) {
        await execute({ resource: "orders", action: "update", id: order.id, status: "accepted" });
        succeeded += 1;
      }
      await refresh.mutateAsync();
      toast.success(
        `Accepted ${succeeded} ${succeeded === 1 ? "order" : "orders"}${skipped ? ` · ${skipped} ineligible skipped` : ""}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not accept selected orders.");
    } finally {
      setBulkPending(false);
    }
  }

  async function runCancel(rows: Order[], reason: string, explanation: string) {
    const eligible = rows.filter(canCancelOrder);
    if (!eligible.length) {
      setActionError("No eligible orders remain to cancel.");
      return;
    }
    setBulkPending(true);
    setActionError("");
    try {
      for (const order of eligible) {
        await execute({
          resource: "orders",
          action: "update",
          id: order.id,
          status: "cancelled",
          payload: { reason, explanation },
        });
      }
      await refresh.mutateAsync();
      setCancelTarget(null);
      toast.success(
        `Cancelled ${eligible.length} ${eligible.length === 1 ? "order" : "orders"} (demo preview logged).`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not cancel orders.");
    } finally {
      setBulkPending(false);
    }
  }

  const handleAdvanceStatus = (order: Order, next: OrderStatus) => {
    if (next === "picked_up" && !order.rider_id) {
      toast.info("Assign a delivery partner before confirming pickup.");
      setAssignTarget(order);
      return;
    }
    setStatusTarget({ order, next });
  };

  const columns = buildOrderColumns({
    customerName,
    vendorName,
    riderName,
    onQuickView: (order) => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } }),
    onFullDetails: (order) => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } }),
    onAdvance: handleAdvanceStatus,
    onAssign: (order) => setAssignTarget(order),
    onReceipt: (order) => setReceiptTarget(order),
    onCancel: (order) => setCancelTarget([order]),
  });

  const kpiCards: Array<{
    tab: OrderTab;
    label: string;
    value: number;
    icon: typeof ShoppingBag;
    tone: string;
    detail: string;
    format?: (v: number) => string;
  }> = [
    {
      tab: "all",
      label: "Total orders",
      value: scopedForTabs.length,
      icon: ShoppingBag,
      tone: "plum",
      detail: "Orders in selected period",
    },
    {
      tab: "new",
      label: "New orders",
      value: tabCounts.new,
      icon: MoreHorizontal,
      tone: "orange",
      detail: "Awaiting acceptance",
    },
    {
      tab: "in_delivery",
      label: "In delivery",
      value: tabCounts.in_delivery,
      icon: Bike,
      tone: "blue",
      detail: "Currently being delivered",
    },
    {
      tab: "completed",
      label: "Completed value",
      value: completedValue,
      icon: CheckCircle2,
      tone: "green",
      detail: "Delivered orders only · not payment revenue",
      format: (v) => formatPrice(Math.round(v)),
    },
  ];

  return (
    <div className="gd-sa-page-stack">
      <PageHeader
        title="Orders"
        description={`Manage and monitor all marketplace orders · ${unifiedOrders.length.toLocaleString()} unified · Updated ${new Date(lastUpdatedIso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`}
        actions={
          <>
            <div
              role="group"
              aria-label="Orders layout view"
              style={{
                display: "inline-flex",
                border: "1px solid var(--gd-line, #e8e0ea)",
                borderRadius: 10,
                overflow: "hidden",
                background: "#fff",
              }}
            >
              <button
                type="button"
                className={viewMode === "table" ? "gd-primary" : "gd-secondary"}
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                style={{ border: 0, borderRadius: 0, paddingInline: 10 }}
              >
                <List size={15} aria-hidden="true" />
                Table
              </button>
              <button
                type="button"
                className={viewMode === "grid" ? "gd-primary" : "gd-secondary"}
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                style={{ border: 0, borderRadius: 0, paddingInline: 10 }}
              >
                <LayoutGrid size={15} aria-hidden="true" />
                Grid
              </button>
            </div>
            <button
              type="button"
              className="gd-secondary"
              disabled={refresh.isPending}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              className="gd-primary"
              disabled={!filteredOrders.length}
              onClick={() =>
                downloadOrdersCsv(filteredOrders, vendorName, customerName, riderName, "gebeta-orders-filtered.csv")
              }
            >
              <Download size={15} aria-hidden="true" />
              Export
            </button>
          </>
        }
      />

      <div className="gd-sa-grid-4">
        {kpiCards.map((card) => (
          <button
            key={card.tab}
            type="button"
            className={`gd-sa-kpi-btn ${filters.tab === card.tab ? "is-active" : ""}`}
            aria-pressed={filters.tab === card.tab}
            onClick={() => updateFilter("tab", card.tab)}
          >
            <MetricCard
              label={card.label}
              value={card.value}
              icon={card.icon}
              tone={card.tone}
              detail={card.detail}
              {...(card.format ? { format: card.format } : {})}
            />
          </button>
        ))}
      </div>

      <FilterChips<OrderTab>
        label="Order status views"
        value={filters.tab}
        onChange={(tab) => updateFilter("tab", tab)}
        options={ORDER_TAB_LABELS.map((item) => ({
          value: item.id,
          label: item.label,
          count: tabCounts[item.id],
        }))}
      />

      <SearchToolbar
        q={filters.q}
        setQ={(q) => updateFilter("q", q)}
        status={filters.orderStatus}
        setStatus={(orderStatus) => updateFilter("orderStatus", orderStatus)}
        choices={[
          ["all", "All statuses"],
          ["placed", "Placed"],
          ["accepted", "Accepted"],
          ["ready", "Ready"],
          ["picked_up", "Picked up"],
          ["delivered", "Delivered"],
          ["cancelled", "Cancelled"],
        ]}
        placeholder="Search order #, customer, phone, business, payment ref…"
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setShowFilters((open) => !open)}
        onReset={clearFilters}
      />

      {showFilters && (
        <OrderFilterPanel
          data={data}
          filters={filters}
          days={days}
          paymentMethods={paymentMethods}
          onChange={updateFilter}
        />
      )}

      {viewMode === "table" ? (
        <DataTable
          rows={filteredOrders}
          columns={columns}
          viewKey="orders"
          getId={(o) => o.id}
          loading={refresh.isPending || bulkPending}
          caption="Platform orders table"
          emptyTitle={unifiedOrders.length === 0 ? "No orders yet" : "No orders match these filters"}
          emptyText={
            unifiedOrders.length === 0
              ? "Orders placed on the marketplace will appear here."
              : "Try adjusting your search, date range, or status filters."
          }
          {...(unifiedOrders.length > 0 ? { onClearFilters: clearFilters } : {})}
          onRowClick={(order) => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } })}
          bulkActions={[
            { label: "Accept selected new", onRun: (rows) => void runBulkAccept(rows) },
            {
              label: "Cancel eligible",
              destructive: true,
              onRun: (rows) => {
                const eligible = rows.filter(canCancelOrder);
                if (!eligible.length) {
                  toast.error("Selected orders are already delivered or cancelled.");
                  return;
                }
                setCancelTarget(eligible);
              },
            },
            {
              label: "Export selected",
              onRun: (rows) =>
                downloadOrdersCsv(rows, vendorName, customerName, riderName, "gebeta-orders-selected.csv"),
            },
          ]}
        />
      ) : filteredOrders.length === 0 ? (
        <section className="gd-sa-card" style={{ padding: 32, textAlign: "center" }}>
          <h3 style={{ margin: 0 }}>{unifiedOrders.length === 0 ? "No orders yet" : "No orders match these filters"}</h3>
          <p style={{ marginTop: 6, opacity: 0.72 }}>
            {unifiedOrders.length === 0
              ? "Orders placed on the marketplace will appear here."
              : "Try adjusting your search, date range, or status filters."}
          </p>
          {unifiedOrders.length > 0 && (
            <button type="button" className="gd-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </section>
      ) : (
        <section
          aria-label="Platform orders grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
            gap: 14,
          }}
        >
          {filteredOrders.map((order) => {
            const u = order as Partial<UnifiedOrderSummary>;
            const nextStatus = nextOrderStatus(order.status);
            const storeLabel =
              u.sellerShopIds && u.sellerShopIds.length > 1
                ? `${vendorName(u.sellerShopIds[0]!)} +${u.sellerShopIds.length - 1} more`
                : vendorName(order.shop_id);
            const count = orderItemCount(order);
            return (
              <article
                key={order.id}
                className="gd-sa-card"
                onClick={() => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } })}
                style={{
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 15 }}>{displayOrderNumber(order)}</strong>
                    <div style={{ fontSize: 12, opacity: 0.7 }}>
                      {formatOrderDate(order.created_at)} · <RelativeTime date={order.created_at} />
                    </div>
                  </div>
                  <Status value={order.status} domain="order" />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 13 }}>
                  <strong>{customerName(order)}</strong>
                  <span style={{ fontSize: 12, opacity: 0.72 }}>{order.checkout?.phone ?? order.zone}</span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 8,
                    fontSize: 12.5,
                    padding: "10px 0",
                    borderTop: "1px solid var(--gd-line, #efe8f1)",
                    borderBottom: "1px solid var(--gd-line, #efe8f1)",
                  }}
                >
                  <div>
                    <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>Business</span>
                    <strong>{storeLabel}</strong>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>Items</span>
                    <strong>{count} {count === 1 ? "item" : "items"}</strong>
                  </div>
                  <div>
                    <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>Method</span>
                    <strong style={{ textTransform: "capitalize" }}>{order.payment_method || "—"}</strong>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>Payment</span>
                    <Status value={derivePaymentStatus(order)} domain="payment" />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div>
                    <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>Total</span>
                    <strong style={{ fontSize: 15 }}>{formatPrice(orderGrandTotal(order))}</strong>
                  </div>
                  <div style={{ display: "flex", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                    {nextStatus && (
                      <button
                        type="button"
                        className="gd-primary"
                        style={{ fontSize: 12, padding: "6px 10px" }}
                        onClick={() => handleAdvanceStatus(order, nextStatus)}
                      >
                        {nextActionLabel(order.status)}
                      </button>
                    )}
                    <button
                      type="button"
                      className="gd-secondary"
                      style={{ fontSize: 12, padding: "6px 10px" }}
                      onClick={() => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } })}
                    >
                      View
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {selectedOrder && (
        <OrderQuickViewDrawer
          order={selectedOrder}
          data={data}
          onClose={() => setSelectedId(null)}
          onAdvanceStatus={(next) => handleAdvanceStatus(selectedOrder, next)}
          onAssignRider={() => setAssignTarget(selectedOrder)}
          onCancel={() => setCancelTarget([selectedOrder])}
          onAddNote={() => setNoteTarget(selectedOrder)}
          onRequestRefund={() => setRefundTarget(selectedOrder)}
          onPreviewReceipt={() => setReceiptTarget(selectedOrder)}
          onReviewReceipt={(approve) => setReceiptDecision({ order: selectedOrder, approve })}
        />
      )}

      {cancelTarget && (
        <CancelOrderModal
          count={cancelTarget.length}
          subjectLabel={cancelTarget[0] ? displayOrderNumber(cancelTarget[0]) : "order"}
          pending={bulkPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setCancelTarget(null)}
          onConfirm={(reason, explanation) => void runCancel(cancelTarget, reason, explanation)}
        />
      )}

      {assignTarget && (
        <AssignRiderModal
          order={assignTarget}
          data={data}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setAssignTarget(null)}
          onConfirm={(riderId, reason, initialGps) =>
            mutation.mutate(
              {
                resource: "delivery",
                action: "assign",
                id: assignTarget.id,
                value: riderId,
                payload: {
                  reason,
                  ...(initialGps
                    ? {
                        lat: initialGps.lat,
                        lng: initialGps.lng,
                        ...(initialGps.accuracy !== null ? { accuracy: initialGps.accuracy } : {}),
                      }
                    : {}),
                },
              },
              {
                onSuccess: () => setAssignTarget(null),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}

      {noteTarget && (
        <AddNoteModal
          orderLabel={displayOrderNumber(noteTarget)}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setNoteTarget(null)}
          onConfirm={(text) =>
            mutation.mutate(
              { resource: "orders", action: "update", id: noteTarget.id, message: text },
              {
                onSuccess: () => setNoteTarget(null),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}

      {refundTarget && (
        <RefundRequestModal
          order={refundTarget}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setRefundTarget(null)}
          onConfirm={(payload) =>
            mutation.mutate(
              {
                resource: "finance",
                action: "refund",
                id: refundTarget.id,
                amount: payload.amount,
                message: payload.reason,
                payload,
              },
              {
                onSuccess: () => setRefundTarget(null),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}

      {receiptTarget && (
        <ReceiptPreviewModal order={receiptTarget} data={data} onClose={() => setReceiptTarget(null)} />
      )}

      {statusTarget && (
        <OrderStatusConfirmDialog
          order={statusTarget.order}
          nextStatus={statusTarget.next}
          pending={mutation.isPending}
          {...(actionError ? { error: actionError } : {})}
          onClose={() => setStatusTarget(null)}
          onConfirm={() =>
            mutation.mutate(
              {
                resource: "orders",
                action: "update",
                id: statusTarget.order.id,
                status: statusTarget.next,
              },
              {
                onSuccess: () => setStatusTarget(null),
                onError: (err) => setActionError(err.message),
              },
            )
          }
        />
      )}

      {receiptDecision && (
        <ConfirmDialog
          title={
            receiptDecision.approve
              ? `Approve receipt for ${displayOrderNumber(receiptDecision.order)}?`
              : `Reject receipt for ${displayOrderNumber(receiptDecision.order)}?`
          }
          description="Updates the payment verification status for this order in Gebeta."
          confirmLabel={receiptDecision.approve ? "Approve receipt" : "Reject receipt"}
          destructive={!receiptDecision.approve}
          pending={mutation.isPending}
          onClose={() => setReceiptDecision(null)}
          onConfirm={() =>
            mutation.mutate(
              {
                resource: "finance",
                action: "review",
                id: receiptDecision.order.id,
                value: receiptDecision.approve ? "approve" : "reject",
              },
              { onSuccess: () => setReceiptDecision(null) },
            )
          }
        />
      )}
    </div>
  );
}
