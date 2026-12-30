import { getVendor, products, vendors, type Product, type Vendor } from "./catalog";

export type CatalogFilters = {
  q?: string | undefined;
  category?: string | undefined;
  collection?: string | undefined;
  sort?: string | undefined;
  max?: number | undefined;
  rating?: number | undefined;
  time?: number | undefined;
  free?: string | undefined;
  fasting?: string | undefined;
  store?: string | undefined;
};

export function filterProducts(filters: CatalogFilters, source: Product[] = products, sourceVendors: Vendor[] = vendors) {
  const query = (filters.q ?? "").trim().toLowerCase();
  const category = filters.category ?? "all";
  const filtered = source.filter((product) => {
    const vendor = sourceVendors.find((item) => item.id === product.vendorId) ?? getVendor(product.vendorId);
    const matchesQuery =
      `${product.name} ${product.amharic} ${product.ingredient} ${vendor?.name ?? ""}`
        .toLowerCase()
        .includes(query);
    const matchesCategory =
      category === "all" ||
      product.category.toLowerCase() === category.toLowerCase() ||
      (category === "under-200" && product.price < 200) ||
      (category === "top-rated" && product.rating >= 4.8) ||
      (category === "new" && product.isNew) ||
      (category === "free-delivery" && product.freeDelivery);
    const matchesCollection =
      !filters.collection ||
      (filters.collection === "foods" &&
        ["Burgers", "Pizza", "Ethiopian", "Bakery", "Desserts"].includes(product.category)) ||
      (filters.collection === "drinks" &&
        ["Juices", "Coffee", "Drinks"].includes(product.category)) ||
      (filters.collection === "fasting" && product.fasting) ||
      (filters.collection === "groceries" && product.category === "Groceries");
    return (
      matchesQuery &&
      matchesCategory &&
      matchesCollection &&
      (!filters.max || product.price <= filters.max) &&
      (!filters.rating || product.rating >= filters.rating) &&
      (!filters.time || product.deliveryTime <= filters.time) &&
      (filters.free !== "1" || product.freeDelivery) &&
      (filters.fasting !== "1" || product.fasting) &&
      (!filters.store || product.vendorId === filters.store)
    );
  });
  return filtered.toSorted((a, b) => {
    switch (filters.sort) {
      case "price-low":
        return a.price - b.price;
      case "price-high":
        return b.price - a.price;
      case "fastest":
        return a.deliveryTime - b.deliveryTime;
      case "rating":
        return b.rating - a.rating;
      case "newest":
        return Number(b.isNew) - Number(a.isNew);
      default:
        return b.sold - a.sold;
    }
  });
}

export function activeFilterCount(filters: CatalogFilters) {
  return [
    filters.max,
    filters.rating,
    filters.time,
    filters.free === "1" ? 1 : 0,
    filters.fasting === "1" ? 1 : 0,
    filters.store,
  ].filter(Boolean).length;
}

export function selectSavedProducts(source: Product[], favorites: string[], saved?: string) {
  return saved === "1" ? source.filter((product) => favorites.includes(product.id)) : source;
}
