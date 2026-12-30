import { unitPrice, type CartItem } from "./juices";
import type { Product } from "./catalog";
import type { Order } from "@/services/types";

export function profileStats(orders: Order[], now = new Date()) {
  const paid = orders.filter((order) => order.status !== "cancelled" && (order.checkout?.paymentStatus === "PAID" || (!order.checkout && order.status === "delivered")));
  const ratings = orders.flatMap((order) => order.checkout?.rating ? [order.checkout.rating] : []);
  const month = paid.filter((order) => { const date = new Date(order.created_at); return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear(); });
  return { count: orders.length, spent: paid.reduce((sum, order) => sum + order.subtotal + order.delivery_fee, 0), monthSpent: month.reduce((sum, order) => sum + order.subtotal + order.delivery_fee, 0), monthCount: month.length, rating: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : 0, methods: new Set(paid.map((order) => order.payment_method)).size };
}
export function reorderItems(order: Order, products: Product[], cart: CartItem[]): CartItem[] {
  const next = cart.map((line) => ({ ...line }));
  for (const item of order.items) {
    const product = products.find((entry) => entry.id === item.productId && entry.available !== false);
    if (!product) continue;
    const index = next.findIndex((line) => line.juice.id === product.id && line.size === item.size);
    if (index >= 0) next[index] = { ...next[index]!, quantity: Math.min(20, next[index]!.quantity + item.quantity) };
    else next.push({ juice: product, size: item.size, quantity: Math.min(20, item.quantity), unitPrice: unitPrice(product, item.size) });
  }
  return next;
}
export function passwordStrength(value: string) { return [value.length >= 8, /[a-z]/.test(value) && /[A-Z]/.test(value), /\d/.test(value), /[^a-zA-Z0-9]/.test(value)].filter(Boolean).length; }
export function normalizedEthiopianPhone(value: string) {
  const cleaned = value.replace(/[\s()-]/g, "");
  if (!/^(?:\+251|0)[1-9]\d{8}$/.test(cleaned)) throw new Error("Use an Ethiopian phone number, e.g. +251911234567.");
  return cleaned.startsWith("0") ? `+251${cleaned.slice(1)}` : cleaned;
}
