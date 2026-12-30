import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { LocateFixed, MapPin, X } from "lucide-react";
import { DeliveryMap } from "./delivery-map";
import { storePickup } from "@/services/checkout-config";
import type { DeliveryLocation } from "@/services/checkout-service";
import { detectCoordinates, reverseLocation } from "@/services/location-service";

export function LocationModal({ location, onClose, onConfirm }: { location: DeliveryLocation | null; onClose: () => void; onConfirm: (location: DeliveryLocation) => void }) {
  const [selected, setSelected] = useState<DeliveryLocation>(location ?? { ...storePickup, address: "Choose your delivery pin · map starts in Addis Ababa" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const [lat, setLat] = useState(String(selected.lat));
  const [lng, setLng] = useState(String(selected.lng));
  useEffect(() => () => { sequence.current++; request.current?.abort(); }, []);
  async function select(lat: number, lng: number) {
    const current = ++sequence.current;
    request.current?.abort(); request.current = new AbortController();
    setSelected({ lat, lng, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` }); setLat(String(lat)); setLng(String(lng));
    setBusy(true); setError("");
    try { const result = await reverseLocation(lat,lng,request.current.signal); if (current === sequence.current) setSelected(result); }
    catch (e) { if (current === sequence.current) setError(e instanceof Error ? e.message : "Address unavailable. You can confirm the pin."); }
    finally { if (current === sequence.current) setBusy(false); }
  }
  async function locate() {
    setBusy(true); setError("");
    try { const p = await detectCoordinates(); await select(p.lat,p.lng); }
    catch (e) { setError(e instanceof Error ? e.message : "Location unavailable."); setBusy(false); }
  }
  return <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}><Dialog.Portal><Dialog.Overlay className="location-overlay" /><Dialog.Content className="location-sheet">
    <div className="location-sheet-handle" />
    <header className="journey-header"><Dialog.Title>Select Location</Dialog.Title><Dialog.Close className="journey-icon" aria-label="Close location selection"><X size={22} /></Dialog.Close></header>
    <Dialog.Description className="location-description">Drag the pin or tap the map to choose your doorstep.</Dialog.Description>
    <DeliveryMap location={selected} onSelect={(lat,lng) => void select(lat,lng)} />
    <button className="current-location-control" aria-label="Use current location" disabled={busy} onClick={() => void locate()}><LocateFixed size={21} /></button>
    <div className="location-sheet-footer"><div className="selected-location"><MapPin size={23} /><div><strong>{busy ? "Finding your address…" : selected.address}</strong><small>{selected.lat.toFixed(5)}, {selected.lng.toFixed(5)} · OpenStreetMap</small></div></div>
    <details className="coordinate-entry"><summary>Enter coordinates instead</summary><div><label>Latitude<input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} /></label><label>Longitude<input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} /></label></div><button className="journey-secondary" onClick={() => { const a=Number(lat),b=Number(lng); if (!Number.isFinite(a)||!Number.isFinite(b)||a < -90||a > 90||b < -180||b > 180) { setError("Enter valid geographic coordinates."); return; } void select(a,b); }}>Move pin</button></details>
    {error && <p className="journey-error" role="alert">{error}</p>}<div className="location-actions"><Dialog.Close className="journey-secondary">Cancel</Dialog.Close><button className="journey-primary" disabled={busy} onClick={() => onConfirm(selected)}>Confirm Location</button></div></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}