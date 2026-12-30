import type { CartItem } from "./juices";
import { coupons, type Vendor } from "./catalog";
import { normalizePromo } from "./commerce";

export const deliveryZones = [
  { name: "Bole", fee: 0, minutes: 0 },
  { name: "Kazanchis", fee: 10, minutes: 2 },
  { name: "Piassa", fee: 15, minutes: 3 },
  { name: "CMC", fee: 25, minutes: 5 },
  { name: "Sarbet", fee: 15, minutes: 3 },
] as const;
export const paymentMethods = ["Telebirr", "CBE Birr", "Cash on delivery"] as const;

export function promoDetails(cart: CartItem[], promo = "") {
  const code = normalizePromo(promo);
  if (!code) return { code: "", valid: false, discount: 0, message: "" };
  const coupon = coupons.find((item) => normalizePromo(item.id) === code);
  if (!coupon) return { code, valid: false, discount: 0, message: "That promo code is not recognised." };
  const storeSubtotal = cart.filter((item) => item.juice.vendorId === coupon.vendorId).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  if (!storeSubtotal) return { code, valid: false, discount: 0, message: "This code belongs to a store that is not in your cart." };
  if (storeSubtotal < coupon.minimum) return { code, valid: false, discount: 0, message: `Add ${coupon.minimum - storeSubtotal} ETB more from this store to use ${code}.` };
  return { code, valid: true, discount: Math.min(coupon.amount, storeSubtotal), message: `${coupon.amount} ETB store discount applied.` };
}

export function deliveryQuote(cart: CartItem[], vendors: Vendor[], zone: string, promo = "") {
  const area = deliveryZones.find((z) => z.name === zone);
  if (!area) throw new Error("Unsupported delivery zone");
  const promotion = promoDetails(cart, promo);
  const groups = [...new Set(cart.map((i) => i.juice.vendorId))].map((id) => {
    const vendor = vendors.find((v) => v.id === id);
    const items = cart.filter((i) => i.juice.vendorId === id);
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const coupon = coupons.find((item) => normalizePromo(item.id) === promotion.code && item.vendorId === id);
    return {
      vendorId: id,
      name: vendor?.name ?? "Store",
      fee: (vendor?.deliveryFee ?? 40) + area.fee,
      minutes: parseInt(vendor?.deliveryTime ?? "25") + area.minutes,
      subtotal,
      discount: promotion.valid && coupon ? promotion.discount : 0,
      items,
    };
  });
  const subtotal = groups.reduce((s, g) => s + g.subtotal, 0);
  const delivery = groups.reduce((s, g) => s + g.fee, 0);
  const discount = groups.reduce((sum, group) => sum + group.discount, 0);
  return { groups, subtotal, delivery, discount, total: subtotal + delivery - discount, promotion };
}
