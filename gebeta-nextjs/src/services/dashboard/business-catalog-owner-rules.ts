import type { Product, Vendor } from "@/lib/catalog";
import type { Order } from "../types";
import { collectOwnerBranches, resolveOrderBranchId } from "./business-dashboard-metrics";
import { getEffectiveMenus, getPublicationStatus } from "./catalog-rules";
import { fromSantim, toSantim } from "./finance-rules";
import type { BusinessMenu } from "./types";

export type BusinessProductsSection =
  | "overview"
  | "all"
  | "menus"
  | "availability"
  | "pricing"
  | "bulk"
  | "performance"
  | "requests";

export const OWNER_MIN_OVERRIDE_PRICE = 1;
export const OWNER_MAX_OVERRIDE_PRICE = 500000;

export function isGloballyLockedProduct(product: Product): boolean {
  const pub = getPublicationStatus(product);
  return pub !== "published";
}

export function getBranchAvail(
  product: Product,
  branchId: string,
): "available" | "unavailable" | "out_of_stock" {
  // Global catalog status always takes priority over branch availability.
  if (isGloballyLockedProduct(product)) return "unavailable";
  if (branchId === "all") return product.available === false ? "unavailable" : "available";
  const scoped = product.branchSettings?.[branchId]?.availability ?? product.branchAvailability?.[branchId];
  if (scoped) return scoped;
  return product.available === false ? "unavailable" : "available";
}

export function getBranchEffectivePrice(
  product: Product,
  branchId: string,
): { price: number; isOverride: boolean; globalPrice: number } {
  const override = product.branchSettings?.[branchId]?.price;
  if (override !== undefined && Number.isFinite(override) && override > 0) {
    return { price: override, isOverride: true, globalPrice: product.price };
  }
  return { price: product.price, isOverride: false, globalPrice: product.price };
}

export function hasAnyPriceOverride(product: Product, branchId = "all"): boolean {
  if (branchId !== "all") return product.branchSettings?.[branchId]?.price !== undefined;
  return product.branchSettings ? Object.values(product.branchSettings).some((s) => s.price !== undefined) : false;
}

export function countBranchesOffering(product: Product, branchIds: string[]): number {
  if (isGloballyLockedProduct(product)) return 0;
  return branchIds.filter((id) => getBranchAvail(product, id) === "available").length;
}

export function computeProductSales(
  products: Product[],
  orders: Order[],
  vendors: Vendor[],
  branchId: string,
  periodDays: number,
  nowMs: number,
) {
  const branches = collectOwnerBranches(vendors);
  const validBranch = branchId !== "all" && branches.some((b) => b.id === branchId) ? branchId : "all";
  const branchOf = (o: Order) => resolveOrderBranchId(o, vendors, branches);
  const cutoff = periodDays > 0 ? nowMs - periodDays * 86400000 : 0;

  // Real delivered orders only; cancelled orders never count as completed sales.
  const delivered = orders.filter(
    (o) =>
      o.status === "delivered" &&
      new Date(o.created_at).getTime() >= cutoff &&
      (validBranch === "all" || branchOf(o) === validBranch),
  );

  const map = new Map<string, { product: Product; units: number; revenue: number; byBranch: Record<string, { units: number; revenue: number }> }>();
  for (const p of products) {
    map.set(p.id, { product: p, units: 0, revenue: 0, byBranch: {} });
  }
  for (const order of delivered) {
    const bId = branchOf(order);
    for (const item of order.items) {
      const entry = map.get(item.productId);
      if (!entry) continue;
      entry.units += item.quantity;
      const lineRev = fromSantim(toSantim(item.unitPrice) * item.quantity);
      entry.revenue = fromSantim(toSantim(entry.revenue) + toSantim(lineRev));
      const bStat = entry.byBranch[bId] ?? { units: 0, revenue: 0 };
      bStat.units += item.quantity;
      bStat.revenue = fromSantim(toSantim(bStat.revenue) + toSantim(lineRev));
      entry.byBranch[bId] = bStat;
    }
  }
  return [...map.values()];
}

