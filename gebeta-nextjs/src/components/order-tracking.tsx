"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useNavigate } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bike,
  Check,
  ChevronRight,
  ChefHat,
  CircleX,
  Clock,
  Hash,
  Headphones,
  MessageSquareText,
  PackageSearch,
  Phone,
  ReceiptText,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { MarketplaceShell } from "./marketplace";
import { TrackingMap } from "./tracking-map";

import { SafeImage } from "./safe-image";
import { useAccount } from "./account-store";

import { formatPrice } from "@/lib/catalog";


import {
  formatOrderDate,
  formatStepTime,
  historyFilters,
  matchesHistoryFilter,
  minutesRemaining,
  orderNumber,
  statusBadge,
  stepTime,
  trackingStage,
  trackingSteps,
  type HistoryFilter,
  type StatusTone,
} from "@/lib/order-status";
import { getVisibleOrder, setTrackingStage, trackOrderByNumber, visibleOrders } from "@/services/checkout-service";
import { getAppData } from "@/services/app-store";

import type { Order } from "@/services/types";

export const paymentLabels = {
  PENDING: "Payment pending",
  PENDING_VERIFICATION: "Receipt submitted · waiting for store verification",
  PAID: "Payment verified",
  FAILED: "Payment unsuccessful",
  CANCELLED: "Payment cancelled",
  REJECTED: "Receipt rejected by the store",
};

const filterLabels: Record<HistoryFilter, string> = {
  all: "All",
  delivered: "Delivered",
  preparing: "Preparing",
  "on-the-way": "On the Way",
};

export const toneIcons: Record<StatusTone, typeof Check> = {
  placed: ReceiptText,
  preparing: ChefHat,
  assigned: UserRoundCheck,
  onway: Bike,
  delivered: Check,
  cancelled: CircleX,
};

export function useOrderUpdates() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ["local-orders"] });
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("gebeta:orders", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("gebeta:orders", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [qc]);
}

/** Re-renders twice a minute so arrival estimates stay current. */
function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => { if(!document.hidden)setNow(Date.now()); }, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function StatusBadge({ order }: { order: Pick<Order, "status" | "rider_id"> }) {
  const badge = statusBadge(order);
  const Icon = toneIcons[badge.tone];
  return (
    <span className={`ot-badge ot-tone-${badge.tone}`}>
      <Icon size={12} strokeWidth={2.6} />
      {badge.label}
    </span>
  );
}

export function PageFrame({ title, back, action, children }: { title: string; back: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <MarketplaceShell footer={false}>
      <div className="journey-page ot-page">
        <main className="journey-container ot-container">
          <header className="journey-header ot-header">
            {back}
            <h1>{title}</h1>
            {action ?? <span />}
          </header>
          <div className={`ot-content ot-content-${title.toLowerCase().replaceAll(" ", "-")}`}>{children}</div>
        </main>
      </div>
    </MarketplaceShell>
  );
}

