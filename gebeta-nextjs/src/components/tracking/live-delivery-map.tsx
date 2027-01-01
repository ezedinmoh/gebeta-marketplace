"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup, TileLayer } from "leaflet";
import { Crosshair, Globe2, Layers, Maximize2, Minus, Plus, Navigation } from "lucide-react";
import "leaflet/dist/leaflet.css";
import {
  ADDIS_ABABA_CENTER,
  formatFreshnessLabel,
  getMapLayers,
  type FreshnessLevel,
} from "@/lib/maps/map-config";
import {
  fetchRoadRoute,
  formatRouteDistance,
  formatRouteEta,
  type RouteResult,
} from "@/lib/maps/routing";

export interface MapMarkerStop {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export interface MapRiderMarker {
  assignmentId: string;
  name: string;
  status: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  freshness: FreshnessLevel;
  ageSeconds: number | null;
  receivedAt: string;
}

export interface LiveDeliveryMapProps {
  destination: { lat: number; lng: number; address: string } | null;
  pickups?: MapMarkerStop[];
  riders?: MapRiderMarker[];
  height?: string;
  onExpand?: () => void;
  showExpand?: boolean;
}

function makeCircleMarkerHtml(color: string, label: string, size = 32): string {
  return `<div style="background:${color};color:#fff;width:${size}px;height:${size}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.28);">${label}</div>`;
}

function makeRiderMarkerHtml(rider: MapRiderMarker): string {
  const isFresh = rider.freshness === "FRESH";
  const isStale = rider.freshness === "STALE" || rider.freshness === "UNAVAILABLE";
  const color = isFresh ? "#16a34a" : isStale ? "#6b7280" : "#d97706";
  const opacity = isStale ? "0.7" : "1";
  const ring = isFresh
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;border:2px solid #16a34a;opacity:.55;animation:ping 1.8s cubic-bezier(0,0,.2,1) infinite;"></span>`
    : "";
  const arrow =
    rider.heading !== null && Number.isFinite(rider.heading)
      ? `<span style="position:absolute;top:-7px;left:50%;transform:translateX(-50%) rotate(${Math.round(rider.heading)}deg);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:8px solid ${color};"></span>`
      : "";
  return `<div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;opacity:${opacity};">${ring}${arrow}<div style="background:${color};color:#fff;width:36px;height:36px;border-radius:9999px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);font-size:14px;font-weight:800;">🛵</div></div>`;
}

export function LiveDeliveryMap({
  destination,
  pickups = [],
  riders = [],
  height = "340px",
  onExpand,
  showExpand = false,
}: LiveDeliveryMapProps) {
  const layers = useMemo(() => getMapLayers(), []);
  const [activeLayerId, setActiveLayerId] = useState<"street" | "satellite">(layers[0]?.id ?? "street");
  const [tileError, setTileError] = useState(false);
  const [route, setRoute] = useState<RouteResult | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const tileLayerRef = useRef<TileLayer | null>(null);
  const overlayGroupRef = useRef<LayerGroup | null>(null);
  const hasFittedRef = useRef(false);

  const primaryRider = riders[0] ?? null;

  // Initialize Leaflet map once
  useEffect(() => {
    let cancelled = false;
    if (!containerRef.current) return;

    void import("leaflet").then((mod) => {
      if (cancelled || !containerRef.current) return;
      const L = mod.default ?? mod;
      leafletRef.current = L;

      const initialCenter: [number, number] = destination
        ? [destination.lat, destination.lng]
        : primaryRider
          ? [primaryRider.lat, primaryRider.lng]
          : ADDIS_ABABA_CENTER;

      const map = L.map(containerRef.current, {
        center: initialCenter,
        zoom: 14,
        zoomControl: false,
        attributionControl: true,
      });

      const layerCfg = layers.find((l) => l.id === activeLayerId) ?? layers[0]!;
      const tileLayer = L.tileLayer(layerCfg.url, {
        maxZoom: layerCfg.maxZoom,
        attribution: layerCfg.attribution,
        ...(layerCfg.subdomains ? { subdomains: layerCfg.subdomains } : {}),
      });
      tileLayer.on("tileerror", () => setTileError(true));
      tileLayer.on("load", () => setTileError(false));
      tileLayer.addTo(map);

      tileLayerRef.current = tileLayer;
      overlayGroupRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      window.setTimeout(() => map.invalidateSize(), 120);
    });

    const el = containerRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(() => mapRef.current?.invalidateSize())
        : null;
    if (ro && el) ro.observe(el);

    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
      hasFittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layer when user toggles (only when multiple compliant layers exist)
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    const cfg = layers.find((l) => l.id === activeLayerId) ?? layers[0]!;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const next = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    });
    next.on("tileerror", () => setTileError(true));
    next.on("load", () => setTileError(false));
    next.addTo(map);
    tileLayerRef.current = next;
  }, [activeLayerId, layers]);

  // Fetch road route when primary rider + destination exist
  useEffect(() => {
    if (!primaryRider || !destination) {
      setRoute(null);
      return;
    }
    const ac = new AbortController();
    void fetchRoadRoute(
      { lat: primaryRider.lat, lng: primaryRider.lng },
      { lat: destination.lat, lng: destination.lng },
      ac.signal,
    ).then((res) => {
      if (!ac.signal.aborted) setRoute(res);
    });
    return () => ac.abort();
  }, [primaryRider?.lat, primaryRider?.lng, destination?.lat, destination?.lng]);

  // Render markers & route polyline
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const group = overlayGroupRef.current;
    if (!map || !L || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    for (const stop of pickups) {
      boundsPoints.push([stop.lat, stop.lng]);
      L.marker([stop.lat, stop.lng], {
        icon: L.divIcon({
          className: "gebeta-store-marker",
          html: makeCircleMarkerHtml("#42104F", "S", 30),
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        title: stop.label,
      })
        .bindPopup(`<strong>${stop.label}</strong><br/>Pickup location`)
        .addTo(group);
    }

    if (destination) {
      boundsPoints.push([destination.lat, destination.lng]);
      L.marker([destination.lat, destination.lng], {
        icon: L.divIcon({
          className: "gebeta-dest-marker",
          html: makeCircleMarkerHtml("#dc2626", "D", 32),
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
        title: "Delivery destination",
      })
        .bindPopup(`<strong>Delivery destination</strong><br/>${destination.address}`)
        .addTo(group);
    }

    for (const rider of riders) {
      boundsPoints.push([rider.lat, rider.lng]);
      if (rider.accuracy && rider.accuracy > 0 && rider.accuracy <= 2000) {
        L.circle([rider.lat, rider.lng], {
          radius: rider.accuracy,
          color: rider.freshness === "FRESH" ? "#16a34a" : "#6b7280",
          fillOpacity: 0.08,
          weight: 1,
        }).addTo(group);
      }
      const freshnessText = formatFreshnessLabel(rider.freshness, rider.ageSeconds);
      L.marker([rider.lat, rider.lng], {
        icon: L.divIcon({
          className: "gebeta-rider-marker",
          html: makeRiderMarkerHtml(rider),
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        }),
        title: rider.name,
        zIndexOffset: 500,
      })
        .bindPopup(
          `<strong>${rider.name}</strong><br/>${freshnessText}${
            rider.accuracy ? `<br/>±${Math.round(rider.accuracy)}m accuracy` : ""
          }`,
        )
        .addTo(group);
    }

    if (primaryRider && destination) {
      if (route?.available && route.coordinates) {
        L.polyline(route.coordinates, {
          color: "#42104F",
          weight: 4,
          opacity: 0.9,
        }).addTo(group);
      } else {
        // Explicit fallback: dashed straight line when no routing provider is configured/reachable
        L.polyline(
          [
            [primaryRider.lat, primaryRider.lng],
            [destination.lat, destination.lng],
          ],
          {
            color: "#6b7280",
            weight: 3,
            dashArray: "6 8",
            opacity: 0.75,
          },
        ).addTo(group);
      }
    }

    if (!hasFittedRef.current && boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints, { padding: [42, 42], maxZoom: 16 });
      hasFittedRef.current = true;
    } else if (!hasFittedRef.current && boundsPoints.length === 1) {
      map.setView(boundsPoints[0]!, 15);
      hasFittedRef.current = true;
    }
  }, [destination, pickups, riders, primaryRider, route]);

  const fitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = [];
    for (const p of pickups) pts.push([p.lat, p.lng]);
    if (destination) pts.push([destination.lat, destination.lng]);
    for (const r of riders) pts.push([r.lat, r.lng]);
    if (pts.length >= 2) {
      map.fitBounds(pts, { padding: [42, 42], maxZoom: 16 });
    } else if (pts.length === 1) {
      map.setView(pts[0]!, 15);
    }
  };

  const focusRider = () => {
    if (!mapRef.current || !primaryRider) return;
    mapRef.current.setView([primaryRider.lat, primaryRider.lng], 16);
  };

  const freshnessBadge = primaryRider
    ? formatFreshnessLabel(primaryRider.freshness, primaryRider.ageSeconds)
    : "No live rider GPS yet";

  const etaLabel = route?.available ? formatRouteEta(route.durationSeconds) : null;
  const distLabel = route?.available ? formatRouteDistance(route.distanceMeters) : null;

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-black/10 bg-[#f5f2eb]"
      style={{ height }}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Live delivery map showing OpenStreetMap tiles, destination, pickup locations, and rider GPS"
      />

      {/* Top overlay: Freshness pill + optional layer toggle */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-[400] flex items-center justify-between gap-2">
        <div
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/95 px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur"
          role="status"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              primaryRider?.freshness === "FRESH"
                ? "animate-pulse bg-emerald-500"
                : primaryRider?.freshness === "DELAYED"
                  ? "bg-amber-500"
                  : "bg-gray-400"
            }`}
          />
          <span className="text-[#1f1622]">{freshnessBadge}</span>
        </div>

        {layers.length > 1 && (
          <div className="pointer-events-auto inline-flex items-center rounded-full border border-black/10 bg-white/95 p-0.5 shadow-sm backdrop-blur">
            {layers.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveLayerId(layer.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  activeLayerId === layer.id
                    ? "bg-[#42104F] text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {layer.id === "satellite" ? <Globe2 size={12} /> : <Layers size={12} />}
                {layer.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right controls: zoom, recenter, focus rider, expand */}
      <div className="pointer-events-auto absolute right-3 top-1/2 z-[400] flex -translate-y-1/2 flex-col gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white/95 text-[#42104F] shadow-sm hover:bg-white"
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white/95 text-[#42104F] shadow-sm hover:bg-white"
        >
          <Minus size={14} />
        </button>
        <button
          type="button"
          onClick={fitAll}
          aria-label="Fit all markers"
          title="Fit all markers"
          className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white/95 text-[#42104F] shadow-sm hover:bg-white"
        >
          <Crosshair size={14} />
        </button>
        {primaryRider && (
          <button
            type="button"
            onClick={focusRider}
            aria-label="Focus on rider"
            title="Focus on rider"
            className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white/95 text-[#42104F] shadow-sm hover:bg-white"
          >
            <Navigation size={14} />
          </button>
        )}
        {showExpand && onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label="Expand map"
            title="Expand map"
            className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white/95 text-[#42104F] shadow-sm hover:bg-white"
          >
            <Maximize2 size={14} />
          </button>
        )}
      </div>

      {/* Bottom status / route info */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2 pr-12">
        {primaryRider && destination && (
          <div className="pointer-events-auto rounded-full border border-black/10 bg-white/95 px-3 py-1 text-[11px] font-medium text-[#1f1622] shadow-sm backdrop-blur">
            {route?.available ? (
              <>
                {etaLabel ?? "ETA unavailable"}
                {distLabel ? ` · ${distLabel}` : ""}
              </>
            ) : (
              "Route unavailable · direct line shown"
            )}
          </div>
        )}
        {tileError && (
          <div className="pointer-events-auto rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-900 shadow-sm">
            Map tiles unavailable — coordinates still active
          </div>
        )}
      </div>
    </div>
  );
}
