"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useNavigate } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  Check,
  ChevronRight,
  ChefHat,
  CircleX,
  Clock,
  Hash,
  Headphones,
  Maximize2,
  PackageCheck,
  PackageSearch,
  ReceiptText,
  ShieldCheck,
  Store,
  UserRoundCheck,
} from "lucide-react";
import { MarketplaceShell } from "./marketplace";
import { LiveDeliveryMap, type MapMarkerStop, type MapRiderMarker } from "./tracking/live-delivery-map";
import { TrackingMapDialog } from "./tracking/tracking-map-dialog";
import { SafeImage } from "./safe-image";
import { useAccount } from "./account-store";
import { formatPrice } from "@/lib/catalog";
import { gebetaApi } from "@/lib/gebeta-api";
import { formatFreshnessLabel } from "@/lib/maps/map-config";
import type { CheckoutTrackingSnapshotDTO } from "@/server/delivery/tracking-domain";
import {
  formatOrderDate,
  formatStepTime,
  historyFilters,
  matchesHistoryFilter,
  minutesRemaining,
  displayOrderNumber,
  orderNumber,
  statusBadge,
  stepTime,
  trackingStage,
  trackingSteps,
  type HistoryFilter,
  type StatusTone,
} from "@/lib/order-status";
import { getVisibleOrder, trackOrderByNumber, visibleOrders } from "@/services/checkout-service";
import { getAppData } from "@/services/app-store";
import type { Order } from "@/services/types";

export const paymentLabels: Record<string, string> = {
  PENDING: "Payment pending",
  PENDING_VERIFICATION: "Receipt submitted · waiting for verification",
  PAID: "Payment verified",
  FAILED: "Payment unsuccessful",
  CANCELLED: "Payment cancelled",
  REJECTED: "Receipt rejected",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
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

const SELLER_STATUS_LABELS: Record<string, string> = {
  placed: "Awaiting seller confirmation",
  accepted: "Preparing",
  ready: "Ready for pickup",
  picked_up: "Picked up · In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  unassigned: "Awaiting rider",
  assigned: "Rider assigned",
  accepted: "Rider accepted",
  picked_up: "Picked up",
  in_transit: "In transit",
  arriving: "Arriving soon",
  delivered: "Delivered",
  failed: "Delivery failed",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function useOrderUpdates() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ["local-orders"] });
      void qc.invalidateQueries({ queryKey: ["order-tracking"] });
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("gebeta:orders", refresh);
    window.addEventListener("focus", refresh);
    const onVisibility = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("gebeta:orders", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [qc]);
}

function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 30_000);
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

