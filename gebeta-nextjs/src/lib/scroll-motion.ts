/**
 * One passive scroll listener for the whole app. Subscribers are called at most
 * once per animation frame with the current position and a smoothed velocity,
 * so scroll-linked effects never fight each other or force extra layout work.
 */
export type ScrollFrame = {
  /** Current window.scrollY. */
  y: number;
  /** Signed, clamped velocity in px per ms (positive = scrolling down). */
  velocity: number;
  /** 0..1 progress through the document. */
  progress: number;
};

type Subscriber = (frame: ScrollFrame) => void;

const subscribers = new Set<Subscriber>();
let listening = false;
let frameRequested = false;
let lastY = 0;
let lastTime = 0;
let velocity = 0;

function measure(): ScrollFrame {
  const now = performance.now();
  const y = window.scrollY;
  const elapsed = now - lastTime;
  // Ignore stale gaps (first scroll after a pause) so velocity never spikes.
  const instant = elapsed > 0 && elapsed < 120 ? (y - lastY) / elapsed : 0;
  velocity = Math.max(-4, Math.min(4, instant));
  lastY = y;
  lastTime = now;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return { y, velocity, progress: max > 0 ? Math.min(1, Math.max(0, y / max)) : 0 };
}

function onScroll() {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(() => {
    frameRequested = false;
    const frame = measure();
    for (const subscriber of subscribers) subscriber(frame);
  });
}

export function subscribeScroll(subscriber: Subscriber): () => void {
  if (typeof window === "undefined") return () => undefined;
  subscribers.add(subscriber);
  if (!listening) {
    lastY = window.scrollY;
    lastTime = performance.now();
    window.addEventListener("scroll", onScroll, { passive: true });
    listening = true;
  }
  return () => {
    subscribers.delete(subscriber);
    if (!subscribers.size && listening) {
      window.removeEventListener("scroll", onScroll);
      listening = false;
    }
  };
}

/** Latest measured velocity (px/ms); decays to 0 shortly after scrolling stops. */
export function currentScrollSpeed(): number {
  if (typeof window === "undefined") return 0;
  return performance.now() - lastTime > 140 ? 0 : Math.abs(velocity);
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
