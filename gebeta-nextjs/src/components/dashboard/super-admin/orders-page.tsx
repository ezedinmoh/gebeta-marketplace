"use client";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@/lib/navigation";
import {
  Bike,
  CheckCircle2,
  Download,
  MoreHorizontal,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { orderNumber } from "@/lib/order-status";
import {
  DEFAULT_ORDER_FILTERS,
  ORDER_TAB_LABELS,
  canCancelOrder,
  countActiveOrderFilters,
  filterOrders,
  getTabCounts,
  orderGrandTotal,
  type OrderFilters,
  type OrderTab,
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

  useEffect(() => {
    setActionError("");
  }, [cancelTarget, assignTarget, noteTarget, refundTarget, statusTarget]);

  const fullFilters: OrderFilters = useMemo(
    () => ({ ...filters, periodDays: days }),
    [filters, days],
  );

  const vendorName = (id: string) => data.vendors.find((v) => v.id === id)?.name ?? id;
  const customerName = (order: Order) =>
    order.checkout?.name ?? data.accounts.find((a) => a.id === order.customer_id)?.name ?? "Guest customer";
  const riderName = (id: string | null) =>
    id ? (data.riders.find((r) => r.id === id)?.name ?? "Assigned") : "Unassigned";

  const scopedForTabs = useMemo(
    () => filterOrders(data.orders, data.vendors, data.accounts, fullFilters, nowMs, { ignoreTab: true }),
    [data.orders, data.vendors, data.accounts, fullFilters, nowMs],
  );
  const filteredOrders = useMemo(
    () => filterOrders(data.orders, data.vendors, data.accounts, fullFilters, nowMs),
    [data.orders, data.vendors, data.accounts, fullFilters, nowMs],
  );
  const tabCounts = useMemo(() => getTabCounts(scopedForTabs), [scopedForTabs]);
  const selectedOrder = selectedId ? data.orders.find((o) => o.id === selectedId) ?? null : null;

  const paymentMethods = useMemo(
    () => Array.from(new Set(data.orders.map((o) => o.payment_method))).toSorted(),
    [data.orders],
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

  const columns = buildOrderColumns({
    customerName,
    vendorName,
    riderName,
    onQuickView: (order) => setSelectedId(order.id),
    onFullDetails: (order) => void navigate({ to: "/dashboard/orders/$id", params: { id: order.id } }),
    onAdvance: (order, next) => setStatusTarget({ order, next }),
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
        description={`Manage and monitor all marketplace orders · ${data.orders.length.toLocaleString()} total · Updated ${new Date(lastUpdatedIso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`}
        actions={
          <>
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

      <DataTable
        rows={filteredOrders}
        columns={columns}
        viewKey="orders"
        getId={(o) => o.id}
        loading={refresh.isPending || bulkPending}
        caption="Platform orders table"
        emptyTitle={data.orders.length === 0 ? "No orders yet" : "No orders match these filters"}
        emptyText={
          data.orders.length === 0
            ? "Orders placed on the marketplace will appear here."
            : "Try adjusting your search, date range, or status filters."
        }
        {...(data.orders.length > 0 ? { onClearFilters: clearFilters } : {})}
        onRowClick={(order) => setSelectedId(order.id)}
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

      {selectedOrder && (
        <OrderQuickViewDrawer
          order={selectedOrder}
          data={data}
          onClose={() => setSelectedId(null)}
          onAdvanceStatus={(next) => setStatusTarget({ order: selectedOrder, next })}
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
          subjectLabel={cancelTarget[0] ? orderNumber(cancelTarget[0].id) : "order"}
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
          onConfirm={(riderId, reason) =>
            mutation.mutate(
              { resource: "delivery", action: "assign", id: assignTarget.id, value: riderId, payload: { reason } },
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
          orderLabel={orderNumber(noteTarget.id)}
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
              ? `Approve receipt for ${orderNumber(receiptDecision.order.id)}?`
              : `Reject receipt for ${orderNumber(receiptDecision.order.id)}?`
          }
          description="Updates local demo payment verification status only. No live bank or payment provider is contacted."
          confirmLabel={receiptDecision.approve ? "Approve demo receipt" : "Reject demo receipt"}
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
