"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/lib/navigation";
import L from "leaflet";
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { displayOrderNumber } from "@/lib/order-status";
import {
  deliveryId,
  isDelayedDelivery,
  resolveDeliveryStatus,
  riderWorkload,
  sampleCoordsForEntity,
  zoneCenter,
} from "@/services/dashboard/delivery-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { Order, Rider } from "@/services/types";
import { DetailList, initials } from "./page-utils";
import { InlineNotice, PageHeader, RelativeTime, SectionPanel, Status } from "./ui";

type MapFilter = "all" | "available" | "busy" | "offline" | "active_deliveries" | "delayed";

export function DeliveryMapView({ data }: { data: DashboardData }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);
  const [showRiders, setShowRiders] = useState(true);
  const [showDeliveries, setShowDeliveries] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [mapFilter, setMapFilter] = useState<MapFilter>("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [sampleUpdatedIso, setSampleUpdatedIso] = useState(() => new Date().toISOString());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeDeliveries = useMemo(
    () =>
      data.orders.filter((order) => {
        const s = resolveDeliveryStatus(order);
        const zoneOk = zoneFilter === "all" || order.zone === zoneFilter;
        if (!zoneOk) return false;
        if (s === "delivered" || s === "cancelled") return false;
        if (mapFilter === "delayed") return isDelayedDelivery(order, nowMs);
        return true;
      }),
    [data.orders, zoneFilter, mapFilter, nowMs],
  );

  const visibleRiders = useMemo(
    () =>
      data.riders.filter((rider) => {
        if (zoneFilter !== "all" && rider.zone !== zoneFilter) return false;
        const load = riderWorkload(data.orders, rider.id);
        if (mapFilter === "available") return rider.active && rider.online && load === 0;
        if (mapFilter === "busy") return rider.active && rider.online && load > 0;
        if (mapFilter === "offline") return !rider.online || !rider.active;
        return true;
      }),
    [data.riders, data.orders, zoneFilter, mapFilter],
  );

  const selectedRider: Rider | null = selectedRiderId
    ? data.riders.find((r) => r.id === selectedRiderId) ?? null
    : null;
  const selectedOrder: Order | null = selectedOrderId
    ? data.orders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;
    const map = L.map(el, { zoomControl: false, attributionControl: true }).setView([9.0108, 38.78], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
    })
      .on("tileerror", () => setTileError(true))
      .addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (showZones) {
      data.zones
        .filter((z) => zoneFilter === "all" || z.name === zoneFilter)
        .forEach((zone) => {
          const center = zoneCenter(zone.name);
          L.circle([center.lat, center.lng], {
            radius: 1500,
            color: "#42104f",
            weight: 1.5,
            fillColor: "#42104f",
            fillOpacity: 0.06,
          })
            .bindTooltip(`${zone.name} zone (sample)`, { direction: "top" })
            .addTo(layer);
        });
    }

    if (showDeliveries) {
      activeDeliveries.slice(0, 40).forEach((order) => {
        const pickup = sampleCoordsForEntity(`pickup-${order.shop_id}`, order.zone, 0.01);
        const dest = sampleCoordsForEntity(`dest-${order.id}`, order.zone, 0.018);
        const delayed = isDelayedDelivery(order, nowMs);
        L.polyline(
          [
            [pickup.lat, pickup.lng],
            [dest.lat, dest.lng],
          ],
          {
            color: delayed ? "#a3363e" : "#ff8a24",
            weight: 2,
            opacity: 0.65,
            dashArray: "5 5",
          },
        ).addTo(layer);

        L.circleMarker([pickup.lat, pickup.lng], {
          radius: 6,
          color: "#42104f",
          fillColor: "#fffdfa",
          fillOpacity: 1,
          weight: 2,
        })
          .on("click", () => {
            setSelectedOrderId(order.id);
            setSelectedRiderId(null);
          })
          .bindTooltip(`Pickup · ${displayOrderNumber(order)}`)
          .addTo(layer);

        L.circleMarker([dest.lat, dest.lng], {
          radius: 7,
          color: delayed ? "#a3363e" : "#ff8a24",
          fillColor: delayed ? "#a3363e" : "#ff8a24",
          fillOpacity: 0.9,
          weight: 2,
        })
          .on("click", () => {
            setSelectedOrderId(order.id);
            setSelectedRiderId(null);
          })
          .bindTooltip(`${displayOrderNumber(order)} · ${resolveDeliveryStatus(order).replaceAll("_", " ")}`)
          .addTo(layer);
      });
    }

    if (showRiders) {
      visibleRiders.forEach((rider) => {
        const coord = sampleCoordsForEntity(`rider-${rider.id}`, rider.zone ?? "Bole", 0.016);
        const load = riderWorkload(data.orders, rider.id);
        const color = !rider.active || !rider.online ? "#756779" : load > 0 ? "#427dcc" : "#397a2b";
        L.circleMarker([coord.lat, coord.lng], {
          radius: 9,
          color: "#ffffff",
          fillColor: color,
          fillOpacity: 1,
          weight: 2.5,
        })
          .on("click", () => {
            setSelectedRiderId(rider.id);
            setSelectedOrderId(null);
          })
          .bindTooltip(`${rider.name} · ${rider.online ? (load > 0 ? "Busy" : "Available") : "Offline"}`)
          .addTo(layer);
      });
    }
  }, [activeDeliveries, visibleRiders, showZones, showDeliveries, showRiders, data.zones, data.orders, zoneFilter, nowMs]);

  function zoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    if (delta > 0) map.zoomIn();
    else map.zoomOut();
  }

  function resetView() {
    mapRef.current?.setView([9.0108, 38.78], 12);
  }

  function centerOnRider() {
    if (!selectedRider || !mapRef.current) return;
    const coord = sampleCoordsForEntity(`rider-${selectedRider.id}`, selectedRider.zone ?? "Bole", 0.016);
    mapRef.current.setView([coord.lat, coord.lng], 14);
  }

  function refreshLocations() {
    const now = Date.now();
    setNowMs(now);
    setSampleUpdatedIso(new Date(now).toISOString());
  }

  return (
    <div className="gd-sa-page-stack">
      <Link className="gd-back-link" to="/dashboard/delivery">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to Delivery Management
      </Link>

      <PageHeader
        eyebrow="DELIVERY TRACKING MAP"
        title="Sample Tracking Map"
        description={`Sample Addis Ababa positions · Last refreshed ${new Date(sampleUpdatedIso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`}
        actions={
          <button type="button" className="gd-secondary" onClick={refreshLocations}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh locations
          </button>
        }
      />

      <InlineNotice tone="warning" title="Simulated sample locations — not live GPS">
        Rider and delivery coordinates on this map are deterministic demo positions for Addis Ababa
        zones. Live tracking requires GPS updates from the rider mobile app.
      </InlineNotice>

      {tileError && (
        <InlineNotice tone="info">
          Some map tiles could not load offline; markers, zones, and routes remain interactive.
        </InlineNotice>
      )}

      <div className="gd-sa-map-controls">
        <select
          aria-label="Filter map entities"
          value={mapFilter}
          onChange={(e) => {
            const v = e.target.value;
            if (
              v === "all" ||
              v === "available" ||
              v === "busy" ||
              v === "offline" ||
              v === "active_deliveries" ||
              v === "delayed"
            ) {
              setMapFilter(v);
            }
          }}
        >
          <option value="all">All riders &amp; deliveries</option>
          <option value="available">Available riders</option>
          <option value="busy">Busy riders</option>
          <option value="offline">Offline riders</option>
          <option value="active_deliveries">Active deliveries</option>
          <option value="delayed">Delayed deliveries</option>
        </select>
        <select
          aria-label="Filter map zone"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
        >
          <option value="all">All zones</option>
          {data.zones.map((zone) => (
            <option key={zone.id} value={zone.name}>
              {zone.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={showRiders ? "gd-primary" : "gd-secondary"}
          aria-pressed={showRiders}
          onClick={() => setShowRiders((v) => !v)}
        >
          <Layers size={14} aria-hidden="true" />
          Riders ({visibleRiders.length})
        </button>
        <button
          type="button"
          className={showDeliveries ? "gd-primary" : "gd-secondary"}
          aria-pressed={showDeliveries}
          onClick={() => setShowDeliveries((v) => !v)}
        >
          Deliveries ({activeDeliveries.length})
        </button>
        <button
          type="button"
          className={showZones ? "gd-primary" : "gd-secondary"}
          aria-pressed={showZones}
          onClick={() => setShowZones((v) => !v)}
        >
          Zones
        </button>
        <button type="button" className="gd-icon-btn" aria-label="Zoom in" onClick={() => zoom(1)}>
          <Plus size={16} />
        </button>
        <button type="button" className="gd-icon-btn" aria-label="Zoom out" onClick={() => zoom(-1)}>
          <Minus size={16} />
        </button>
        <button type="button" className="gd-icon-btn" aria-label="Reset map view" onClick={resetView}>
          <RotateCcw size={15} />
        </button>
        {selectedRider && (
          <button type="button" className="gd-secondary" onClick={centerOnRider}>
            <Crosshair size={14} aria-hidden="true" />
            Center rider
          </button>
        )}
      </div>

      <div className="gd-sa-map-layout">
        <div className="gd-sa-map-canvas" ref={containerRef} aria-label="Addis Ababa sample delivery map" />
        <SectionPanel
          title={
            selectedRider
              ? selectedRider.name
              : selectedOrder
                ? deliveryId(selectedOrder.id)
                : "Map legend & inspector"
          }
          description="Click any rider or delivery marker on the map to inspect details."
        >
          {selectedRider ? (
            <div className="gd-sa-page-stack">
              <div className="gd-sa-profile-summary">
                <span className="gd-avatar">{initials(selectedRider.name)}</span>
                <div>
                  <strong>{selectedRider.name}</strong>
                  <small>{selectedRider.email}</small>
                </div>
                <Status value={selectedRider.online ? "online" : "offline"} domain="delivery" />
              </div>
              <DetailList
                items={[
                  ["Zone", selectedRider.zone ?? "Unassigned"],
                  ["Active workload", `${riderWorkload(data.orders, selectedRider.id)} orders`],
                  ["Last sample update", <RelativeTime key="rt" date={sampleUpdatedIso} />],
                ]}
              />
              <Link className="gd-secondary gd-full" to="/dashboard/riders">
                Open rider profile <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : selectedOrder ? (
            <div className="gd-sa-page-stack">
              <Status value={resolveDeliveryStatus(selectedOrder)} domain="delivery" />
              <DetailList
                items={[
                  ["Order", displayOrderNumber(selectedOrder)],
                  [
                    "Customer",
                    selectedOrder.checkout?.name ??
                      data.accounts.find((a) => a.id === selectedOrder.customer_id)?.name ??
                      "Guest customer",
                  ],
                  ["Pickup", data.vendors.find((v) => v.id === selectedOrder.shop_id)?.location ?? selectedOrder.zone],
                  ["Drop-off", selectedOrder.address],
                  ["Rider", data.riders.find((r) => r.id === selectedOrder.rider_id)?.name ?? "Unassigned"],
                  ["ETA", `${selectedOrder.delivery_minutes} min`],
                ]}
              />
              <Link
                className="gd-primary gd-full"
                to="/dashboard/orders/$id"
                params={{ id: selectedOrder.id }}
              >
                Full order details <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="gd-sa-legend">
              <div><i style={{ background: "#397a2b" }} /><span>Available rider (sample)</span></div>
              <div><i style={{ background: "#427dcc" }} /><span>Busy rider (sample)</span></div>
              <div><i style={{ background: "#756779" }} /><span>Offline rider</span></div>
              <div><i style={{ background: "#ff8a24" }} /><span>Active delivery destination</span></div>
              <div><i style={{ background: "#a3363e" }} /><span>Delayed delivery</span></div>
              <div><i style={{ background: "#fffdfa", border: "2px solid #42104f" }} /><span>Business pickup point</span></div>
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
}
