"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Check, Clock, Copy, ShoppingBag, XCircle } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { visibleOrders } from "@/services/checkout-service";
import { getAppData } from "@/services/app-store";
import { transferProviders } from "@/services/checkout-config";
import { useAccount } from "./account-store";
import { GebetaLogo } from "./gebeta-logo";
import { MarketplaceShell } from "./marketplace";
import { SafeImage } from "./safe-image";
import { useOrderUpdates, StatusBadge } from "./order-tracking";
import { displayOrderNumber } from "@/lib/order-status";

export { orderNumber, displayOrderNumber } from "@/lib/order-status";

function confettiStyle(index: number): CSSProperties & Record<`--${string}`, string> {
  return { "--confetti-x": `${Math.cos(index * 2.4) * (90 + (index % 7) * 28)}px`, "--confetti-y": `${Math.sin(index * 2.4) * (80 + (index % 5) * 25)}px`, "--confetti-r": `${index * 47}deg`, "--confetti-delay": `${(index % 8) * 0.025}s` };
}

export function OrderPlaced({ id }: { id: string }) {
  const account = useAccount();
  useOrderUpdates();
  const query = useQuery({
    queryKey: ["local-orders", account.user?.id],
    queryFn: visibleOrders,
    enabled: account.ready,
  });
  const [celebrate, setCelebrate] = useState(false);
  const [copied, setCopied] = useState(false);
  const orders = query.data ?? [];
  const order = orders.find((item) => item.id === id || item.checkout_id === id);
  const related = order
    ? orders.filter((item) => item.request_id && item.request_id === order.request_id)
    : [];
  const group = related.length ? related : order ? [order] : [];
  const data = getAppData();
  const firstItem = order?.items[0];
  const firstProduct = data.products.find((product) => product.id === firstItem?.productId);
  const itemCount = group.reduce(
    (sum, item) => sum + item.items.reduce((inner, line) => inner + line.quantity, 0),
    0,
  );
  const lineCount = group.reduce((sum, item) => sum + item.items.length, 0);
  const total = group.reduce((sum, item) => sum + item.subtotal + item.delivery_fee, 0);
  const min = group.length ? Math.min(...group.map((item) => item.delivery_minutes)) : 0;
  const max = group.length ? Math.max(...group.map((item) => item.delivery_minutes)) + 10 : 0;
  const storeNames = group.map(
    (item) => data.vendors.find((vendor) => vendor.id === item.shop_id)?.name ?? "Local store",
  );
  const firstName =
    order?.checkout?.name.trim().split(" ")[0] || account.name.trim().split(" ")[0] || "there";
  const provider = transferProviders.find((item) => item.id === order?.checkout?.provider);
  const rawPaymentStatus = order?.checkout?.paymentStatus ?? "PENDING";
  const isPaid = rawPaymentStatus === "PAID";
  const isRejected = rawPaymentStatus === "REJECTED";
  const isAwaitingVerification = !isPaid && !isRejected;
  const paymentStatus = isPaid
    ? "Payment verified"
    : isRejected
      ? "Payment rejected · please contact support"
      : rawPaymentStatus === "PENDING_VERIFICATION"
        ? "Receipt received · awaiting admin verification"
        : "Payment pending verification";

  useEffect(() => {
    if (!order || !isPaid) return;
    const key = `gebeta.celebrate.${order.id}`;
    try {
      if (
        window.sessionStorage.getItem(key) === "1" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        setCelebrate(true);
        window.sessionStorage.removeItem(key);
      }
    } catch {
      /* Direct visits simply skip the one-time celebration. */
    }
  }, [order]);
  useEffect(() => {
    if (!celebrate) return;
    const timer = window.setTimeout(() => setCelebrate(false), 2600);
    return () => window.clearTimeout(timer);
  }, [celebrate]);

  async function copyOrder(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <MarketplaceShell footer={false} header={false}>
      <main className="order-placed-v3">
        <div className="order-placed-glow" aria-hidden="true" />
        <header>
          {order && <StatusBadge order={order}/>}
          <GebetaLogo variant="white" linked />
          <span>{isPaid ? "ORDER CONFIRMED" : isRejected ? "PAYMENT REJECTED" : "AWAITING VERIFICATION"}</span>
        </header>
        {query.isPending ? (
          <div className="order-placed-loading" role="status">
            Loading your saved order…
          </div>
        ) : query.error ? (
          <div className="order-placed-unavailable">
            <h1>Order could not load</h1>
            <button onClick={() => void query.refetch()}>Try again</button>
          </div>
        ) : !order ? (
          <div className="order-placed-unavailable">
            <ShoppingBag size={34} />
            <h1>Order not available</h1>
            <p>We couldn’t find this order in your order history.</p>
            <Link to="/orders">
              Your saved orders
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="order-placed-content">
            {celebrate && (
              <div className="order-confetti-v3" aria-hidden="true">
                {Array.from({ length: 54 }, (_, index) => (
                  <i
                    key={index}
                    style={confettiStyle(index)}
                  />
                ))}
              </div>
            )}
            <motion.div
              className="order-success-badge"
              style={
                isPaid
                  ? undefined
                  : isRejected
                    ? { background: "#dc2626", borderColor: "#991b1b" }
                    : { background: "#f59e0b", borderColor: "#b45309" }
              }
              initial={{ scale: 0.35, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 240, damping: 17 }}
            >
              {isPaid ? (
                <Check size={46} strokeWidth={2.6} />
              ) : isRejected ? (
                <XCircle size={46} strokeWidth={2.4} />
              ) : (
                <Clock size={46} strokeWidth={2.4} />
              )}
            </motion.div>
            <motion.div
              className="order-placed-title"
              initial={{ opacity: 0, scale: 0.94, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ delay: 0.12, duration: 0.45 }}
            >
              <span>
                {isPaid
                  ? "PAYMENT VERIFIED"
                  : isRejected
                    ? "VERIFICATION FAILED"
                    : "PAYMENT RECEIPT RECEIVED"}
              </span>
              <h1>
                {isPaid
                  ? "Order confirmed!"
                  : isRejected
                    ? "Payment rejected"
                    : isAwaitingVerification
                      ? "Receipt received!"
                      : "Order placed!"}
              </h1>
              <p>
                Thanks, {firstName}.{" "}
                {isPaid
                  ? group.length > 1
                    ? `Your order from ${group.length} stores is confirmed.`
                    : `${storeNames[0]} has your confirmed order.`
                  : isRejected
                    ? "Your payment receipt could not be verified. Please contact Gebeta support for assistance."
                    : "We received your payment receipt. Our admin team will verify your transfer and notify you as soon as possible."}
              </p>
            </motion.div>
            <motion.section
              className="order-id-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24 }}
            >
              <div className="order-id-row">
                <div>
                  <small>{group.length > 1 ? `UNIFIED ORDER · ${group.length} STORES` : "YOUR ORDER NUMBER"}</small>
                  <strong>Order {displayOrderNumber(order)}</strong>
                </div>
                <button
                  aria-label={`Copy order ${displayOrderNumber(order)}`}
                  onClick={() => void copyOrder(displayOrderNumber(order))}
                >
                  <Copy size={15} />
                  Copy
                </button>
              </div>
              {group.length > 1 && group.map((item, index) => (
                <div className="order-id-row" key={item.id}>
                  <div>
                    <small>{storeNames[index]}</small>
                    <strong>Shipment {index + 1} of {group.length}</strong>
                  </div>
                  <Link to="/orders/$id/live" params={{ id: item.id }}>
                    Track
                    <ArrowRight size={13} />
                  </Link>
                </div>
              ))}
              {copied && (
                <span className="copied-toast" role="status">
                  <Check size={13} />
                  Copied
                </span>
              )}
            </motion.section>
            <motion.div
              className="order-placed-grid"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.36, duration: 0.45 }}
            >
              <section className="order-frosted-card">
                <div className="order-items-summary">
                  {firstProduct && (
                    <SafeImage
                      src={firstProduct.image}
                      alt={firstItem?.name ?? "Order item"}
                      width={90}
                      height={90}
                    />
                  )}
                  <div>
                    <small>
                      {itemCount} ITEM{itemCount === 1 ? "" : "S"}
                    </small>
                    <strong>
                      {firstItem?.name}
                      {lineCount > 1 ? ` +${lineCount - 1} more` : ""}
                    </strong>
                    <span>{storeNames.join(" · ")}</span>
                  </div>
                  <b>{formatPrice(total)}</b>
                </div>
                <dl>
                  <div>
                    <dt>Payment</dt>
                    <dd>
                      {order.payment_method}
                      {provider ? ` · ${provider.name}` : ""}
                      <small>{paymentStatus}</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Delivery address</dt>
                    <dd>{order.address}</dd>
                  </div>
                  <div>
                    <dt>Estimated delivery</dt>
                    <dd>
                      {min}–{max} min<small>Estimated arrival window</small>
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="order-progress-preview">
                <span>WHAT HAPPENS NEXT</span>
                <ol>
                  {["Order Placed", "Preparing", "Partner Assigned", "On the Way", "Delivered"].map(
                    (step, index) => (
                      <li key={step} className={index === 0 ? "complete" : ""}>
                        <i>{index === 0 && <Check size={11} />}</i>
                        <span>{step}</span>
                      </li>
                    ),
                  )}
                </ol>
                <div className="order-preview-bar">
                  <i />
                </div>
                <p>
                  Your store will prepare the order. A delivery partner appears only after
                  assignment.
                </p>
              </section>
            </motion.div>
            <motion.div
              className="order-placed-actions"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.48 }}
            >
              <Link className="track-order-primary" to="/orders/$id/live" params={{ id: order.id }}>
                Track Live Order
                <ArrowRight size={18} />
              </Link>
              <div>
                <Link to="/">Back to Home</Link>
                <Link to="/orders/$id" params={{ id: order.id }}>View Order Details</Link>
                <Link to="/orders">Order history</Link>
              </div>
              <small>You can return to your orders at any time.</small>
            </motion.div>
          </div>
        )}
      </main>
    </MarketplaceShell>
  );
}
