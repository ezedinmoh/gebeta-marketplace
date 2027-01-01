"use client";
import { useState, useMemo } from "react";
import { Link } from "@/lib/navigation";
import { Bike, MapPin } from "lucide-react";
import type { DashboardData } from "@/services/dashboard/repository";
import { Panel, Empty, OrderBadge, DemoBadge } from "./shared";
import { displayOrderNumber } from "@/lib/order-status";
import { useDashboardMutation } from "./hooks";
import { can } from "@/services/dashboard/policy";
import { DeliveryMap } from "@/components/delivery-map";
export function DeliveryBoard({
  data,
  q,
  section,
}: {
  data: DashboardData;
  q: string;
  section?: string;
}) {
  const mutation = useDashboardMutation();
  const [selected, setSelected] = useState(
    data.orders.find((o) => o.status === "picked_up")?.id ?? "",
  );
  const active = data.orders.filter(
    (o) =>
      ["accepted", "ready", "picked_up"].includes(o.status) &&
      [o.id, o.shop_id].join(" ").includes(q),
  );
  const selectedOrder = active.find((o) => o.id === selected) ?? active[0];
  const location = useMemo(() => ({ lat: 8.996, lng: 38.789, address: "Bole, Addis Ababa" }), []);
  return (
    <>
      <div className="gd-module-tabs">
        <Link to="/dashboard/delivery" activeOptions={{ exact: true }}>Dispatch board</Link>
        <Link to="/dashboard/delivery/map">Delivery map</Link>
        <Link to="/dashboard/delivery/riders">Riders</Link>
      </div>
      {section === "riders" ? (
        <Panel title="Delivery partners">
          {data.riders.map((r) => (
            <div className="gd-person-row" key={r.id}>
              <span className="gd-family-green gd-round-icon">
                <Bike />
              </span>
              <div>
                <strong>{r.name}</strong>
                <small>
                  {r.zone ?? "Bole"} · {r.email}
                </small>
              </div>
              <span className="gd-badge">{r.online ? "Online" : "Offline"}</span>
              <span>
                {
                  data.orders.filter(
                    (o) => o.rider_id === r.id && !["delivered", "cancelled"].includes(o.status),
                  ).length
                }{" "}
                assignments
              </span>
            </div>
          ))}
        </Panel>
      ) : (
        <>
          <div className="gd-dispatch-grid">
            {["accepted", "ready", "picked_up"].map((status) => (
              <Panel
                title={
                  status === "accepted"
                    ? "Preparing"
                    : status === "ready"
                      ? "Ready for pickup"
                      : "On the way"
                }
                key={status}
              >
                <span className="gd-muted">
                  {active.filter((o) => o.status === status).length} orders
                </span>
                {active
                  .filter((o) => o.status === status)
                  .slice(0, 12)
                  .map((o) => (
                    <div className="gd-dispatch-card" key={o.id}>
                      <Link to="/dashboard/orders/$id" params={{ id: o.id }}>
                        <strong>{displayOrderNumber(o)}</strong>
                        <small>{data.vendors.find((v) => v.id === o.shop_id)?.name}</small>
                        <OrderBadge order={o} />
                        {o.demo && <DemoBadge />}
                      </Link>
                      <p>
                        <MapPin size={12} />
                        {o.zone} · {o.delivery_minutes} min
                      </p>
                      {can(data.role!, "assign", "delivery") && o.status !== "picked_up" ? (
                        <label>
                          Delivery partner
                          <select
                            aria-label={`Assign rider ${o.id}`}
                            value={o.rider_id ?? ""}
                            onChange={(e) =>
                              mutation.mutate({
                                resource: "delivery",
                                action: "assign",
                                id: o.id,
                                value: e.target.value,
                              })
                            }
                          >
                            <option value="">Choose online rider</option>
                            {data.riders
                              .filter((r) => r.active && r.online)
                              .map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      ) : (
                        <p>
                          {data.riders.find((r) => r.id === o.rider_id)?.name ?? "Not assigned"}
                        </p>
                      )}
                      <button className="gd-text-btn" onClick={() => setSelected(o.id)}>
                        Show on map
                      </button>
                    </div>
                  ))}
                {!active.some((o) => o.status === status) && (
                  <Empty text="No orders in this stage." />
                )}
              </Panel>
            ))}
          </div>
          <Panel
            title="Delivery route map"
            action={<span className="gd-demo">Estimated position · not live GPS</span>}
          >
            <div className="gd-map-wrap">
              <DeliveryMap
                location={location}
                tracking
                riderProgress={selectedOrder?.status === "picked_up" ? 0.5 : 0.05}
              />
            </div>
            {selectedOrder && (
              <div className="gd-record-row">
                <strong>{displayOrderNumber(selectedOrder)}</strong>
                <span>
                  {data.riders.find((r) => r.id === selectedOrder.rider_id)?.name ??
                    "Awaiting rider"}
                </span>
                <BadgeETA minutes={selectedOrder.delivery_minutes} />
              </div>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
function BadgeETA({ minutes }: { minutes: number }) {
  return <span className="gd-badge">ETA {minutes} min</span>;
}
