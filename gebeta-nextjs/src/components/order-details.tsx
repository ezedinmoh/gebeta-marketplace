"use client";
import { ReceiptView } from "./receipt-view";
import { useState} from "react";

import { Link, useNavigate } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bike,
  Check,
  Heart,
  MapPin,
  RotateCw,
  Share2,
  ShieldCheck,
  Star,
  Store,
  } from "lucide-react";



import { SafeImage } from "./safe-image";
import { useAccount } from "./account-store";
import { useShopping } from "./shopping-store";
import { formatPrice } from "@/lib/catalog";
import { reorderItems } from "@/lib/profile";
import { unitPrice, type CartItem } from "@/lib/juices";
import {
  formatOrderDate,
  displayOrderNumber,
  orderNumber,
  statusBadge,
  trackingStage,
  } from "@/lib/order-status";
import { getVisibleOrder, rateOrder} from "@/services/checkout-service";
import { getAppData } from "@/services/app-store";
import { transferProviders } from "@/services/checkout-config";
import type { Order } from "@/services/types";

import { useOrderUpdates, PageFrame, OrderStateMessage, paymentLabels, toneIcons } from "./order-tracking";
export function OrderDetails({ id }: { id: string }) {
  const account = useAccount();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { setCart } = useShopping();
  useOrderUpdates();
  const query = useQuery({
    queryKey: ["local-orders", account.user?.id, id],
    queryFn: () => getVisibleOrder(id),
    enabled: account.ready,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(false);
  const [shared, setShared] = useState("");

  const order = query.data;
  const data = getAppData();
  const stage = order ? trackingStage(order) : 0;
  const provider = transferProviders.find((item) => item.id === order?.checkout?.provider);
  const storeName = data.vendors.find((vendor) => vendor.id === order?.shop_id)?.name ?? "Local store";

  async function rate(value: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await rateOrder(id, value);
      await qc.invalidateQueries({ queryKey: ["local-orders"] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your rating could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function share(current: Order) {
    const text = `Gebeta order ${displayOrderNumber(current)}`;
    const url = `${window.location.origin}/track?id=${encodeURIComponent(displayOrderNumber(current).slice(1))}`;
    try {
      if (navigator.share) await navigator.share({ title: text, text, url });
      else {
        await navigator.clipboard.writeText(`${text} — ${url}`);
        setShared("Tracking link copied");
        window.setTimeout(() => setShared(""), 2000);
      }
    } catch {
      /* Sharing was dismissed. */
    }
  }

  function orderAgain(current: Order) {
    const lines: CartItem[] = [];
    for (const item of current.items) {
      const product = data.products.find((entry) => entry.id === item.productId && entry.available !== false);
      if (product) lines.push({ juice: product, size: item.size, quantity: item.quantity, unitPrice: unitPrice(product, item.size) });
    }
    if (!lines.length) {
      setError("These items are no longer on the menu.");
      return;
    }
    setCart((cart) => reorderItems(current, data.products, cart));
    void navigate({ to: "/cart" });
  }

  const headline =
    stage === 4
      ? { title: "Order Delivered!", sub: "Thanks for choosing Gebeta" }
      : stage === -1
        ? { title: "Order Cancelled", sub: "This order was cancelled by the store." }
        : stage === 3
          ? { title: "On the Way", sub: "Your delivery partner is heading to you." }
          : stage === 2
            ? { title: "Partner Assigned", sub: "A delivery partner will collect your order." }
            : stage === 1
              ? { title: "Preparing Your Order", sub: `${storeName} is getting it ready.` }
              : { title: "Order Placed", sub: `Waiting for ${storeName} to confirm.` };
  const HeadIcon = order ? toneIcons[statusBadge(order).tone] : Check;

  return (
    <PageFrame
      title="Order Details"
      back={
        <Link to="/orders" className="journey-icon" aria-label="Back to order history">
          <ArrowLeft size={23} />
        </Link>
      }
      action={
        order ? (
          <button className="journey-icon" aria-label="Share order" onClick={() => void share(order)}>
            <Share2 size={21} />
          </button>
        ) : undefined
      }
    >
      <OrderStateMessage
        pending={query.isPending}
        error={Boolean(query.error)}
        retry={() => void query.refetch()}
        missing={!query.isPending && !query.error && !order}
      />
      {order && (
        <>
          <section className={`ot-result ot-tone-${statusBadge(order).tone}`}>
            <div className="ot-result-mark">
              {stage === 4 && (
                <span className="ot-confetti" aria-hidden="true">
                  {Array.from({ length: 8 }, (_, index) => (
                    <i key={index} />
                  ))}
                </span>
              )}
              <HeadIcon size={38} strokeWidth={2.8} />
            </div>
            <h2>{headline.title}</h2>
            <p>
              {headline.sub}
              {stage === 4 && <Heart size={15} fill="currentColor" aria-hidden="true" />}
            </p>
            {shared && <small role="status">{shared}</small>}
          </section>

          <section className="ot-card ot-order-id">
            <strong>Order {displayOrderNumber(order)}</strong>
            <small>{formatOrderDate(order.created_at)}</small>
          </section>

          <section className="ot-card ot-address">
            <MapPin size={22} aria-hidden="true" />
            <div>
              <strong>{stage === 4 ? "Delivered to" : "Delivering to"}</strong>
              <span>{order.address}</span>
              {order.checkout && (
                <small>
                  {order.checkout.name} · {order.checkout.phone}
                </small>
              )}
            </div>
            <Link to="/orders/$id/live" params={{ id: order.id }}>
              {stage >= 0 && stage < 4 ? "Track Live" : "View Map"}
            </Link>
          </section>

          <h2 className="ot-section-title">Your Order</h2>
          <section className="ot-card ot-items">
            <small className="ot-store">
              <Store size={13} />
              {storeName}
            </small>
            <ul>
              {order.items.map((item) => (
                <li key={item.productId + item.size}>
                  <SafeImage src={data.products.find((product) => product.id === item.productId)?.image} alt="" width={52} height={52} loading="lazy" />
                  <span>{item.name}</span>
                  <em>x{item.quantity}</em>
                  <b>{formatPrice(item.quantity * item.unitPrice)}</b>
                </li>
              ))}
            </ul>
            <dl>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatPrice(order.subtotal)}</dd>
              </div>
              <div>
                <dt>Delivery Fee</dt>
                <dd>{formatPrice(order.delivery_fee)}</dd>
              </div>
              <div className="ot-total">
                <dt>Total</dt>
                <dd>{formatPrice(order.subtotal + order.delivery_fee)}</dd>
              </div>
            </dl>
          </section>

          <section className="ot-card ot-payment" role="status">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>
                {order.payment_method}
                {provider ? ` · ${provider.name}` : ""}
              </strong>
              <span>{order.checkout ? paymentLabels[order.checkout.paymentStatus] : "Payment status unavailable"}</span>
            </div>
            {order.checkout?.receipt && (
              <details>
                <summary>View receipt</summary>
                <ReceiptView className="review-receipt" receipt={order.checkout.receipt} alt="Submitted payment receipt" />
              </details>
            )}
          </section>

          {error && (
            <p className="journey-error" role="alert">
              {error}
            </p>
          )}

          <div className="ot-actions">
            {stage >= 0 && stage < 4 && (
              <Link className="ot-primary" to="/orders/$id/live" params={{ id: order.id }}>
                <Bike size={19} />
                Track Live Order
              </Link>
            )}
            {stage === 4 && order.checkout && (
              <>
                <button className="ot-outline" aria-expanded={rating || Boolean(order.checkout.rating)} onClick={() => setRating(true)}>
                  <Star size={19} />
                  Rate Your Order
                </button>
                {(rating || order.checkout.rating) && (
                  <div className="ot-rating">
                    <div className="rating-buttons">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          aria-label={`Rate ${value} star${value > 1 ? "s" : ""}`}
                          aria-pressed={order.checkout?.rating === value}
                          disabled={busy}
                          onClick={() => void rate(value)}
                        >
                          <Star size={27} fill={(order.checkout?.rating ?? 0) >= value ? "currentColor" : "none"} />
                        </button>
                      ))}
                    </div>
                    {order.checkout.rating && <p role="status">Your {order.checkout.rating}-star rating is saved.</p>}
                  </div>
                )}
              </>
            )}
            {(stage === 4 || stage === -1) && (
              <button className="ot-primary" onClick={() => orderAgain(order)}>
                <RotateCw size={18} />
                Order Again
              </button>
            )}
          </div>
        </>
      )}
    </PageFrame>
  );
}

