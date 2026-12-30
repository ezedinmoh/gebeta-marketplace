/** Remembers the page a customer opened a product from, so Back always returns there. */
const KEY = "gebeta.product-origin.v1";

export type ProductOrigin = { href: string; index: number | null };

export const isProductPath = (pathname: string) => /^\/product\/[^/]+\/?$/.test(pathname);

export function rememberProductOrigin(origin: ProductOrigin) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(origin));
  } catch {
    /* Storage unavailable: Back falls back to Home. */
  }
}

export function clearProductOrigin() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function readProductOrigin(): ProductOrigin | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || !("href" in value)) return null;
    if (typeof value.href !== "string" || !value.href.startsWith("/") || value.href.startsWith("//")) return null;
    return { href: value.href, index: "index" in value && typeof value.index === "number" ? value.index : null };
  } catch {
    return null;
  }
}

/**
 * Decides what Back does on a product page: step back through history when the origin
 * is the entry right before this one, otherwise open the origin (or Home) in place.
 */
export function productBackAction(origin: ProductOrigin | null, currentIndex: number | null): { kind: "history" } | { kind: "navigate"; href: string } {
  if (origin && origin.index !== null && currentIndex !== null && origin.index === currentIndex - 1) return { kind: "history" };
  return { kind: "navigate", href: origin?.href ?? "/" };
}
