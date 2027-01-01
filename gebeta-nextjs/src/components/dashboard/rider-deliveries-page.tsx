import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Navigation,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { gebetaApi } from "@/lib/gebeta-api";
import type { DashboardData } from "@/services/dashboard/repository";
import {
  computeSimulatedDistanceKm,
  filterAvailableDeliveries,
  formatProofReference,
  getDeliveryAssignmentMethod,
  type RiderDeliverySort,
  type RiderDeliveryTab,
} from "@/services/dashboard/rider-deliveries-rules";
import { getEffectiveRiderZones } from "@/services/dashboard/rider-rules";
import type { Order } from "@/services/types";
import {
  RiderChatModal,
  RiderDeliveryDetailDrawer,
  RiderIssueModal,
  RiderLiveMapModal,
} from "./rider-deliveries-panels";
import { useDashboardMutation } from "./hooks";
import { DemoBadge, Empty, Panel } from "./shared";

const TABS: Array<{ id: RiderDeliveryTab; label: string }> = [
  { id: "available", label: "Available" },
  { id: "active", label: "My Active" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed / Issues" },
  { id: "tracking", label: "Live Tracking & Chat" },
];

type Overlay =
  | { kind: "detail"; order: Order }
  | { kind: "map"; order: Order }
  | { kind: "chat"; order: Order }
  | { kind: "issue"; order: Order }
  | null;

export function RiderDeliveriesPage({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<RiderDeliveryTab>("available");
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [sortBy, setSortBy] = useState<RiderDeliverySort>("nearest");
  const [overlay, setOverlay] = useState<Overlay>(null);

  const rider = data.riders.find((r) => r.accountId === data.account.id) ?? data.riders[0];
  const cfg = data.riderConfig ?? { searchRadiusKm: 10, maxActiveDeliveries: 3, assignmentMode: "manual" as const };
  const vendorById = useMemo(() => new Map(data.vendors.map((v) => [v.id, v])), [data.vendors]);
  const accountById = useMemo(() => new Map(data.accounts.map((a) => [a.id, a])), [data.accounts]);
  const zones = useMemo(() => (rider ? getEffectiveRiderZones(rider) : []), [rider]);

  const availableList = useMemo(() => {
    if (!rider) return [];
    const base = filterAvailableDeliveries(data.riderAvailableOrders, rider, cfg.searchRadiusKm);
    const q = query.trim().toLowerCase();
    return base.filter(
      ({ order }) =>
        !q ||
        order.id.toLowerCase().includes(q) ||
        (vendorById.get(order.shop_id)?.name ?? "").toLowerCase().includes(q) ||
        order.zone.toLowerCase().includes(q),
    );
  }, [rider, data.riderAvailableOrders, cfg.searchRadiusKm, query, vendorById]);

  const activeList = useMemo(
    () => data.orders.filter((o) => ["accepted", "ready", "picked_up"].includes(o.status) && o.deliveryStatus !== "failed"),
    [data.orders],
  );
  const lastPingAtRef = useRef(0);
  useEffect(() => {
    if (!gpsEnabled || activeList.length === 0) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastPingAtRef.current < 10_000) return;
        lastPingAtRef.current = now;
        const payload = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          heading: pos.coords.heading != null && Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
          speed: pos.coords.speed != null && Number.isFinite(pos.coords.speed) ? pos.coords.speed : null,
          recordedAt: new Date(pos.timestamp || now).toISOString(),
        };
        for (const order of activeList) {
          void gebetaApi.deliveries.sendLocation({ orderId: order.id, ...payload }).catch(() => {
            // Silently ignore transient GPS ping errors while continuing to watch.
          });
        }
      },
      () => {
        toast.error("Location permission is required to share your live GPS with customers.");
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsEnabled, activeList]);
  const completedList = useMemo(() => data.orders.filter((o) => o.status === "delivered"), [data.orders]);
  const failedList = useMemo(
    () => data.orders.filter((o) => o.deliveryStatus === "failed" || Boolean(o.issue)),
    [data.orders],
  );

  const filterAndSort = (list: Order[]) => {
    const q = query.trim().toLowerCase();
    const filtered = list.filter((o) => {
      if (methodFilter !== "all" && getDeliveryAssignmentMethod(o) !== methodFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        (vendorById.get(o.shop_id)?.name ?? "").toLowerCase().includes(q) ||
        o.zone.toLowerCase().includes(q)
      );
    });
    return filtered.toSorted((a, b) => {
      if (sortBy === "oldest") return a.created_at.localeCompare(b.created_at);
      if (sortBy === "status") return a.status.localeCompare(b.status);
      if (sortBy === "nearest") {
        return computeSimulatedDistanceKm(a.id, zones, a.zone) - computeSimulatedDistanceKm(b.id, zones, b.zone);
      }
      return b.created_at.localeCompare(a.created_at);
    });
  };

  if (!rider) {
    return (
      <Panel title="My Deliveries">
        <Empty text="No rider profile linked to this account yet." />
      </Panel>
    );
  }

  const toggleGps = () => {
    const next = !gpsEnabled;
    setGpsEnabled(next);
    mutation.mutate({
      resource: "deliveries",
      action: "update",
      value: "rider_gps_toggle",
      payload: { enabled: next },
    });
  };

  const confirmAndDeliver = (orderId: string) => {
    if (!window.confirm("Confirm this order has been handed over to the customer?")) return;
    mutation.mutate({
      resource: "deliveries",
      action: "update",
      id: orderId,
      value: "rider_deliver",
      payload: { confirmed: true },
    });
  };

  const customerInfo = (order: Order) => {
    const acc = accountById.get(order.customer_id);
    return {
      name: acc?.name ?? "Customer",
      phone: acc?.phone || order.checkout?.phone || "",
    };
  };

  const shownActive = filterAndSort(activeList);
  const shownCompleted = filterAndSort(completedList);
  const shownFailed = filterAndSort(failedList);

  return (
    <div className="gd-bb-stack">
      <header className="gd-bb-header">
        <div>
          <span className="gd-eyebrow">DELIVERY PARTNER · MY DELIVERIES</span>
          <h1>My Deliveries</h1>
          <p>
            Search radius: <strong>{cfg.searchRadiusKm} km</strong> · Max active:{" "}
            <strong>{activeList.length}/{cfg.maxActiveDeliveries}</strong> · Zone(s):{" "}
            <strong>{zones.join(", ") || "All"}</strong>
          </p>
        </div>
        <div className="gd-bb-actions">
          <DemoBadge />
          <button
            type="button"
            className={gpsEnabled ? "gd-primary" : "gd-secondary"}
            onClick={toggleGps}
          >
            <Navigation size={14} aria-hidden="true" />
            {gpsEnabled ? "Live GPS ON" : "Live GPS OFF"}
          </button>
        </div>
      </header>

      {!gpsEnabled && (
        <div
          role="status"
          style={{ padding: 10, borderRadius: 10, border: "1px solid #f59e0b", background: "#fffbeb", fontSize: "0.84rem" }}
        >
          <strong>Live GPS is paused.</strong> Customer tracking is paused until you turn GPS back ON. Delivery operations can continue.
        </div>
      )}

      <div className="gd-bb-tabs" role="tablist" aria-label="My deliveries sections">
        {TABS.map((t) => {
          const count =
            t.id === "available"
              ? availableList.length
              : t.id === "active"
                ? activeList.length
                : t.id === "completed"
                  ? completedList.length
                  : t.id === "failed"
                    ? failedList.length
                    : activeList.length;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="gd-bo-ord-filters">
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order ID, business, zone…"
            aria-label="Search deliveries"
          />
        </label>
        {tab !== "available" && (
          <>
            <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} aria-label="Assignment method">
              <option value="all">All assignment methods</option>
              <option value="self_assigned">Self-assigned</option>
              <option value="automatic">Automatic</option>
              <option value="dispatcher">Dispatcher</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as RiderDeliverySort)} aria-label="Sort deliveries">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="nearest">Nearest pickup</option>
              <option value="status">Delivery status</option>
            </select>
          </>
        )}
      </div>

      {tab === "available" && (
        <Panel title={`Available nearby ready orders (${availableList.length})`}>
          {!rider.online ? (
            <Empty text="Go online from the Dashboard to discover and self-assign nearby ready orders." />
          ) : availableList.length ? (
            <div className="gd-bb-branch-cards">
              {availableList.map(({ order, pickupDistanceKm, deliveryDistanceKm }) => {
                const vendor = vendorById.get(order.shop_id);
                return (
                  <article className="gd-bb-branch-card" key={order.id}>
                    <div>
                      <h3>#{order.id.slice(-6).toUpperCase()} · {vendor?.name ?? order.shop_id}</h3>
                      <small><MapPin size={12} aria-hidden="true" /> Pickup: {vendor?.location ?? order.zone} · <strong>{pickupDistanceKm} km away</strong> (simulated)</small>
                      <small>Drop-off area: {order.zone} · ~{deliveryDistanceKm} km trip</small>
                      <small>Status: <strong>Ready for pickup</strong></small>
                    </div>
                    <div className="gd-bb-card-actions">
                      <button
                        type="button"
                        className="gd-primary"
                        disabled={mutation.isPending}
                        onClick={() =>
                          mutation.mutate(
                            { resource: "deliveries", action: "update", id: order.id, value: "rider_claim" },
                            {
                              onSuccess: () => {
                                toast.success(`Claimed #${order.id.slice(-6).toUpperCase()}`);
                                setTab("active");
                              },
                            },
                          )
                        }
                      >
                        Assign to Me
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty text={`No unassigned ready orders within ${cfg.searchRadiusKm} km of your authorized zone(s).`} />
          )}
        </Panel>
      )}

      {tab === "active" && (
        <Panel title={`My active deliveries (${shownActive.length})`}>
          {shownActive.length ? (
            <div className="gd-bb-branch-cards">
              {shownActive.map((order) => {
                const vendor = vendorById.get(order.shop_id);
                const method = getDeliveryAssignmentMethod(order);
                return (
                  <article className="gd-bb-branch-card" key={order.id}>
                    <div>
                      <h3>#{order.id.slice(-6).toUpperCase()} · {vendor?.name ?? order.shop_id}</h3>
                      <small>Status: <strong>{(order.deliveryStatus ?? order.status).replaceAll("_", " ")}</strong> · {method.replaceAll("_", " ")}</small>
                      <small>Pickup: {vendor?.location ?? "Pickup location"}</small>
                      <small>Destination: {order.address} ({order.zone})</small>
                    </div>
                    <div className="gd-bb-card-actions">
                      {(order.status === "ready" || order.status === "accepted") && (
                        <button
                          type="button"
                          className="gd-primary"
                          disabled={mutation.isPending}
                          onClick={() => mutation.mutate({ resource: "deliveries", action: "update", id: order.id, value: "rider_pickup" })}
                        >
                          Confirm Pickup
                        </button>
                      )}
                      {order.status === "picked_up" && order.deliveryStatus !== "in_transit" && (
                        <button
                          type="button"
                          className="gd-secondary"
                          disabled={mutation.isPending}
                          onClick={() => mutation.mutate({ resource: "deliveries", action: "update", id: order.id, value: "rider_transit" })}
                        >
                          Start Transit
                        </button>
                      )}
                      {order.status === "picked_up" && (
                        <button type="button" className="gd-primary" disabled={mutation.isPending} onClick={() => confirmAndDeliver(order.id)}>
                          <CheckCircle2 size={14} aria-hidden="true" /> Confirm Delivery
                        </button>
                      )}
                      <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "map", order })}>
                        <MapPin size={14} aria-hidden="true" /> Live Map
                      </button>
                      <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "chat", order })}>
                        <MessageSquare size={14} aria-hidden="true" /> Chat
                      </button>
                      <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "issue", order })}>
                        <AlertTriangle size={14} aria-hidden="true" /> Issue
                      </button>
                      <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "detail", order })}>
                        Details
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty text="No active deliveries right now. Check Available deliveries to self-assign." />
          )}
        </Panel>
      )}

      {tab === "completed" && (
        <Panel title={`Completed deliveries (${shownCompleted.length})`}>
          {shownCompleted.length ? (
            <div className="gd-bb-meta-list">
              {shownCompleted.map((order) => {
                const vendor = vendorById.get(order.shop_id);
                const doneAt = order.status_times?.delivered ?? order.created_at;
                return (
                  <div className="gd-bb-meta-row" key={order.id}>
                    <span>
                      <strong>#{order.id.slice(-6).toUpperCase()}</strong> · {vendor?.name ?? order.shop_id} → {order.zone} ·{" "}
                      <small>{formatProofReference(order.id, doneAt)} · {getDeliveryAssignmentMethod(order).replaceAll("_", " ")}</small>
                    </span>
                    <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "detail", order })}>
                      View
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty text="No completed deliveries yet." />
          )}
        </Panel>
      )}

      {tab === "failed" && (
        <Panel title={`Failed / problem deliveries (${shownFailed.length})`}>
          {shownFailed.length ? (
            <div className="gd-bb-meta-list">
              {shownFailed.map((order) => (
                <div className="gd-bb-meta-row" key={order.id}>
                  <span>
                    <strong>#{order.id.slice(-6).toUpperCase()}</strong> · {order.issue || "Reported issue"}
                  </span>
                  <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "detail", order })}>
                    Review
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty text="No failed or problem deliveries reported." />
          )}
        </Panel>
      )}

      {tab === "tracking" && (
        <Panel title="Live tracking & customer communication">
          <p className="gd-bb-note">
            {gpsEnabled
              ? "Live GPS sharing is ON (simulated coordinates). Customers only see location for their own active order."
              : "Live GPS sharing is PAUSED. Customers see the last recorded update until you re-enable GPS."}
          </p>
          {activeList.length ? (
            <div className="gd-bb-branch-cards" style={{ marginTop: 10 }}>
              {activeList.map((order) => (
                <article className="gd-bb-branch-card" key={order.id}>
                  <div>
                    <h3>#{order.id.slice(-6).toUpperCase()} · {vendorById.get(order.shop_id)?.name ?? order.shop_id}</h3>
                    <small>{order.address} ({order.zone})</small>
                  </div>
                  <div className="gd-bb-card-actions">
                    <button type="button" className="gd-primary" onClick={() => setOverlay({ kind: "map", order })}>
                      <MapPin size={14} aria-hidden="true" /> Open Map
                    </button>
                    <button type="button" className="gd-secondary" onClick={() => setOverlay({ kind: "chat", order })}>
                      <MessageSquare size={14} aria-hidden="true" /> Open Chat & Assistant
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty text="No active deliveries to track or message right now." />
          )}
        </Panel>
      )}

      {overlay?.kind === "detail" && (
        <RiderDeliveryDetailDrawer
          order={overlay.order}
          vendor={vendorById.get(overlay.order.shop_id)}
          customerName={customerInfo(overlay.order).name}
          customerPhone={customerInfo(overlay.order).phone}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === "map" && (
        <RiderLiveMapModal
          order={overlay.order}
          vendor={vendorById.get(overlay.order.shop_id)}
          customerName={customerInfo(overlay.order).name}
          customerPhone={customerInfo(overlay.order).phone}
          gpsEnabled={gpsEnabled}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === "chat" && (
        <RiderChatModal
          order={overlay.order}
          vendor={vendorById.get(overlay.order.shop_id)}
          customerName={customerInfo(overlay.order).name}
          customerPhone={customerInfo(overlay.order).phone}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.kind === "issue" && (
        <RiderIssueModal order={overlay.order} onClose={() => setOverlay(null)} />
      )}
    </div>
  );
}
