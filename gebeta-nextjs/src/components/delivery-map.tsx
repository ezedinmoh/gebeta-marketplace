"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, TileLayer } from "leaflet";
import { Box, Crosshair, Globe2, Layers, Minus, Plus } from "lucide-react";
import type { DeliveryLocation } from "@/services/checkout-service";
import { storePickup } from "@/services/checkout-config";
import { getMapLayers } from "@/lib/maps/map-config";

function riderPoint(location: DeliveryLocation, progress: number): [number, number] {
  return [
    storePickup.lat + (location.lat - storePickup.lat) * progress,
    storePickup.lng + (location.lng - storePickup.lng) * progress,
  ];
}

export function DeliveryMap({
  location,
  onSelect,
  tracking = false,
  riderProgress,
}: {
  location: DeliveryLocation;
  onSelect?: (lat: number, lng: number) => void;
  tracking?: boolean;
  riderProgress?: number;
}) {
  const layers = useMemo(() => getMapLayers(), []);
  const [mapType, setMapType] = useState<"street" | "satellite">("street");
  const [is3D, setIs3D] = useState(false);
  const [error, setError] = useState("");

  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const tileLayerRef = useRef<TileLayer | null>(null);
  const pin = useRef<Marker | null>(null);
  const rider = useRef<Marker | null>(null);
  const progressRef = useRef(riderProgress);
  const locationRef = useRef(location);
  const selectRef = useRef(onSelect);

  useEffect(() => { progressRef.current = riderProgress; }, [riderProgress]);
  useEffect(() => { locationRef.current = location; }, [location]);
  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);

  // Initialize Leaflet map once per tracking mode (fixes pin drag/click teardown bug)
  useEffect(() => {
    let disposed = false;
    void import("leaflet").then((mod) => {
      if (disposed || !container.current) return;
      const L = mod.default ?? mod;
      leafletRef.current = L;
      const loc = locationRef.current;

      const instance = L.map(container.current, {
        scrollWheelZoom: true,
        wheelPxPerZoomLevel: 120,
        zoomSnap: 0.5,
        touchZoom: true,
        zoomControl: false,
      }).setView([loc.lat, loc.lng], 16);
      map.current = instance;

      const cfg = layers.find((l) => l.id === mapType) ?? layers[0]!;
      const tileLayer = L.tileLayer(cfg.url, {
        maxZoom: cfg.maxZoom,
        attribution: cfg.attribution,
        ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
      }).on("tileerror", () =>
        setError("Some map tiles could not load. Check your connection; your selected coordinates are still saved."),
      );
      tileLayer.on("load", () => setError(""));
      tileLayer.addTo(instance);
      tileLayerRef.current = tileLayer;

      const icon = L.divIcon({
        className: "gebeta-map-pin",
        html: '<span aria-hidden="true">●</span>',
        iconSize: [34, 42],
        iconAnchor: [17, 42],
      });
      const marker = L.marker([loc.lat, loc.lng], {
        icon,
        draggable: Boolean(selectRef.current),
        title: "Delivery destination",
      }).addTo(instance);
      pin.current = marker;

      marker.on("dragend", () => {
        const p = marker.getLatLng();
        selectRef.current?.(p.lat, p.lng);
      });
      instance.on("click", (e) => {
        if (!selectRef.current) return;
        marker.setLatLng(e.latlng);
        selectRef.current(e.latlng.lat, e.latlng.lng);
      });

      if (tracking) {
        L.marker([storePickup.lat, storePickup.lng], {
          icon: L.divIcon({
            className: "gebeta-map-pickup",
            html: '<span aria-hidden="true">⌂</span>',
            iconSize: [32, 32],
          }),
          title: "Store pickup location",
        })
          .addTo(instance)
          .bindPopup(storePickup.address);
        L.polyline(
          [
            [storePickup.lat, storePickup.lng],
            [loc.lat, loc.lng],
          ],
          { color: "#42104F", weight: 3, dashArray: "8 8" },
        ).addTo(instance);
        if (progressRef.current !== undefined) {
          rider.current = L.marker(riderPoint(loc, progressRef.current), {
            icon: L.divIcon({
              className: "gebeta-map-rider",
              html: '<span aria-hidden="true"></span>',
              iconSize: [40, 40],
              iconAnchor: [20, 20],
            }),
            title: "Estimated delivery partner position",
            zIndexOffset: 500,
          }).addTo(instance);
        }
        instance.fitBounds(
          [
            [storePickup.lat, storePickup.lng],
            [loc.lat, loc.lng],
          ],
          { padding: [40, 40], maxZoom: 16 },
        );
      }
      instance.whenReady(() => instance.invalidateSize());
    }).catch(() =>
      setError("The map could not load. Try reopening it or enter your address manually."),
    );

    return () => {
      disposed = true;
      map.current?.stop();
      map.current?.remove();
      map.current = null;
      tileLayerRef.current = null;
      pin.current = null;
      rider.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking]);

  // Switch between Google Roadmap and Satellite Hybrid tiles
  useEffect(() => {
    const instance = map.current;
    const L = leafletRef.current;
    if (!instance || !L) return;
    const cfg = layers.find((l) => l.id === mapType) ?? layers[0]!;
    if (tileLayerRef.current) {
      instance.removeLayer(tileLayerRef.current);
    }
    const next = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    });
    next.addTo(instance);
    next.bringToBack();
    tileLayerRef.current = next;
  }, [mapType, layers]);

  // Update pin position smoothly without recreating the map
  useEffect(() => {
    pin.current?.setLatLng([location.lat, location.lng]);
    if (!tracking) map.current?.panTo([location.lat, location.lng], { animate: true });
  }, [location.lat, location.lng, tracking]);

  useEffect(() => {
    if (riderProgress !== undefined) {
      rider.current?.setLatLng(riderPoint(location, riderProgress));
    }
  }, [riderProgress, location]);

  return (
    <div className="delivery-map-wrap" style={{ position: "relative" }}>
      <div
        ref={container}
        className="delivery-map"
        style={{
          transform: is3D ? "perspective(900px) rotateX(28deg)" : undefined,
          transformOrigin: "center bottom",
          transition: "transform 300ms ease",
        }}
        aria-label={tracking ? "Order delivery map" : "Choose a delivery location on Google Maps"}
      />

      {/* Liyu Cafe style layer & 3D controls */}
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 500,
          display: "flex",
          gap: 6,
        }}
      >
        <button
          type="button"
          onClick={() => setMapType((prev) => (prev === "street" ? "satellite" : "street"))}
          aria-label={mapType === "street" ? "Switch to satellite view" : "Switch to street map"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "6px 11px",
            borderRadius: 999,
            border: "1px solid rgba(0,0,0,0.12)",
            background: "rgba(255,255,255,0.95)",
            color: "#1f1f1f",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
          }}
        >
          {mapType === "street" ? <Globe2 size={14} /> : <Layers size={14} />}
          {mapType === "street" ? "Satellite" : "Map"}
        </button>
        <button
          type="button"
          onClick={() => setIs3D((prev) => !prev)}
          aria-label="Toggle 3D tilt view"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "6px 10px",
            borderRadius: 999,
            border: "1px solid rgba(0,0,0,0.12)",
            background: is3D ? "#42104F" : "rgba(255,255,255,0.95)",
            color: is3D ? "#ffffff" : "#1f1f1f",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
          }}
        >
          <Box size={14} />
          3D
        </button>
      </div>

      {/* Liyu Cafe style zoom & recenter buttons */}
      <div
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          zIndex: 500,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {[
          { label: "Zoom in", icon: <Plus size={16} />, onClick: () => map.current?.zoomIn() },
          { label: "Zoom out", icon: <Minus size={16} />, onClick: () => map.current?.zoomOut() },
          {
            label: "Center on pin",
            icon: <Crosshair size={16} />,
            onClick: () => map.current?.setView([location.lat, location.lng], Math.max(map.current.getZoom(), 16)),
          },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            aria-label={btn.label}
            onClick={btn.onClick}
            style={{
              width: 34,
              height: 34,
              display: "grid",
              placeItems: "center",
              borderRadius: 10,
              border: "1px solid rgba(0,0,0,0.12)",
              background: "rgba(255,255,255,0.95)",
              color: "#1f1f1f",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
            }}
          >
            {btn.icon}
          </button>
        ))}
      </div>

      {error && (
        <p className="map-warning" role="status">
          {error}
        </p>
      )}
    </div>
  );
}