/**
 * Centralized map & tile provider configuration for Gebeta Marketplace.
 * Respects OpenStreetMap attribution and provider terms.
 * Never hardcode unofficial Google tile endpoints or label street tiles as satellite.
 */

export interface MapLayerConfig {
  id: "street" | "satellite";
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string[];
}

const DEFAULT_OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const DEFAULT_OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';

export function getMapLayers(): MapLayerConfig[] {
  const streetUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || DEFAULT_OSM_TILE_URL;
  const streetAttribution =
    process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION?.trim() || DEFAULT_OSM_ATTRIBUTION;

  const layers: MapLayerConfig[] = [
    {
      id: "street",
      label: "Map",
      url: streetUrl,
      attribution: streetAttribution,
      maxZoom: 19,
    },
  ];

  // Satellite imagery is ONLY exposed when an explicitly compliant provider is configured.
  const satelliteUrl = process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_URL?.trim();
  const satelliteAttribution =
    process.env.NEXT_PUBLIC_MAP_SATELLITE_ATTRIBUTION?.trim();
  if (satelliteUrl && satelliteAttribution) {
    layers.push({
      id: "satellite",
      label: "Satellite",
      url: satelliteUrl,
      attribution: satelliteAttribution,
      maxZoom: 19,
    });
  }

  return layers;
}

export const ADDIS_ABABA_CENTER: [number, number] = [9.0192, 38.7525];

export type FreshnessLevel = "FRESH" | "DELAYED" | "STALE" | "UNAVAILABLE";

export function formatFreshnessLabel(
  freshness: FreshnessLevel,
  ageSeconds: number | null,
): string {
  if (freshness === "UNAVAILABLE" || ageSeconds === null) {
    return "Location unavailable";
  }
  if (freshness === "FRESH") {
    return ageSeconds <= 10 ? "Live · Updated just now" : `Live · Updated ${ageSeconds}s ago`;
  }
  if (ageSeconds < 60) {
    return `Delayed · Updated ${ageSeconds}s ago`;
  }
  const mins = Math.floor(ageSeconds / 60);
  if (freshness === "DELAYED") {
    return `Delayed · Updated ${mins} min ago`;
  }
  return `Stale · Last updated ${mins} min ago`;
}
