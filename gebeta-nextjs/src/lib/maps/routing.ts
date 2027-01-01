export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteResult {
  available: boolean;
  /** Array of [lat, lng] coordinates along the road route when available. */
  coordinates: Array<[number, number]> | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  calculatedAt: string;
  provider: string | null;
}

const routeCache = new Map<string, { expiresAt: number; result: RouteResult }>();
const CACHE_TTL_MS = 30_000;

function cacheKey(from: LatLng, to: LatLng): string {
  // Quantize to ~11m (4 decimal places) to avoid re-fetching on tiny GPS jitter.
  return `${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
}

/**
 * Fetches a road route between two coordinates via an OSRM-compatible routing provider
 * configured by `NEXT_PUBLIC_ROUTING_API_URL`.
 * Falls back gracefully with `available: false` when unconfigured or unreachable.
 */
export async function fetchRoadRoute(
  from: LatLng,
  to: LatLng,
  signal?: AbortSignal,
): Promise<RouteResult> {
  const now = Date.now();
  const key = cacheKey(from, to);
  const cached = routeCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  const baseUrl = process.env.NEXT_PUBLIC_ROUTING_API_URL?.trim();
  const unavailable: RouteResult = {
    available: false,
    coordinates: null,
    distanceMeters: null,
    durationSeconds: null,
    calculatedAt: new Date(now).toISOString(),
    provider: null,
  };

  if (!baseUrl) {
    return unavailable;
  }

  try {
    const cleanBase = baseUrl.replace(/\/$/, "");
    const url = `${cleanBase}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) return unavailable;
    const data = (await response.json()) as {
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };
    const route = data.routes?.[0];
    const rawCoords = route?.geometry?.coordinates;
    if (!route || !Array.isArray(rawCoords) || rawCoords.length < 2) {
      return unavailable;
    }
    const result: RouteResult = {
      available: true,
      // GeoJSON is [lng, lat]; Leaflet expects [lat, lng].
      coordinates: rawCoords.map(([lng, lat]) => [lat, lng]),
      distanceMeters: typeof route.distance === "number" ? route.distance : null,
      durationSeconds: typeof route.duration === "number" ? route.duration : null,
      calculatedAt: new Date().toISOString(),
      provider: "osrm",
    };
    routeCache.set(key, { expiresAt: now + CACHE_TTL_MS, result });
    return result;
  } catch {
    return unavailable;
  }
}

export function formatRouteEta(durationSeconds: number | null): string | null {
  if (durationSeconds === null || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return null;
  }
  const mins = Math.max(1, Math.round(durationSeconds / 60));
  return `~${mins} min (est.)`;
}

export function formatRouteDistance(distanceMeters: number | null): string | null {
  if (distanceMeters === null || !Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return null;
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}
