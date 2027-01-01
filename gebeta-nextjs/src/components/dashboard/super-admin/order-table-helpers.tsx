import { Bike, CheckCircle2, ExternalLink, Eye, Printer, XCircle } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { formatOrderDate, displayOrderNumber } from "@/lib/order-status";
import {
  canAssignRider,
  canCancelOrder,
  derivePaymentStatus,
  nextActionLabel,
  nextOrderStatus,
  orderGrandTotal,
  orderItemCount,
  orderSourceLabel,
  paymentReference,
  type DatePreset,
  type OrderFilters,
  type UnifiedOrderSummary,
} from "@/services/dashboard/order-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, OrderStatus } from "@/services/types";
import { ActionMenu } from "./controls";
import type { DataColumn } from "./data-table";
import { csvCell } from "./hooks";
import { RelativeTime, Status } from "./ui";

export function isDatePreset(value: string): value is DatePreset {
  return (
    value === "period" ||
    value === "today" ||
    value === "yesterday" ||
    value === "7d" ||
    value === "custom"
  );
}

export function downloadOrdersCsv(
  rows: Order[],
  vendorName: (id: string) => string,
  customerName: (order: Order) => string,
  riderName: (id: string | null) => string,
  filename: string,
) {
  const header = [
    "Order number",
    "Date",
    "Customer",
    "Business",
    "Items",
    "Payment method",
    "Payment status",
    "Payment ref",
    "Total ETB",
    "Rider",
    "Zone",
    "Order status",
  ];
  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((order) =>
      [
        displayOrderNumber(order),
        formatOrderDate(order.created_at),
        customerName(order),
        vendorName(order.shop_id),
        orderItemCount(order),
        order.payment_method,
        derivePaymentStatus(order),
        paymentReference(order),
        orderGrandTotal(order),
        riderName(order.rider_id),
        order.zone,
        order.status,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${rows.length} ${rows.length === 1 ? "order" : "orders"} (demo CSV)`);
}

export function OrderFilterPanel({
  data,
  filters,
  days,
  paymentMethods,
  onChange,
}: {
  data: DashboardData;
  filters: Omit<OrderFilters, "periodDays">;
  days: number;
  paymentMethods: string[];
  onChange: <K extends keyof Omit<OrderFilters, "periodDays">>(
    key: K,
    value: Omit<OrderFilters, "periodDays">[K],
  ) => void;
}) {
  return (
    <section className="gd-sa-filter-panel" aria-label="Advanced order filters">
      <div className="gd-sa-form-grid">
        <label>
          Payment status
          <select
            value={filters.paymentStatus}
            onChange={(e) => onChange("paymentStatus", e.target.value)}
          >
            <option value="all">All payment statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PENDING_VERIFICATION">Receipt review</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label>
          Payment method
          <select
            value={filters.paymentMethod}
            onChange={(e) => onChange("paymentMethod", e.target.value)}
          >
            <option value="all">All methods</option>
            {paymentMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </label>
        <label>
          Business
          <select
            value={filters.businessId}
            onChange={(e) => onChange("businessId", e.target.value)}
          >
            <option value="all">All businesses</option>
            {data.vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Delivery zone
          <select value={filters.zone} onChange={(e) => onChange("zone", e.target.value)}>
            <option value="all">All zones</option>
            {data.zones.map((zone) => (
              <option key={zone.id} value={zone.name}>
                {zone.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rider
          <select
            value={filters.riderFilter}
            onChange={(e) => onChange("riderFilter", e.target.value)}
          >
            <option value="all">All riders</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
            {data.riders.map((rider) => (
              <option key={rider.id} value={rider.id}>
                {rider.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date range
          <select
            value={filters.datePreset}
            onChange={(e) => {
              if (isDatePreset(e.target.value)) onChange("datePreset", e.target.value);
            }}
          >
            <option value="period">Global period ({days}d)</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 days</option>
            <option value="custom">Custom range</option>
          </select>
        </label>
        {filters.datePreset === "custom" && (
          <>
            <label>
              From
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => onChange("dateFrom", e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                min={filters.dateFrom || undefined}
                value={filters.dateTo}
                onChange={(e) => onChange("dateTo", e.target.value)}
              />
            </label>
          </>
        )}
      </div>
    </section>
  );
}

export function buildOrderColumns({
  customerName,
  vendorName,
  riderName,
  onQuickView,
  onFullDetails,
  onAdvance,
  onAssign,
  onReceipt,
  onCancel,
}: {
  customerName: (order: Order) => string;
  vendorName: (id: string) => string;
  riderName: (id: string | null) => string;
  onQuickView: (order: Order) => void;
  onFullDetails: (order: Order) => void;
  onAdvance: (order: Order, next: OrderStatus) => void;
  onAssign: (order: Order) => void;
  onReceipt: (order: Order) => void;
  onCancel: (order: Order) => void;
}): DataColumn<Order>[] {
  return [
    {
      id: "order",
      label: "Order",
      sortValue: (o) => o.id,
      exportValue: (o) => displayOrderNumber(o),
      render: (o) => (
        <>
          <strong>{displayOrderNumber(o)}</strong>
          <small>{orderSourceLabel(o)}</small>
        </>
      ),
    },
    {
      id: "date",
      label: "Date / time",
      sortValue: (o) => o.created_at,
      exportValue: (o) => formatOrderDate(o.created_at),
      render: (o) => (
        <>
          <span>{formatOrderDate(o.created_at)}</span>
          <small><RelativeTime date={o.created_at} /></small>
        </>
      ),
    },
    {
      id: "customer",
      label: "Customer",
      sortValue: customerName,
      exportValue: customerName,
      render: (o) => (
        <>
          <strong>{customerName(o)}</strong>
          <small>{o.checkout?.phone ?? o.zone}</small>
        </>
      ),
    },
    {
      id: "business",
      label: "Business",
      sortValue: (o) => vendorName(o.shop_id),
      exportValue: (o) => {
        const u = o as Partial<UnifiedOrderSummary>;
        if (u.sellerShopIds && u.sellerShopIds.length > 1) {
          return u.sellerShopIds.map((id) => vendorName(id)).join(", ");
        }
        return vendorName(o.shop_id);
      },
      render: (o) => {
        const u = o as Partial<UnifiedOrderSummary>;
        if (u.sellerShopIds && u.sellerShopIds.length > 1) {
          const names = u.sellerShopIds.map((id) => vendorName(id));
          return (
            <>
              <span>{names[0]}</span>
              <small>+{names.length - 1} more {names.length - 1 === 1 ? "store" : "stores"}</small>
            </>
          );
        }
        return vendorName(o.shop_id);
      },
    },
    {
      id: "items",
      label: "Items",
      align: "right",
      sortValue: orderItemCount,
      exportValue: orderItemCount,
      render: (o) => orderItemCount(o),
    },
    {
      id: "paymentMethod",
      label: "Method",
      sortValue: (o) => o.payment_method,
      exportValue: (o) => o.payment_method,
      render: (o) => o.payment_method,
    },
    {
      id: "paymentStatus",
      label: "Payment",
      sortValue: derivePaymentStatus,
      exportValue: derivePaymentStatus,
      render: (o) => <Status value={derivePaymentStatus(o)} domain="payment" />,
    },
    {
      id: "total",
      label: "Total",
      align: "right",
      sortValue: orderGrandTotal,
      exportValue: orderGrandTotal,
      render: (o) => <strong>{formatPrice(orderGrandTotal(o))}</strong>,
    },
    {
      id: "rider",
      label: "Rider",
      sortValue: (o) => riderName(o.rider_id),
      exportValue: (o) => riderName(o.rider_id),
      render: (o) => riderName(o.rider_id),
    },
    {
      id: "status",
      label: "Order status",
      sortValue: (o) => o.status,
      exportValue: (o) => o.status,
      render: (o) => <Status value={o.status} domain="order" />,
    },
    {
      id: "actions",
      label: "Actions",
      align: "center",
      render: (o) => {
        const next = nextOrderStatus(o.status);
        const label = nextActionLabel(o.status);
        return (
          <ActionMenu
            label={`Actions for ${displayOrderNumber(o)}`}
            items={[
              { id: "view", label: "View details", icon: Eye, onSelect: () => onQuickView(o) },
              {
                id: "full",
                label: "Open full details",
                icon: ExternalLink,
                onSelect: () => onFullDetails(o),
              },
              {
                id: "advance",
                label: label ?? "Accept order",
                icon: CheckCircle2,
                hidden: !next,
                onSelect: () => next && onAdvance(o, next),
              },
              {
                id: "assign",
                label: o.rider_id ? "Reassign rider" : "Assign rider",
                icon: Bike,
                hidden: !canAssignRider(o),
                onSelect: () => onAssign(o),
              },
              { id: "receipt", label: "Print receipt", icon: Printer, onSelect: () => onReceipt(o) },
              {
                id: "cancel",
                label: "Cancel order",
                icon: XCircle,
                destructive: true,
                dividerBefore: true,
                hidden: !canCancelOrder(o),
                onSelect: () => onCancel(o),
              },
            ]}
          />
        );
      },
    },
  ];
}
