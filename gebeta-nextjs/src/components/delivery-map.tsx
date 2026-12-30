import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import type { DeliveryLocation } from "@/services/checkout-service";
import { storePickup } from "@/services/checkout-config";

function riderPoint(location: DeliveryLocation, progress: number): [number, number] {
  return [storePickup.lat + (location.lat - storePickup.lat) * progress, storePickup.lng + (location.lng - storePickup.lng) * progress];
}

export function DeliveryMap({ location, onSelect, tracking = false, riderProgress }: { location: DeliveryLocation; onSelect?: (lat: number, lng: number) => void; tracking?: boolean; riderProgress?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const pin = useRef<Marker | null>(null);
  const rider = useRef<Marker | null>(null);
  const progressRef = useRef(riderProgress);
  useEffect(() => { progressRef.current = riderProgress; }, [riderProgress]);
  const selectRef = useRef(onSelect);
  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);
  const [error, setError] = useState("");
  useEffect(() => {
    let disposed = false;
    void import("leaflet").then((L) => {
      if (disposed || !container.current) return;
      const instance = L.map(container.current, { scrollWheelZoom: true, wheelPxPerZoomLevel: 120, zoomSnap: .5, touchZoom: true, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView([location.lat, location.lng], 15);
      map.current = instance;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>' }).on("tileerror", () => setError("Some map tiles could not load. Check your connection; your selected coordinates are still saved.")).addTo(instance);
      const icon = L.divIcon({ className: "gebeta-map-pin", html: '<span aria-hidden="true">●</span>', iconSize: [34, 42], iconAnchor: [17, 42] });
      const marker = L.marker([location.lat, location.lng], { icon, draggable: Boolean(selectRef.current), title: "Delivery destination" }).addTo(instance);
      pin.current = marker;
      marker.on("dragend", () => { const p = marker.getLatLng(); selectRef.current?.(p.lat, p.lng); });
      instance.on("click", (e) => { if (!selectRef.current) return; marker.setLatLng(e.latlng); selectRef.current(e.latlng.lat, e.latlng.lng); });
      if (tracking) {
        L.marker([storePickup.lat, storePickup.lng], { icon: L.divIcon({ className: "gebeta-map-pickup", html: '<span aria-hidden="true">⌂</span>', iconSize: [32,32] }), title: "Store pickup location" }).addTo(instance).bindPopup(storePickup.address);
        L.polyline([[storePickup.lat, storePickup.lng], [location.lat, location.lng]], { color: "#42104F", weight: 3, dashArray: "8 8" }).addTo(instance);
        if (progressRef.current !== undefined) {
          rider.current = L.marker(riderPoint(location, progressRef.current), { icon: L.divIcon({ className: "gebeta-map-rider", html: '<span aria-hidden="true"></span>', iconSize: [40, 40], iconAnchor: [20, 20] }), title: "Estimated delivery partner position", zIndexOffset: 500 }).addTo(instance);
        }
        instance.fitBounds([[storePickup.lat, storePickup.lng], [location.lat, location.lng]], { padding: [40,40], maxZoom: 15 });
      }
      instance.whenReady(() => instance.invalidateSize());
    }).catch(() => setError("The map could not load. Try reopening it or enter your address manually."));
    return () => { disposed = true; map.current?.stop(); map.current?.remove(); map.current = null; pin.current = null; rider.current = null; };
  }, [tracking, location]);
  useEffect(() => { pin.current?.setLatLng([location.lat, location.lng]); if (!tracking) map.current?.panTo([location.lat, location.lng], { animate: false }); }, [location.lat, location.lng, tracking]);
  useEffect(() => { if (riderProgress !== undefined) rider.current?.setLatLng(riderPoint(location, riderProgress)); }, [riderProgress, location]);
  return <div className="delivery-map-wrap"><div ref={container} className="delivery-map" aria-label={tracking ? "Order delivery map" : "Choose a delivery location on OpenStreetMap"} />{error && <p className="map-warning" role="status">{error}</p>}</div>;
}