function Timeline({
  order,
  now,
  onSelect,
  busy = false,
}: {
  onSelect?: (stage: number) => void;
  busy?: boolean;
  order: Pick<Order, "status" | "rider_id" | "created_at" | "status_times" | "delivery_minutes">;
  now: number;
}) {
  const stage = trackingStage(order);
  return (
    <ol className="ot-timeline" aria-label="Order progress">
      {trackingSteps.map((step, index) => {
        const done = stage === 4 || index < stage;
        const current = index === stage && stage !== 4;
        const time = formatStepTime(stepTime(order, index), now);
        const note = current ? (index === 3 ? `Arriving in ~ ${minutesRemaining(order, now)} min` : time || "In progress") : done ? time || "Complete" : "";
        return (
          <li key={step} className={done ? "is-done" : current ? "is-current" : ""} aria-current={current ? "step" : undefined}>
            {onSelect ? (
              <button type="button" aria-label={step} aria-pressed={index === stage} disabled={busy} onClick={() => onSelect(index)}>
                <i aria-hidden="true">{done && <Check size={12} strokeWidth={3} />}</i>
                <div>
                  <strong>{step}</strong>
                  {note && <small>{note}</small>}
                </div>
              </button>
            ) : (
              <>
                <i aria-hidden="true">{done && <Check size={12} strokeWidth={3} />}</i>
                <div>
                  <strong>{step}</strong>
                  {note && <small>{note}</small>}
                </div>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function OrderStateMessage({ pending, error, retry, missing }: { pending: boolean; error: boolean; retry: () => void; missing: boolean }) {
  if (pending) return <p role="status">Loading your order…</p>;
  if (error)
    return (
      <p role="alert" className="journey-error">
        Order could not load. <button onClick={retry}>Try again</button>
      </p>
    );
  if (missing)
    return (
      <section className="journey-card empty-journey">
        <h2>Order not available</h2>
        <p>We couldn’t find this order in your order history.</p>
        <Link className="journey-primary" to="/orders">
          View your orders
        </Link>
      </section>
    );
  return null;
}

/* ---------------------------------- Order history --------------------------------- */

export function OrderHistory({ filter }: { filter: HistoryFilter }) {
  const account = useAccount();
  useOrderUpdates();
  const query = useQuery({
    queryKey: ["local-orders", account.user?.id],
    queryFn: visibleOrders,
    enabled: account.ready,
  });
  const products = getAppData().products;
  const orders = (query.data ?? []).filter((order) => matchesHistoryFilter(order, filter));
  return (
    <PageFrame
      title="Order History"
      back={
        <Link to="/" className="journey-icon" aria-label="Back to marketplace">
          <ArrowLeft size={23} />
        </Link>
      }
      action={
        <Link to="/track" className="journey-icon" aria-label="Track any order">
          <PackageSearch size={22} />
        </Link>
      }
    >
      <nav className="ot-filters" aria-label="Filter orders">
        {historyFilters.map((item) => (
          <Link
            key={item}
            to="/orders"
            search={item === "all" ? {} : { filter: item }}
            className={item === filter ? "is-active" : ""}
            aria-current={item === filter ? "page" : undefined}
            replace
          >
            {filterLabels[item]}
          </Link>
        ))}
      </nav>
      {query.isPending ? (
        <p role="status">Loading your orders…</p>
      ) : query.error ? (
        <p className="journey-error" role="alert">
          Orders could not load. <button onClick={() => void query.refetch()}>Try again</button>
        </p>
      ) : !query.data.length ? (
        <section className="journey-card empty-journey">
          <h2>Your next favourite awaits.</h2>
          <p>No orders yet. Explore something delicious.</p>
          <Link className="journey-primary" to="/menu">
            Explore the menu
          </Link>
        </section>
      ) : !orders.length ? (
        <section className="journey-card empty-journey">
          <h2>No {filterLabels[filter].toLowerCase()} orders</h2>
          <p>Orders in this state will show up here.</p>
          <Link className="journey-secondary" to="/orders" replace>
            Show all orders
          </Link>
        </section>
      ) : (
        <ul className="ot-history">
          {orders.map((order) => {
            const first = order.items[0];
            const image = products.find((product) => product.id === first?.productId)?.image;
            return (
              <li key={order.id}>
                <Link to="/orders/$id" params={{ id: order.id }} aria-label={`Order ${orderNumber(order.id)}, ${statusBadge(order).label}`}>
                  <SafeImage src={image} alt="" width={84} height={84} loading="lazy" />
                  <div>
                    <strong>{orderNumber(order.id)}</strong>
                    <small>{formatOrderDate(order.created_at)}</small>
                    <StatusBadge order={order} />
                    <b>{formatPrice(order.subtotal + order.delivery_fee)}</b>
                  </div>
                  <ChevronRight size={20} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PageFrame>
  );
}

/** Kept for existing imports. */
export const SavedOrders = () => <OrderHistory filter="all" />;

/* ---------------------------------- Order details --------------------------------- */

export { OrderDetails } from "./order-details";

/* ---------------------------------- Live tracking --------------------------------- */

export function LiveTracking({ id }: { id: string }) {
  const account = useAccount();
  useOrderUpdates();
  const now = useNow();
  const query = useQuery({
    queryKey: ["local-orders", account.user?.id, id],
    queryFn: () => getVisibleOrder(id),
    enabled: account.ready,
    refetchInterval: 15_000,
  });
  const [support, setSupport] = useState(false);
  const [changing, setChanging] = useState(false);
  const [changeError, setChangeError] = useState("");
  const qc = useQueryClient();
  async function selectStage(stage: number) {
    if (changing) return;
    setChanging(true);
    setChangeError("");
    try {
      await setTrackingStage(id, stage);
      await qc.invalidateQueries({ queryKey: ["local-orders"] });
    } catch (cause) {
      setChangeError(cause instanceof Error ? cause.message : "The status could not be saved.");
    } finally {
      setChanging(false);
    }
  }
  const order = query.data;
  const data = getAppData();
  const rider = data.riders.find((item) => item.id === order?.rider_id);
  const storeName = data.vendors.find((vendor) => vendor.id === order?.shop_id)?.name ?? "Local store";
  const stage = order ? trackingStage(order) : 0;
  const unpaid = order?.checkout && order.checkout.paymentStatus !== "PAID";
  const window_ = order ? `${order.delivery_minutes}–${order.delivery_minutes + 10} min` : "";

  const banner = !order
    ? null
    : stage === -1
      ? { icon: CircleX, title: "This order was cancelled", sub: "Nothing is on its way for this order." }
      : stage === 4
        ? { icon: Check, title: "Your order has been delivered!", sub: formatStepTime(stepTime(order, 4), now) || "Enjoy your meal" }
        : stage === 3
          ? { icon: Clock, title: "Your order is on the way!", sub: `Arriving in about ${minutesRemaining(order, now)} min` }
          : stage === 2
            ? { icon: UserRoundCheck, title: "A delivery partner is assigned", sub: `${rider?.name ?? "Your partner"} is collecting your order` }
            : stage === 1
              ? { icon: ChefHat, title: "Your order is being prepared", sub: `Estimated delivery ${window_}` }
              : { icon: ReceiptText, title: "We’ve received your order", sub: `Waiting for ${storeName} to confirm` };

  return (
    <PageFrame
      title="Live Tracking"
      back={
        <Link to="/orders" className="journey-icon" aria-label="Back to order history">
          <ArrowLeft size={23} />
        </Link>
      }
      action={
        <button className="journey-icon" aria-label="Order support" aria-expanded={support} onClick={() => setSupport(!support)}>
          <Headphones size={23} />
        </button>
      }
    >
      {support && order && (
        <section className="ot-card ot-support" aria-label="Order support">
          <strong>Need help with this order?</strong>
          <p>
            Quote order {orderNumber(order.id)} when you contact {storeName} or Gebeta support.
          </p>
          {order.checkout && <p>We’ll reach you on {order.checkout.phone} if your partner needs directions.</p>}
        </section>
      )}
      <OrderStateMessage
        pending={query.isPending}
        error={Boolean(query.error)}
        retry={() => void query.refetch()}
        missing={!query.isPending && !query.error && !order}
      />
      {order && banner && (
        <div className={`ot-live ot-stage-${stage === -1 ? "cancelled" : stage}`}>
          <div className="ot-live-visual">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
              <div className="ot-scene" aria-hidden="true">
                <span className="ot-skyline" />
                <span className="ot-road" />
                <img
                  src={stage >= 2 ? "/assets/delivery-rider-illustration.webp" : "/assets/track-parcel.webp"}
                  alt=""
                  width={768}
                  height={768}
                  decoding="async"
                />
              </div>

              <section className="ot-banner" role="status">
                <span>
                  <banner.icon size={22} />
                </span>
                <div>
                  <strong>{banner.title}</strong>
                  <small>{banner.sub}</small>
                </div>
              </section>


            </motion.div>
          </AnimatePresence>
          {stage >= 0 && <TrackingMap order={order}/>}
          </div>
          <div className="ot-live-summary">
          {changeError && (
            <p className="journey-error" role="alert">
              {changeError}
            </p>
          )}
          <section className="ot-card ot-progress">
            {stage >= 2 && rider ? (
              <div className="ot-rider">
                <span className="ot-avatar" aria-hidden="true">
                  {rider.name
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <div>
                  <strong>{rider.name}</strong>
                  <small>Gebeta delivery partner</small>
                </div>
                <button aria-label="Call about this delivery" onClick={() => setSupport(true)}>
                  <Phone size={18} />
                </button>
                <button aria-label="Message about this delivery" onClick={() => setSupport(true)}>
                  <MessageSquareText size={18} />
                </button>
              </div>
            ) : stage >= 0 && stage < 4 ? (
              <div className="ot-rider is-waiting">
                <span className="ot-avatar" aria-hidden="true">
                  <Bike size={22} />
                </span>
                <div>
                  <strong>Delivery partner</strong>
                  <small>Appears here as soon as one is assigned.</small>
                </div>
              </div>
            ) : null}

            <div className={`ot-stage-pill ot-tone-${statusBadge(order).tone}`}>
              {(() => {
                const Icon = toneIcons[statusBadge(order).tone];
                return <Icon size={18} />;
              })()}
              {statusBadge(order).label}
            </div>

            {stage === -1 ? (
              <p className="ot-cancelled-note">Placed {formatOrderDate(order.created_at)}. Check your payment details with the store.</p>
            ) : (
              <><nav className="tracking-progress-v11" aria-label="Choose tracking progress">{trackingSteps.map((step,index)=><button key={step} type="button" aria-label={`Set progress: ${step}`} aria-pressed={stage===index} className={index<=stage?'is-complete':''} disabled={changing} onClick={()=>void selectStage(index)} onKeyDown={event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();void selectStage(Math.max(0,Math.min(4,index+(event.key==='ArrowRight'?1:-1))));}}}>{index+1}</button>)}</nav><Timeline order={order} now={now} onSelect={(step) => void selectStage(step)} busy={changing} /></>
            )}
          </section>

          {unpaid && stage >= 0 && stage < 4 && (
            <p className="ot-notice" role="status">
              <ShieldCheck size={16} />
              {paymentLabels[order.checkout!.paymentStatus]}. The store starts once payment is confirmed.
            </p>
          )}

          <Link className="ot-primary" to="/orders/$id" params={{ id: order.id }}>
            {stage === 4 ? "Rate Your Order · Order Again" : "View Order Details"}
          </Link>
          {stage === 4 && <h2 className="ot-section-title">Order Delivered!</h2>}
          </div>
        </div>
      )}
    </PageFrame>
  );
}

/* --------------------------------- Track any order -------------------------------- */

export function TrackAnyOrder({ code }: { code: string }) {
  const navigate = useNavigate();
  const now = useNow();
  useOrderUpdates();
  const [value, setValue] = useState(code);
  const [hint, setHint] = useState("");
  useEffect(() => setValue(code), [code]);
  const query = useQuery({
    queryKey: ["local-orders", "track", code],
    queryFn: () => trackOrderByNumber(code),
    enabled: Boolean(code),
  });
  const found = query.data;

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = value.trim();
    if (next.replace(/[^a-z0-9]/gi, "").length < 6) {
      setHint("Enter the full order ID, for example #GBT20261218001.");
      return;
    }
    setHint("");
    void navigate({ to: "/track", search: { id: next }, replace: true });
  }

  return (
    <PageFrame
      title="Track Any Order"
      back={
        <Link to="/" className="journey-icon" aria-label="Back to marketplace">
          <ArrowLeft size={23} />
        </Link>
      }
    >
      <div className="ot-track">
        <img className="ot-track-art" src="/assets/track-parcel.webp" alt="" width={720} height={499} decoding="async" />
        <h2>Find Your Order</h2>
        <p>Enter your order ID to track any order.</p>
        <form onSubmit={submit} noValidate>
          <label className="ot-track-field">
            <Hash size={20} aria-hidden="true" />
            <span className="sr-only">Order ID</span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Order ID (e.g. #GBT20261218001)"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              aria-describedby={hint ? "track-hint" : undefined}
            />
          </label>
          {hint && (
            <p id="track-hint" className="journey-error" role="alert">
              {hint}
            </p>
          )}
          <button className="ot-primary" type="submit">
            Track Order
          </button>
        </form>

        {code && (
          <div className="ot-track-result" aria-live="polite">
            {query.isPending ? (
              <p role="status">Looking for that order…</p>
            ) : !found ? (
              <section className="ot-card ot-not-found">
                <PackageSearch size={26} aria-hidden="true" />
                <strong>No order matches “{code}”</strong>
                <p>Check the ID on your order confirmation and try again.</p>
              </section>
            ) : (
              <section className="ot-card ot-found">
                <header>
                  <div>
                    <strong>Order {found.number}</strong>
                    <small>{formatOrderDate(found.created_at)}</small>
                  </div>
                  <StatusBadge order={found} />
                </header>
                <dl>
                  <div>
                    <dt>Store</dt>
                    <dd>{found.storeName}</dd>
                  </div>
                  <div>
                    <dt>Delivery area</dt>
                    <dd>{found.zone}</dd>
                  </div>
                  <div>
                    <dt>Items</dt>
                    <dd>{found.itemCount}</dd>
                  </div>
                  <div>
                    <dt>{found.status === "delivered" ? "Delivered" : "Estimated delivery"}</dt>
                    <dd>
                      {found.status === "delivered"
                        ? formatStepTime(found.status_times?.delivered, now) || "Yes"
                        : found.status === "cancelled"
                          ? "—"
                          : found.status === "picked_up"
                            ? `~ ${minutesRemaining(found, now)} min`
                            : `${found.delivery_minutes}–${found.delivery_minutes + 10} min`}
                    </dd>
                  </div>
                  {found.riderName && (
                    <div>
                      <dt>Delivery partner</dt>
                      <dd>{found.riderName}</dd>
                    </div>
                  )}
                </dl>
                {found.status === "cancelled" ? <p className="ot-cancelled-note">This order was cancelled.</p> : <Timeline order={found} now={now} />}
                {found.ownOrderId && (
                  <div className="ot-found-links">
                    {found.status !== "delivered" && found.status !== "cancelled" && (
                      <Link className="ot-primary" to="/orders/$id/live" params={{ id: found.ownOrderId }}>
                        Track Live Order
                      </Link>
                    )}
                    <Link className="ot-outline" to="/orders/$id" params={{ id: found.ownOrderId }}>
                      View Order Details
                    </Link>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        <section className="ot-card ot-help">
          <strong>Need Help?</strong>
          <Link to="/orders">
            <Headphones size={24} aria-hidden="true" />
            <span>Find the ID in your order history</span>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </PageFrame>
  );
}
