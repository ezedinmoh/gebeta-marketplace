"use client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@/lib/navigation";
import { useState } from "react";
import { ArrowLeft, Phone, MapPin, CheckCircle2, ArrowRight, Send } from "lucide-react";
import { dashboardQuery } from "@/services/dashboard/repository";
import type { Resource } from "@/services/dashboard/types";
import { Panel, OrderBadge, OrderList, Badge, DemoBadge, Empty } from "./shared";
import { displayOrderNumber, trackingSteps, trackingStage } from "@/lib/order-status";
import { formatPrice } from "@/lib/catalog";
import { useDashboardMutation } from "./hooks";
import { ActionForm } from "./forms";
import { can } from "@/services/dashboard/policy";
import { LiveDeliveryMap } from "@/components/tracking/live-delivery-map";
import { SuperAdminOrderDetailPage } from "./super-admin/order-detail-page";
import { SuperAdminBusinessDetailPage } from "./super-admin/business-detail-page";
import { BusinessOwnerBusinessPage } from "./business-owner-business-page";
import { BusinessOwnerOrderDetailPage } from "./business-owner-order-detail";
import { SuperAdminProductDetailPage } from "./super-admin/catalog-detail-page";
import { SuperAdminCustomerDetailPage } from "./super-admin/customers-detail-page";
export function DetailPage({ resource, id }: { resource: Resource; id: string }) {
  const { data } = useSuspenseQuery(dashboardQuery(resource));
  const role = data.role!;
  const mutation = useDashboardMutation();
  const [message, setMessage] = useState("");
  const [refund, setRefund] = useState(false);
  const order = data.orders.find((o) => o.id === id);
  const shop = data.vendors.find((v) => v.id === id);
  const product = data.products.find((p) => p.id === id);
  const customer = data.accounts.find((a) => a.id === id);
  const ticket = data.supportTickets.find((t) => t.id === id);
  if (resource === "orders" && order && role === "super_admin") {
    return <SuperAdminOrderDetailPage order={order} data={data} />;
  }
  if (resource === "orders" && order && role === "seller") {
    return <BusinessOwnerOrderDetailPage order={order} data={data} />;
  }
  if (resource === "orders" && order) {
    const shop = data.vendors.find((v) => v.id === order.shop_id);
    const active = ["ready", "picked_up"].includes(order.status);
    const contact = role !== "delivery" || active;
    const res = role === "delivery" ? "deliveries" : "orders";
    const next =
      role === "delivery"
        ? order.status === "ready"
          ? "picked_up"
          : order.status === "picked_up"
            ? "delivered"
            : null
        : order.status === "placed"
          ? "accepted"
          : order.status === "accepted"
            ? "ready"
            : null;
    return (
      <>
        <Link
          className="gd-back-link"
          to={role === "delivery" ? "/dashboard/deliveries" : "/dashboard/orders"}
        >
          <ArrowLeft size={17} />
          All orders
        </Link>
        <div className="gd-page-heading">
          <div>
            <h1>{displayOrderNumber(order)}</h1>
            <p>
              {new Date(order.created_at).toLocaleString()} · {shop?.name}
            </p>
          </div>
          <div className="gd-heading-tools">
            <OrderBadge order={order} />
            {order.demo && <DemoBadge />}
          </div>
        </div>
        <div className="gd-widget-grid">
          <div>
            <Panel title="Order items">
              {order.items.map((i, index) => (
                <div className="gd-record-row" key={`${i.productId}-${index}`}>
                  <img
                    className="gd-thumb"
                    src={data.products.find((p) => p.id === i.productId)?.image ?? shop?.cover}
                    alt=""
                  />
                  <div>
                    <strong>{i.name}</strong>
                    <small>
                      {i.size} · quantity {i.quantity}
                    </small>
                  </div>
                  <b>{formatPrice(i.quantity * i.unitPrice)}</b>
                </div>
              ))}
              <div className="gd-record-row">
                <span>Subtotal</span>
                <b>{formatPrice(order.subtotal)}</b>
              </div>
              <div className="gd-record-row">
                <span>Delivery</span>
                <b>{formatPrice(order.delivery_fee)}</b>
              </div>
              <div className="gd-record-row">
                <strong>Total</strong>
                <b>{formatPrice(order.subtotal + order.delivery_fee)}</b>
              </div>
            </Panel>
            <Panel title="Customer & delivery">
              {contact ? (
                <>
                  <h3>
                    {order.demo
                      ? "Demo Customer"
                      : (order.checkout?.name ??
                        data.accounts.find((a) => a.id === order.customer_id)?.name ??
                        "Guest customer")}
                  </h3>
                  <p className="gd-contact-line">
                    <MapPin size={17} />
                    {order.address}
                  </p>
                  {order.checkout?.phone && (
                    <a className="gd-secondary" href={`tel:${order.checkout.phone}`}>
                      <Phone size={17} />
                      Call customer
                    </a>
                  )}
                </>
              ) : (
                <p className="gd-muted">
                  Customer contact is only available for an active delivery.
                </p>
              )}
              <p className="gd-muted">
                {order.zone} · {order.delivery_minutes} min estimate
              </p>
              {active && (
                <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--gd-line, #e8e0ea)" }}>
                  <LiveDeliveryMap
                    destination={
                      order.checkout?.location
                        ? {
                            lat: order.checkout.location.lat,
                            lng: order.checkout.location.lng,
                            address: order.address,
                          }
                        : { lat: 9.0108, lng: 38.78, address: order.address }
                    }
                    height="260px"
                  />
                </div>
              )}
            </Panel>
          </div>
          <div>
            <Panel title="Order timeline">
              <div className="gd-timeline">
                {trackingSteps.map((s, i) => (
                  <div className={i <= trackingStage(order) ? "done" : ""} key={s}>
                    <span>
                      <CheckCircle2 size={18} />
                    </span>
                    <div>
                      <strong>{s}</strong>
                      <small>{i <= trackingStage(order) ? "Reached" : "Upcoming"}</small>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel title="Payment & notes">
              <p>{order.payment_method}</p>
              <Badge status={order.checkout?.paymentStatus ?? "Pending"} />
              {order.issue && <p className="gd-alert">{order.issue}</p>}
              <p className="gd-muted">{order.adminNote || "No internal notes."}</p>
              {can(role, "update", res) && (
                <form
                  className="gd-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    mutation.mutate({ resource: res, action: "update", id: order.id, message });
                  }}
                >
                  <label>
                    Internal note
                    <textarea
                      minLength={2}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </label>
                  <button className="gd-secondary">Save note</button>
                </form>
              )}
              {can(role, "refund", "finance") && (
                <button className="gd-secondary gd-full" onClick={() => setRefund(true)}>
                  Request refund
                </button>
              )}
              {order.checkout?.paymentStatus === "PENDING_VERIFICATION" &&
                can(role, "review", "finance") && (
                  <div className="gd-card-actions">
                    <button
                      className="gd-secondary"
                      onClick={() =>
                        mutation.mutate({
                          resource: "finance",
                          action: "review",
                          id: order.id,
                          value: "approve",
                        })
                      }
                    >
                      Approve receipt
                    </button>
                    <button
                      className="gd-text-btn"
                      onClick={() =>
                        mutation.mutate({
                          resource: "finance",
                          action: "review",
                          id: order.id,
                          value: "reject",
                        })
                      }
                    >
                      Reject receipt
                    </button>
                  </div>
                )}
            </Panel>
          </div>
        </div>
        {can(role, "update", res) && (
          <div className="gd-sticky-actions">
            {next && (
              <button
                className="gd-primary"
                disabled={mutation.isPending}
                onClick={() =>
                  mutation.mutate({ resource: res, action: "update", id: order.id, status: next })
                }
              >
                {next === "accepted"
                  ? "Accept order"
                  : next === "ready"
                    ? "Ready for pickup"
                    : next === "picked_up"
                      ? "Picked up"
                      : "Delivered"}
                <ArrowRight size={18} />
              </button>
            )}
            {role !== "delivery" &&
              !["delivered", "cancelled"].includes(order.status) &&
              (order.status === "placed" || ["super_admin", "manager"].includes(role)) && (
                <button
                  className="gd-secondary"
                  onClick={() =>
                    mutation.mutate({
                      resource: "orders",
                      action: "update",
                      id: order.id,
                      status: "cancelled",
                    })
                  }
                >
                  Cancel order
                </button>
              )}
          </div>
        )}
        {refund && (
          <ActionForm kind="refund" data={data} id={order.id} onClose={() => setRefund(false)} />
        )}
      </>
    );
  }
  if (resource === "businesses" && shop) {
    if (role === "super_admin") {
      return <SuperAdminBusinessDetailPage vendor={shop} data={data} />;
    }
    if (role === "seller") {
      return <BusinessOwnerBusinessPage data={data} initialVendorId={shop.id} />;
    }
    return (
      <>
        <Link className="gd-back-link" to="/dashboard/businesses">
          <ArrowLeft size={17} />
          All businesses
        </Link>
        <div className="gd-page-heading">
          <h1>{shop.name}</h1>
          <Badge status={shop.status ?? "active"} />
        </div>
        <div className="gd-business-detail-banner">
          <img src={shop.cover} alt={shop.name} />
          <div>
            <h2>
              {shop.name} {shop.verified && "✓"}
            </h2>
            <p>{shop.description}</p>
            <p>
              {shop.location} · {shop.hours}
            </p>
            <Badge status={shop.isOpen ? "Open" : "Closed"} />
            {can(role, "update", "businesses") && (
              <button
                className="gd-secondary"
                onClick={() =>
                  mutation.mutate({
                    resource: "businesses",
                    action: "update",
                    id: shop.id,
                    value: "open",
                  })
                }
              >
                {shop.isOpen ? "Close business" : "Open business"}
              </button>
            )}
          </div>
        </div>
        <Panel title="Business orders">
          <OrderList
            data={data}
            orders={data.orders.filter((o) => o.shop_id === shop.id)}
            limit={20}
          />
        </Panel>
        <Panel title="Menu">
          {data.products
            .filter((p) => p.vendorId === shop.id)
            .map((p) => (
              <Link
                className="gd-record-row"
                to="/dashboard/products/$id"
                params={{ id: p.id }}
                key={p.id}
              >
                <img className="gd-thumb" src={p.image} alt="" />
                <strong>{p.name}</strong>
                <b>{formatPrice(p.price)}</b>
                <Badge status={p.available ? "Available" : "Hidden"} />
              </Link>
            ))}
        </Panel>
      </>
    );
  }
  if (resource === "products" && product) {
    if (role === "super_admin") {
      return <SuperAdminProductDetailPage product={product} data={data} />;
    }
    return (
      <>
        <Link className="gd-back-link" to="/dashboard/products">
          <ArrowLeft size={17} />
          All products
        </Link>
        <div className="gd-page-heading">
          <h1>{product.name}</h1>
          <Badge status={product.available ? "Available" : "Hidden"} />
        </div>
        <div className="gd-widget-grid">
          <Panel title="Product details">
            <img className="gd-product-detail-image" src={product.image} alt={product.name} />
            <h2>{product.name}</h2>
            <p>{product.description}</p>
            <strong>{formatPrice(product.price)}</strong>
            <p className="gd-muted">
              {product.category} · {data.vendors.find((v) => v.id === product.vendorId)?.name}
            </p>
            {can(role, "update", "products") && (
              <button
                className="gd-primary gd-full"
                onClick={() =>
                  mutation.mutate({ resource: "products", action: "update", id: product.id })
                }
              >
                {product.available ? "Hide product" : "Make available"}
              </button>
            )}
          </Panel>
          <Panel title="Product performance">
            <h2>{product.sold} catalog sales</h2>
            <p>
              ★ {product.rating} · {product.reviews} reviews
            </p>
            <p className="gd-muted">
              Catalog statistics from the existing customer app, not live analytics.
            </p>
          </Panel>
        </div>
      </>
    );
  }
  if (resource === "customers" && customer) {
    if (role === "super_admin") {
      return <SuperAdminCustomerDetailPage customer={customer} data={data} />;
    }
    return (
      <>
        <Link className="gd-back-link" to="/dashboard/customers">
          <ArrowLeft size={17} />
          All customers
        </Link>
        <div className="gd-page-heading">
          <h1>{customer.name}</h1>
          <Badge status={customer.status ?? "active"} />
        </div>
        <Panel title="Account details">
          <p>{customer.email || "Private contact information is not shared with businesses."}</p>
          <p>{customer.phone}</p>
          <p>Joined {new Date(customer.createdAt).toLocaleDateString()}</p>
        </Panel>
        <Panel title="Order history">
          <OrderList
            data={data}
            orders={data.orders.filter((o) => o.customer_id === customer.id)}
          />
        </Panel>
      </>
    );
  }
  if (resource === "support" && ticket)
    return (
      <>
        <Link className="gd-back-link" to="/dashboard/support">
          <ArrowLeft size={17} />
          All tickets
        </Link>
        <div className="gd-page-heading">
          <h1>{ticket.subject}</h1>
          <Badge status={ticket.status} />
        </div>
        <Panel title="Conversation">
          <div className="gd-thread">
            {ticket.messages.map((m) => (
              <div className={m.sender === data.account.name ? "own" : ""} key={m.id}>
                <strong>{m.sender}</strong>
                <p>{m.body}</p>
                <small>{new Date(m.date).toLocaleString()}</small>
              </div>
            ))}
          </div>
          <form
            className="gd-form"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate({ resource: "support", action: "update", id: ticket.id, message });
              setMessage("");
            }}
          >
            <label>
              Reply
              <textarea
                required
                minLength={1}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <button className="gd-primary" disabled={mutation.isPending}>
              <Send size={16} />
              Send reply
            </button>
          </form>
          {["super_admin", "manager"].includes(role) && (
            <button
              className="gd-secondary gd-full"
              onClick={() =>
                mutation.mutate({ resource: "support", action: "update", id: ticket.id })
              }
            >
              {ticket.status === "resolved" ? "Reopen ticket" : "Resolve ticket"}
            </button>
          )}
        </Panel>
      </>
    );
  return <Empty text="This record is unavailable or outside your account permissions." />;
}
