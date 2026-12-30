import { useEffect, type RefObject } from "react";
import { prefersReducedMotion } from "@/lib/scroll-motion";

const TARGETS = ".market-product-card, .flash-card, .featured-store, .bundle-card, .coupon-ticket";

/**
 * Cursor-following light and a gentle tilt on cards, for mouse users only.
 * One delegated listener, throttled to animation frames, writes CSS variables
 * on the single card under the pointer.
 */
export function usePointerGlow(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const container = root.current;
    if (!container || prefersReducedMotion()) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let current: HTMLElement | null = null;
    let frame = 0;
    let x = 0;
    let y = 0;

    const release = () => {
      if (!current) return;
      current.classList.remove("is-pointer-lit");
      current.style.removeProperty("--tilt-x");
      current.style.removeProperty("--tilt-y");
      current = null;
    };
    const paint = () => {
      frame = 0;
      if (!current) return;
      const rect = current.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (x - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (y - rect.top) / rect.height));
      current.style.setProperty("--glow-x", `${(px * 100).toFixed(1)}%`);
      current.style.setProperty("--glow-y", `${(py * 100).toFixed(1)}%`);
      current.style.setProperty("--tilt-x", `${((0.5 - py) * 5).toFixed(2)}deg`);
      current.style.setProperty("--tilt-y", `${((px - 0.5) * 6).toFixed(2)}deg`);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = (event.target instanceof Element ? event.target.closest<HTMLElement>(TARGETS) : null) ?? null;
      if (target !== current) {
        release();
        current = target;
        current?.classList.add("is-pointer-lit");
      }
      if (!current) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };

    container.addEventListener("pointermove", move, { passive: true });
    container.addEventListener("pointerleave", release);
    return () => {
      container.removeEventListener("pointermove", move);
      container.removeEventListener("pointerleave", release);
      cancelAnimationFrame(frame);
      release();
    };
  }, [root]);
}
