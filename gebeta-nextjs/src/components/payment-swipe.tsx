import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { formatPrice } from "@/lib/catalog";

export function PaymentSwipe({ total, transfer = false, disabled = false, onComplete }: { total: number; transfer?: boolean; disabled?: boolean; onComplete: () => Promise<boolean> }) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const dragged = useRef(false);
  const suppressClick = useRef(false);
  const positionRef = useRef(0);
  const lock = useRef(false);
  const [max, setMax] = useState(240);
  const [position, setPosition] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const label = `${transfer ? "Swipe or tap to place order" : "Swipe or tap to save order"} ${formatPrice(total)}`;

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const resize = () => setMax(Math.max(0, element.clientWidth - 64));
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function update(value: number) {
    positionRef.current = value;
    setPosition(value);
  }

  async function complete() {
    if (lock.current || disabled) return;
    lock.current = true;
    setError(false);
    setSaving(true);
    update(max);
    try { if (navigator.vibrate) navigator.vibrate(18); } catch { /* Haptics are optional. */ }
    try {
      const success = await onComplete();
      if (!success) throw new Error("Order not saved");
    } catch {
      setError(true);
      setSaving(false);
      update(0);
      lock.current = false;
      window.setTimeout(() => setError(false), 1800);
    }
  }

  const progress = max ? position / max : 0;
  return (
    <div className="payment-swipe-wrap">
      <div ref={track} className={`payment-swipe-v3 ${error ? "has-error" : ""} ${saving ? "is-saving" : ""}`}>
        <button type="button" className="payment-swipe-hit-area" aria-label={label} disabled={disabled || saving} onClick={() => void complete()} />
        <div className="payment-swipe-fill" style={{ width: position + 64 }} />
        <span className="payment-swipe-label" style={{ opacity: 1 - progress * 1.25, transform: `translateX(${progress * 18}px)` }}>{label}<ArrowRight size={16} /></span>
        <button
          type="button"
          className="payment-swipe-thumb"
          role="slider"
          aria-label={`${label}. Drag, or press Enter to confirm.`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-valuetext={saving ? "Placing order" : `${Math.round(progress * 100)} percent`}
          disabled={disabled || saving}
          style={{ transform: `translateX(${position}px)` }}
          onPointerDown={(event) => {
            if (lock.current || disabled) return;
            start.current = event.clientX - positionRef.current;
            dragged.current = false;
            suppressClick.current = false;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (start.current === null || lock.current) return;
            const next = Math.min(max, Math.max(0, event.clientX - start.current));
            if (Math.abs(next - positionRef.current) > 3) dragged.current = true;
            update(next);
          }}
          onPointerUp={() => {
            if (start.current === null) return;
            start.current = null;
            suppressClick.current = dragged.current;
            if (positionRef.current >= max * 0.85) void complete();
            else update(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            suppressClick.current = dragged.current;
            if (!lock.current) update(0);
          }}
          onClick={() => {
            if (suppressClick.current) { suppressClick.current = false; return; }
            void complete();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void complete(); }
            if (event.key === "ArrowRight") { event.preventDefault(); update(Math.min(max, positionRef.current + max * 0.1)); }
            if (event.key === "ArrowLeft") { event.preventDefault(); update(Math.max(0, positionRef.current - max * 0.1)); }
            if (event.key === "Home") { event.preventDefault(); update(0); }
            if (event.key === "End") { event.preventDefault(); update(max); }
          }}
        >{saving ? <LoaderCircle className="swipe-spinner" size={22} /> : progress >= 0.85 ? <Check size={23} /> : <ArrowRight size={23} />}</button>
      </div>
      <small role={error ? "alert" : undefined}>{error ? "We couldn’t place the order. Please try again." : "Review your total and delivery details before confirming."}</small>
    </div>
  );
}
