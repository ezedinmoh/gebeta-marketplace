import { useEffect, type RefObject } from "react";
import { currentScrollSpeed, prefersReducedMotion } from "@/lib/scroll-motion";

const BLOCKS = "[data-reveal]";
const GROUPS = "[data-reveal-group]";
const MAX_STAGGER = 7;

/**
 * Reveals content once as it scrolls into view.
 * - Anything already on screen (or above it) is never hidden.
 * - A group reveals all of its children together with a short stagger, so
 *   horizontally scrolling rows never leave hidden cards behind.
 * - During a fast fling the content simply appears, so nothing looks empty.
 * - The helper classes are removed afterwards so hover effects stay crisp.
 */
export function useScrollReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const container = root.current;
    if (!container || prefersReducedMotion() || !("IntersectionObserver" in window)) return;

    const timers = new Set<number>();
    const pending = new Map<Element, HTMLElement[]>();
    const registered = new WeakSet<HTMLElement>();
    const prepared = new Set<HTMLElement>();
    const fold = window.innerHeight * 0.9;

    const hide = (element: HTMLElement, index: number) => {
      element.style.setProperty("--reveal-i", String(Math.min(index, MAX_STAGGER)));
      element.classList.add("reveal");
      prepared.add(element);
    };
    const clean = (element: HTMLElement) => {
      element.classList.remove("reveal", "is-in", "reveal-now");
      element.style.removeProperty("--reveal-i");
      prepared.delete(element);
    };
    const show = (elements: HTMLElement[], instant: boolean) => {
      for (const element of elements) {
        if (instant) clean(element);
        else element.classList.add("is-in");
      }
      if (instant) return;
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        elements.forEach(clean);
      }, 1100);
      timers.add(timer);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const fast = currentScrollSpeed() > 2.4;
        for (const entry of entries) {
          const elements = pending.get(entry.target);
          if (!elements) continue;
          // Scrolled past without ever intersecting (jump links): show at once.
          const passed = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
          if (!entry.isIntersecting && !passed) continue;
          pending.delete(entry.target);
          observer.unobserve(entry.target);
          show(elements, fast || passed);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0 },
    );

    const register = (trigger: HTMLElement, elements: HTMLElement[]) => {
      if (registered.has(trigger)) return;
      registered.add(trigger);
      if (!elements.length || trigger.getBoundingClientRect().top < fold) return;
      elements.forEach(hide);
      pending.set(trigger, elements);
      observer.observe(trigger);
    };

    const scan = () => {
      container.querySelectorAll<HTMLElement>(BLOCKS)
        .forEach((element) => register(element, [element]));
      container.querySelectorAll<HTMLElement>(GROUPS)
        .forEach((group) => {
          const children = Array.from(group.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
          if (!children.length) return;
          // Catalog rows can receive cards after their first render.
          if (registered.has(group)) {
            if (pending.has(group)) {
              children.filter(child => !prepared.has(child)).forEach(hide);
              pending.set(group, children);
            }
            return;
          }
          register(group, children);
        });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      pending.forEach((elements) => elements.forEach(clean));
      pending.clear();
      prepared.forEach(clean);
    };
  }, [root]);
}