export function computeOwnerCatalogMetrics(input: {
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  menus: BusinessMenu[] | undefined;
  branchId: string;
  periodDays: number;
  nowMs: number;
}) {
  const { vendors, products, orders, menus, branchId, periodDays, nowMs } = input;
  const branches = collectOwnerBranches(vendors);
  const branchIds = branches.map((b) => b.id);
  const effectiveMenus = getEffectiveMenus(menus, vendors, products);
  const ownMenus = effectiveMenus.filter((m) =>
    m.categories.some((cat) => cat.productIds.some((pid) => products.some((p) => p.id === pid))),
  );
  const activeMenus = ownMenus.filter((m) => m.status === "published");
  const availableCount = products.filter((p) => getBranchAvail(p, branchId) === "available").length;
  const unavailableCount = products.length - availableCount;
  const overrideCount = products.filter((p) => hasAnyPriceOverride(p, branchId)).length;
  const partiallyUnavailable = products.filter((p) => {
    const count = countBranchesOffering(p, branchIds);
    return count > 0 && count < branchIds.length;
  });
  const sales = computeProductSales(products, orders, vendors, branchId, periodDays, nowMs);
  const bestSellers = sales.filter((s) => s.units > 0).toSorted((a, b) => b.revenue - a.revenue).slice(0, 5);
  const lowestSellers = sales.toSorted((a, b) => a.revenue - b.revenue || a.units - b.units).slice(0, 5);

  return {
    branches,
    branchIds,
    menus: ownMenus,
    totalProducts: products.length,
    availableCount,
    unavailableCount,
    totalMenus: ownMenus.length,
    activeMenus: activeMenus.length,
    overrideCount,
    partiallyUnavailable,
    sales,
    bestSellers,
    lowestSellers,
    recentlyUpdated: products
      .filter((p) => p.updatedAt)
      .toSorted((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
      .slice(0, 5),
  };
}

export type OwnerProductFilter = {
  q: string;
  category: string;
  menuId: string;
  availability: "all" | "available" | "unavailable";
  branchId: string;
  overrideOnly: boolean;
  sort: "name" | "price" | "sales" | "recent";
};

export function filterOwnerProducts(
  products: Product[],
  menus: BusinessMenu[],
  salesMap: Map<string, number>,
  filters: OwnerProductFilter,
): Product[] {
  const q = filters.q.trim().toLowerCase();
  const menuProdIds =
    filters.menuId !== "all"
      ? new Set(menus.find((m) => m.id === filters.menuId)?.categories.flatMap((c) => c.productIds) ?? [])
      : null;

  const list = products.filter((p) => {
    if (q && !`${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q)) return false;
    if (filters.category !== "all" && p.category !== filters.category) return false;
    if (menuProdIds && !menuProdIds.has(p.id)) return false;
    if (filters.overrideOnly && !hasAnyPriceOverride(p, filters.branchId)) return false;
    if (filters.availability !== "all") {
      const avail = getBranchAvail(p, filters.branchId);
      if (filters.availability === "available" && avail !== "available") return false;
      if (filters.availability === "unavailable" && avail === "available") return false;
    }
    return true;
  });

  switch (filters.sort) {
    case "price":
      return list.toSorted((a, b) => a.price - b.price);
    case "sales":
      return list.toSorted((a, b) => (salesMap.get(b.id) ?? 0) - (salesMap.get(a.id) ?? 0));
    case "recent":
      return list.toSorted((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    default:
      return list.toSorted((a, b) => a.name.localeCompare(b.name));
  }
}

export type BulkPreviewItem = {
  productId: string;
  productName: string;
  branchId: string;
  branchName: string;
  status: "apply" | "skip";
  reason: string;
};

export function previewBulkCatalogChange(input: {
  products: Product[];
  branches: Array<{ id: string; name: string }>;
  operation: "enable" | "disable" | "set_price" | "reset_price";
  price?: number;
}): BulkPreviewItem[] {
  const { products, branches, operation, price } = input;
  const items: BulkPreviewItem[] = [];
  for (const p of products) {
    const locked = isGloballyLockedProduct(p);
    for (const b of branches) {
      if (operation === "enable" && locked) {
        items.push({ productId: p.id, productName: p.name, branchId: b.id, branchName: b.name, status: "skip", reason: "Globally archived/hidden by Gebeta" });
      } else if (operation === "set_price" && (price === undefined || !Number.isFinite(price) || price < OWNER_MIN_OVERRIDE_PRICE || price > OWNER_MAX_OVERRIDE_PRICE)) {
        items.push({ productId: p.id, productName: p.name, branchId: b.id, branchName: b.name, status: "skip", reason: `Price must be ${OWNER_MIN_OVERRIDE_PRICE}–${OWNER_MAX_OVERRIDE_PRICE} ETB` });
      } else {
        const desc =
          operation === "enable"
            ? "Mark available"
            : operation === "disable"
              ? "Mark unavailable"
              : operation === "set_price"
                ? `Set override ${price} ETB`
                : `Reset to global ${p.price} ETB`;
        items.push({ productId: p.id, productName: p.name, branchId: b.id, branchName: b.name, status: "apply", reason: desc });
      }
    }
  }
  return items;
}
