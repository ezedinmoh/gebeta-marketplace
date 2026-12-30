import { getVendor, juiceProducts, type Product } from "./catalog";

export const juices = juiceProducts;
export type Juice = Product;
export type Size = "S" | "M" | "L";
export type CartItem = { juice: Product; size: Size; quantity: number; unitPrice: number };
export const volumes: Record<Size, number> = { S: 250, M: 350, L: 500 };

export function unitPrice(juice: Product, size: Size) {
  const base = juice.detailPrice ?? juice.price;
  if (juice.sizePrices) return juice.sizePrices[size];
  if ((juice.category === "Juices" || juice.category === "Drinks" || juice.category === "Coffee") && size === "S") return base - 20;
  if ((juice.category === "Juices" || juice.category === "Drinks" || juice.category === "Coffee") && size === "L") return base + 30;
  return base;
}
export function changeQuantity(quantity: number, delta: number) {
  return Math.max(1, Math.min(20, quantity + delta));
}
export function addItem(cart: CartItem[], item: CartItem): CartItem[] {
  const match = cart.find((i) => i.juice.id === item.juice.id && i.size === item.size);
  return match
    ? cart.map((i) =>
        i === match ? { ...i, quantity: changeQuantity(i.quantity, item.quantity) } : i,
      )
    : [...cart, item];
}
export function cartTotals(cart: CartItem[]) {
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const vendorCount = new Set(cart.map((item) => item.juice.vendorId)).size;
  const delivery = cart.length ? vendorCount * 40 : 0;
  return { subtotal, delivery, total: subtotal + delivery };
}
export function cartByVendor(cart: CartItem[]) {
  return Object.entries(
    cart.reduce<Record<string, CartItem[]>>((groups, item) => {
      const id = item.juice.vendorId;
      return { ...groups, [id]: [...(groups[id] ?? []), item] };
    }, {}),
  ).map(([vendorId, items]) => ({
    vendor: getVendor(vendorId),
    items,
    subtotal: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
  }));
}
