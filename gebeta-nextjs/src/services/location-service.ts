import { locationSchema, type DeliveryLocation } from "./checkout-service";
export async function reverseLocation(lat: number, lng: number, signal?: AbortSignal): Promise<DeliveryLocation> {
  locationSchema.parse({ lat, lng, address: "" });
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17`, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Address lookup is unavailable. Coordinates can still be confirmed; enter a delivery landmark.");
  const data: unknown = await response.json();
  const address = data && typeof data === "object" && "display_name" in data && typeof data.display_name === "string" ? data.display_name : "";
  return { lat, lng, address: address.slice(0, 500) || `${lat.toFixed(5)}, ${lng.toFixed(5)}` };
}
export function detectCoordinates(): Promise<{lat: number; lng: number}> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("Your browser does not support location. Select a pin on the map instead.")); return; }
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), (e) => reject(new Error(e.code === 1 ? "Location permission was denied. Enable it in your browser, or select on the map." : "Could not find your location. Try again or select on the map.")), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}