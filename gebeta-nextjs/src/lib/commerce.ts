import type { Product } from "./catalog";
import type { CartItem } from "./juices";

export function recommendationsFor(cart: CartItem[], products: Product[], limit = 3): Product[] {
  const inCart = new Set(cart.map((item) => item.juice.id));
  const desired = new Set<Product["family"]>();
  for (const item of cart) {
    const family = item.juice.family;
    if (["Burgers & fries", "Pizza", "Ethiopian & fasting"].includes(family)) desired.add("Juices & smoothies");
    if (family === "Juices & smoothies") desired.add("Desserts & bakery");
    if (family === "Coffee") desired.add("Desserts & bakery");
    if (family === "Desserts & bakery") desired.add("Coffee");
  }
  const ranked = products.filter((product) => product.available !== false && !inCart.has(product.id)).toSorted((a, b) => b.sold - a.sold);
  const paired = ranked.filter((product) => desired.has(product.family));
  return [...paired, ...ranked.filter((product) => !paired.includes(product))].slice(0, limit);
}

export function normalizePromo(value: string): string {
  return value.trim().toUpperCase().replace(/[\s_-]/g, "");
}
