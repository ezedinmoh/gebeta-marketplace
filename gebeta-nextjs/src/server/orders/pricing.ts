import { deliveryZones } from "../../lib/delivery";
/**
 * Backend-authoritative pricing rules shared by the quote endpoint and checkout placement.
 * Mirrors the storefront pricing libraries (`src/lib/delivery.ts`, `src/lib/juices.ts`,
 * `src/lib/commerce.ts`) so server and client never disagree about money.
 */
export class PricingError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "PricingError";
  }
}
export const PAYMENT_METHODS = [
  "Chapa",
  "Direct Bank Transfer",
  "Telebirr",
  "CBE Birr",
  "Cash on delivery",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
/** Transfer destinations mirrored from `src/services/checkout-config.ts` (client-only module). */
export const TRANSFER_PROVIDER_IDS = ["cbe-birr", "telebirr", "cbe-mobile", "boa"] as const;
export const PHONE_PATTERN = /^(?:\+251|0)[1-9][0-9]{8}$/;
export const CURRENCY = "ETB";
/** Payment.provider values recorded on Payment rows. Chapa is recorded only, never integrated. */
const PROVIDER_FOR_METHOD: Record<string, string> = {
  Chapa: "chapa",
  "Direct Bank Transfer": "bank_transfer",
  Telebirr: "telebirr",
  "CBE Birr": "cbe_birr",
  "Cash on delivery": "cash",
};
export function paymentProviderFor(method: string): string {
  return PROVIDER_FOR_METHOD[method] ?? "cash";
}
const SIZED_CATEGORY_NAMES = new Set(["Juices", "Drinks", "Coffee"]);
export type Size = "S" | "M" | "L";
export type SizePriceMap = { S: number; M: number; L: number };
export function parseSizePrices(json: string | null | undefined): SizePriceMap | null {
  if (!json) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const map = parsed as Record<string, unknown>;
  const sizes: Size[] = ["S", "M", "L"];
  const result = {} as SizePriceMap;
  for (const size of sizes) {
    const value = map[size];
    if (!Number.isInteger(value) || (value as number) < 0) return null;
    result[size] = value as number;
  }
  return result;
}
/** Resolves the charged unit price for a product/size pair, mirroring `unitPrice` in `src/lib/juices.ts`. */
export function resolveUnitPrice(
  product: { price: number; sizePrices: string | null },
  size: Size | null,
  categoryName?: string | null,
): number {
  const explicit = parseSizePrices(product.sizePrices);
  if (explicit) {
    if (!size) return explicit.M;
    if (!(size in explicit)) throw new PricingError("INVALID_SIZE", "Choose an available size for this product.", 400);
    return explicit[size];
  }
  if (!size || size === "M") return product.price;
  if (SIZED_CATEGORY_NAMES.has(categoryName ?? "")) {
    return size === "S" ? product.price - 20 : product.price + 30;
  }
  throw new PricingError("INVALID_SIZE", "This product is not available in the selected size.", 400);
}
export function zoneSurcharge(zone: string) {
  const area = deliveryZones.find((candidate) => candidate.name.toLowerCase() === zone.trim().toLowerCase());
  if (!area) {
    throw new PricingError("INVALID_ZONE", "Select one of the supported delivery zones.", 400);
  }
  return area;
}
export type PricedItem = {
  productId: string;
  businessId: string;
  name: string;
  image: string | null;
  size: Size | null;
  quantity: number;
  unitPrice: number;
  currency: string;
};
export type SellerQuote = {
  businessId: string;
  businessName: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  deliveryMinutes: number;
  items: PricedItem[];
};
export type CartQuote = {
  groups: SellerQuote[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  deliveryMinutes: number;
  currency: string;
};
export function quoteTotals(groups: SellerQuote[]): Omit<CartQuote, "groups" | "currency"> {
  const subtotal = groups.reduce((sum, group) => sum + group.subtotal, 0);
  const deliveryFee = groups.reduce((sum, group) => sum + group.deliveryFee, 0);
  const discount = groups.reduce((sum, group) => sum + group.discount, 0);
  const serviceFee = groups.reduce((sum, group) => sum + group.serviceFee, 0);
  return {
    subtotal,
    deliveryFee,
    discount,
    serviceFee,
    total: subtotal + deliveryFee + serviceFee - discount,
    deliveryMinutes: groups.reduce((max, group) => Math.max(max, group.deliveryMinutes), 0),
  };
}
