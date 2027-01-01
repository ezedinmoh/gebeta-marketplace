/**
 * Centralized map & tile provider configuration for Gebeta Marketplace.
 * Matches Liyu Cafe's free Google Maps Roadmap + Satellite Hybrid layers.
 */

export interface MapLayerConfig {
  id: "street" | "satellite";
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string[];
}

export const GOOGLE_ROADMAP_TILE_URL =
  "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
export const GOOGLE_SATELLITE_HYBRID_TILE_URL =
  "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
export const GOOGLE_TILE_SUBDOMAINS = ["0", "1", "2", "3"];
export const GOOGLE_MAPS_ATTRIBUTION =
  '&copy; <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer">Google Maps</a>';

export function getMapLayers(): MapLayerConfig[] {
  const streetUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || GOOGLE_ROADMAP_TILE_URL;
  const streetAttribution =
    process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION?.trim() || GOOGLE_MAPS_ATTRIBUTION;

  const satelliteUrl =
    process.env.NEXT_PUBLIC_MAP_SATELLITE_TILE_URL?.trim() ||
    GOOGLE_SATELLITE_HYBRID_TILE_URL;
  const satelliteAttribution =
    process.env.NEXT_PUBLIC_MAP_SATELLITE_ATTRIBUTION?.trim() ||
    GOOGLE_MAPS_ATTRIBUTION;

  return [
    {
      id: "street",
      label: "Map",
      url: streetUrl,
      attribution: streetAttribution,
      maxZoom: 20,
      subdomains: streetUrl.includes("{s}") ? GOOGLE_TILE_SUBDOMAINS : undefined,
    },
    {
      id: "satellite",
      label: "Satellite",
      url: satelliteUrl,
      attribution: satelliteAttribution,
      maxZoom: 20,
      subdomains: satelliteUrl.includes("{s}") ? GOOGLE_TILE_SUBDOMAINS : undefined,
    },
  ];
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