function ReadOnlyTimeline({
  order,
  now,
}: {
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
        const note = current
          ? index === 3
            ? `Estimated window: ~${minutesRemaining(order, now)} min`
            : time || "In progress"
          : done
            ? time || "Complete"
            : "";
        return (
          <li key={step} className={done ? "is-done" : current ? "is-current" : ""} aria-current={current ? "step" : undefined}>
            <i aria-hidden="true">{done && <Check size={12} strokeWidth={3} />}</i>
            <div>
              <strong>{step}</strong>
              {note && <small>{note}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function SnapshotBanner({ snapshot }: { snapshot: CheckoutTrackingSnapshotDTO }) {
  const icon = snapshot.aggregateStatus === "CANCELLED"
    ? CircleX
    : snapshot.aggregateStatus === "ACTION_REQUIRED"
      ? AlertTriangle
      : snapshot.aggregateStatus === "DELIVERED"
        ? PackageCheck
        : snapshot.aggregateStatus === "IN_TRANSIT" || snapshot.aggregateStatus === "PARTIALLY_DELIVERED"
          ? Bike
          : snapshot.aggregateStatus === "READY_FOR_PICKUP" || snapshot.aggregateStatus === "DELIVERY_ASSIGNED"
            ? Clock
            : snapshot.aggregateStatus === "IN_PROGRESS" || snapshot.aggregateStatus === "PARTIALLY_READY"
              ? ChefHat
              : ReceiptText;
  const Icon = icon;
  return (
    <section className="ot-banner" role="status" aria-live="polite">
      <span>
        <Icon size={22} />
      </span>
      <div>
        <strong>{snapshot.statusLabel}</strong>
        <small>{snapshot.statusSummary}</small>
      </div>
    </section>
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
                <Link to="/orders/$id" params={{ id: order.id }} aria-label={`Order ${displayOrderNumber(order)}, ${statusBadge(order).label}`}>
                  <SafeImage src={image} alt="" width={84} height={84} loading="lazy" />
                  <div>
                    <strong>{displayOrderNumber(order)}</strong>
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
  const [support, setSupport] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  // Authoritative server tracking snapshot (polls every 15s while visible & active)
  const serverQuery = useQuery({
    queryKey: ["order-tracking", account.user?.id, id],
    queryFn: async () => {
      const res = await gebetaApi.orders.tracking(id);
      return res.tracking;
    },
    enabled: account.ready && Boolean(account.user),
    retry: 1,
    refetchInterval: (query) => {
      if (typeof document !== "undefined" && document.hidden) return false;
      const status = query.state.data?.status;
      if (status === "delivered" || status === "cancelled") return false;
      return 15_000;
    },
  });

  // Fallback to existing order view ONLY when server snapshot is unavailable
  const fallbackQuery = useQuery({
    queryKey: ["local-orders", account.user?.id, id],
    queryFn: () => getVisibleOrder(id),
    enabled: account.ready && !serverQuery.isPending && !serverQuery.data,
  });

  const snapshot = serverQuery.data ?? null;

  if (snapshot) {
    const pickups: MapMarkerStop[] = snapshot.sellerOrders
      .filter((so) => so.pickupLocation)
      .map((so) => ({
        id: so.businessId,
        label: so.businessName,
        lat: so.pickupLocation!.lat,
        lng: so.pickupLocation!.lng,
      }));

    const riders: MapRiderMarker[] = snapshot.sellerOrders
      .map((so) => {
        const a = so.deliveryAssignment;
        const loc = a?.latestLocation;
        if (!a || !loc) return null;
        return {
          assignmentId: a.id,
          name: a.rider.name,
          status: a.status,
          lat: loc.lat,
          lng: loc.lng,
          accuracy: loc.accuracy,
          heading: loc.heading,
          freshness: loc.freshness,
          ageSeconds: loc.ageSeconds,
          receivedAt: loc.receivedAt,
        };
      })
      .filter((r): r is MapRiderMarker => Boolean(r));

    const destination = snapshot.destination.location
      ? {
          lat: snapshot.destination.location.lat,
          lng: snapshot.destination.location.lng,
          address: snapshot.destination.address,
        }
      : null;

    const hasMapCoordinates = Boolean(destination || pickups.length > 0 || riders.length > 0);
    const activeAssignments = snapshot.sellerOrders.filter((so) => so.deliveryAssignment).length;
    const isTerminal = snapshot.status === "delivered" || snapshot.status === "cancelled";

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
        {support && (
          <section className="ot-card ot-support" aria-label="Order support">
            <strong>Need help with this order?</strong>
            <p>Quote order {snapshot.orderNumber} when contacting Gebeta support.</p>
          </section>
        )}

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-xs">
            <div>
              <p className="text-xs font-medium text-gray-500">Order Reference</p>
              <p className="font-mono text-sm font-bold text-[#42104F]">{snapshot.orderNumber}</p>
            </div>
            <div className="flex items-center gap-2">
              {snapshot.sellerOrders.length > 1 && (
                <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-[#42104F]">
                  {snapshot.sellerOrders.length} sellers
                </span>
              )}
              {activeAssignments > 1 && (
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                  {activeAssignments} deliveries
                </span>
              )}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={snapshot.aggregateStatus}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <SnapshotBanner snapshot={snapshot} />
            </motion.div>
          </AnimatePresence>

          {/* Real geographical Google Maps Roadmap + Satellite Hybrid tracking map */}
          {hasMapCoordinates && !isTerminal && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1f1622]">Live Map</h2>
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#42104F] hover:underline"
                >
                  <Maximize2 size={13} />
                  Expand map
                </button>
              </div>
              <LiveDeliveryMap
                destination={destination}
                pickups={pickups}
                riders={riders}
                height="320px"
                showExpand
                onExpand={() => setMapOpen(true)}
              />
            </div>
          )}

          {/* Independent multi-seller order cards */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#1f1622]">
              {snapshot.sellerOrders.length === 1 ? "Seller Order Progress" : "Seller Orders Progress"}
            </h2>
            {snapshot.sellerOrders.map((so) => {
              const assignment = so.deliveryAssignment;
              const loc = assignment?.latestLocation;
              return (
                <section key={so.id} className="rounded-2xl border border-black/10 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#42104F]/10 text-[#42104F]">
                        <Store size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#1f1622]">{so.businessName}</p>
                        <p className="text-xs text-gray-500">
                          {so.items.reduce((acc, i) => acc + i.quantity, 0)} item(s) · {formatPrice(so.total)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        so.status === "cancelled"
                          ? "bg-red-50 text-red-700"
                          : so.status === "delivered"
                            ? "bg-emerald-50 text-emerald-700"
                            : so.status === "picked_up"
                              ? "bg-blue-50 text-blue-700"
                              : so.status === "ready"
                                ? "bg-purple-50 text-[#42104F]"
                                : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {SELLER_STATUS_LABELS[so.status] ?? so.status}
                    </span>
                  </div>

                  {/* Item breakdown */}
                  <ul className="divide-y divide-black/5 text-xs">
                    {so.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span className="truncate text-[#1f1622]">
                          {item.quantity} × {item.name}
                          {item.size ? ` (${item.size})` : ""}
                        </span>
                        <span className="shrink-0 text-gray-500 capitalize">
                          {item.fulfillmentStatus.replaceAll("_", " ")}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* Delivery assignment & GPS freshness */}
                  <div className="rounded-xl bg-[#f8f5f0] p-3 text-xs">
                    {assignment ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Bike size={15} className="text-[#42104F]" />
                          <div>
                            <p className="font-semibold text-[#1f1622]">
                              {assignment.rider.name} · {DELIVERY_STATUS_LABELS[assignment.status] ?? assignment.status}
                            </p>
                            <p className="text-[11px] text-gray-600">
                              {loc
                                ? formatFreshnessLabel(loc.freshness, loc.ageSeconds)
                                : "Waiting for rider GPS signal"}
                              {loc?.accuracy ? ` · ±${Math.round(loc.accuracy)}m` : ""}
                            </p>
                          </div>
                        </div>
                        {assignment.failureReason && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            {assignment.failureReason}
                          </span>
                        )}
                      </div>
                    ) : so.status === "cancelled" ? (
                      <p className="text-gray-600">
                        {so.cancelReason ? `Cancelled: ${so.cancelReason}` : "Order cancelled."}
                      </p>
                    ) : (
                      <p className="text-gray-600">Delivery partner not assigned yet.</p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Separate Payment Status card */}
          <section className="ot-notice" role="status">
            <ShieldCheck size={16} />
            <span>
              <strong>Payment:</strong> {paymentLabels[snapshot.payment.status] ?? snapshot.payment.status} ({snapshot.payment.method})
            </span>
          </section>

          {/* Status Event History */}
          {snapshot.events.length > 0 && (
            <section className="rounded-2xl border border-black/10 bg-white p-4 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-[#1f1622]">Activity Timeline</h2>
              <ol className="space-y-2.5 text-xs">
                {snapshot.events.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-3 border-l-2 border-[#42104F]/20 pl-3">
                    <div>
                      <p className="font-semibold text-[#1f1622] capitalize">
                        {ev.businessName} · {ev.status.replaceAll("_", " ")}
                      </p>
                      {ev.note && <p className="text-gray-500">{ev.note}</p>}
                    </div>
                    <time className="shrink-0 text-[11px] text-gray-500">
                      {new Date(ev.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </time>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <Link className="ot-primary" to="/orders/$id" params={{ id: snapshot.checkoutId }}>
            View Order Details
          </Link>
        </div>

        {mapOpen && (
          <TrackingMapDialog
            open={mapOpen}
            onOpenChange={setMapOpen}
            title={`Live Map · ${snapshot.orderNumber}`}
            subtitle={snapshot.destination.address}
            destination={destination}
            pickups={pickups}
            riders={riders}
          />
        )}
      </PageFrame>
    );
  }

  // Fallback for local/demo orders when backend tracking snapshot isn't present
  const order = fallbackQuery.data;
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
          ? { icon: Clock, title: "Your order is on the way!", sub: `Estimated window: ~${minutesRemaining(order, now)} min` }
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
            Quote order {displayOrderNumber(order)} when you contact {storeName} or Gebeta support.
          </p>
        </section>
      )}
      <OrderStateMessage
        pending={serverQuery.isPending || fallbackQuery.isPending}
        error={Boolean(serverQuery.error && fallbackQuery.error)}
        retry={() => {
          void serverQuery.refetch();
          void fallbackQuery.refetch();
        }}
        missing={!serverQuery.isPending && !fallbackQuery.isPending && !snapshot && !order}
      />
      {order && banner && (
        <div className={`ot-live ot-stage-${stage === -1 ? "cancelled" : stage}`}>
          <div className="ot-live-visual">
            <section className="ot-banner" role="status">
              <span>
                <banner.icon size={22} />
              </span>
              <div>
                <strong>{banner.title}</strong>
                <small>{banner.sub}</small>
              </div>
            </section>
            <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Live GPS is unavailable for this order preview. Sign in to view real-time server tracking.
            </p>
          </div>
          <div className="ot-live-summary">
            <section className="ot-card ot-progress">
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
                <ReadOnlyTimeline order={order} now={now} />
              )}
            </section>

            {unpaid && stage >= 0 && stage < 4 && (
              <p className="ot-notice" role="status">
                <ShieldCheck size={16} />
                {paymentLabels[order.checkout!.paymentStatus] ?? order.checkout!.paymentStatus}. The store starts once payment is confirmed.
              </p>
            )}

            <Link className="ot-primary" to="/orders/$id" params={{ id: order.id }}>
              View Order Details
            </Link>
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
                {found.status === "cancelled" ? <p className="ot-cancelled-note">This order was cancelled.</p> : <ReadOnlyTimeline order={found} now={now} />}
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
