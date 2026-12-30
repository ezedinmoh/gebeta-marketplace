"use client";
import { Link } from "@/lib/navigation";
import { ArrowUpRight, ChevronRight, Package, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import type { Order } from "@/services/types";
import { statusBadge, orderNumber } from "@/lib/order-status";
import { formatPrice } from "@/lib/catalog";
import type { DashboardData } from "@/services/dashboard/repository";
export function Badge({ status }: { status: string }) {
  return (
    <span className={`gd-badge gd-status-${status.toLowerCase().replaceAll(" ", "_")}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}
export function OrderBadge({ order }: { order: Order }) {
  const b = statusBadge(order);
  return <span className={`gd-badge gd-tone-${b.tone}`}>{b.label}</span>;
}
export function DemoBadge() {
  return <span className="gd-demo">Demo data</span>;
}
export function Panel({
  title,
  children,
  action,
  className = "",
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`gd-panel ${className}`}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
export function Empty({ text = "No records match your search." }: { text?: string }) {
  return (
    <div className="gd-empty">
      <SearchX size={34} />
      <h3>Nothing here yet</h3>
      <p>{text}</p>
    </div>
  );
}
export function OrderList({
  orders,
  data,
  limit,
  compact = false,
}: {
  orders: Order[];
  data: DashboardData;
  limit?: number;
  compact?: boolean;
}) {
  return (
    <div className={`gd-order-list ${compact ? "gd-order-list-compact" : ""}`}>
      <div className="gd-table-head">
        <span>Order / Customer</span>
        <span>Business</span>
        <span>Amount</span>
        <span>Status</span>
        <span />
      </div>
      {orders.slice(0, limit ?? orders.length).map((o) => {
        const shop = data.vendors.find((v) => v.id === o.shop_id);
        const customer = data.accounts.find((a) => a.id === o.customer_id);
        return (
          <Link
            className="gd-order-row"
            key={o.id}
            to="/dashboard/orders/$id"
            params={{ id: o.id }}
          >
            <div className="gd-row-main">
              {shop?.cover ? <img src={shop.cover} alt="" /> : <Package size={24} />}
              <div>
                <strong>{orderNumber(o.id)}</strong>
                <small>
                  {o.demo
                    ? "Demo Customer"
                    : (o.checkout?.name ?? customer?.name ?? "Guest customer")}{" "}
                  {o.demo && <DemoBadge />}
                </small>
              </div>
            </div>
            <span className="gd-shop-cell">
              {shop?.name}
              <small>
                {new Date(o.created_at).toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                })}
              </small>
            </span>
            <strong className="gd-price">{formatPrice(o.subtotal + o.delivery_fee)}</strong>
            <OrderBadge order={o} />
            <ChevronRight size={17} />
          </Link>
        );
      })}
      {!orders.length && <Empty />}
    </div>
  );
}
export function Stat({
  label,
  value,
  icon: Icon,
  tone = "plum",
  to,
  delta,
}: {
  label: string;
  value: string;
  icon: typeof ArrowUpRight;
  tone?: string;
  to:
    | "/dashboard/orders"
    | "/dashboard/businesses"
    | "/dashboard/customers"
    | "/dashboard/finance"
    | "/dashboard/delivery"
    | "/dashboard/deliveries"
    | "/dashboard/earnings"
    | "/dashboard/products";
  delta?: string;
}) {
  return (
    <Link to={to} className={`gd-stat gd-family-${tone}`}>
      <div className="gd-stat-top">
        <span className="gd-stat-icon">
          <Icon size={21} />
        </span>
        <ChevronRight size={17} />
      </div>
      <strong>{value}</strong>
      <span>{label}</span>
      {delta && (
        <small>
          <ArrowUpRight size={13} />
          {delta}
        </small>
      )}
      <svg className="gd-spark" viewBox="0 0 100 35" aria-hidden="true">
        <path
          d="M1 29 L12 24 23 27 34 16 45 21 56 12 67 15 78 5 90 8 99 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        />
      </svg>
    </Link>
  );
}
