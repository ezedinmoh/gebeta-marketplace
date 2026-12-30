import type { Category, Product, Vendor } from "@/lib/catalog";
import type { Order } from "@/services/types";
import { getAccountStatus, getEffectiveBranches, getProductAvailabilityForBranch } from "./business-rules";
import type { BusinessMenu, CatalogCollection } from "./types";

export const CATALOG_CATEGORIES: ReadonlyArray<Category> = [
  "Juices",
  "Coffee",
  "Burgers",
  "Pizza",
  "Ethiopian",
  "Fasting",
  "Bakery",
  "Desserts",
  "Groceries",
  "Drinks",
];

export const CATALOG_IMPORT_TEMPLATE = [
  "name,businessId,category,price,sku,description",
  "Classic Tibs,habesha-kitchen,Ethiopian,420,TIBS-01,Tender pan-fried beef with herbs",
  "Fresh Papaya Juice,fresh-press,Juices,140,PAP-01,Chilled ripe papaya blend",
].join("\n");

export function getPublicationStatus(product: Product): "draft" | "published" | "hidden" | "archived" {
  if (product.publicationStatus) return product.publicationStatus;
  if (product.archivedAt) return "archived";
  return product.published === false ? "hidden" : "published";
}

export function getProductAvailabilityLabel(
  product: Product,
): "available" | "unavailable" | "temporarily_unavailable" | "out_of_stock" {
  if (product.availabilityState) return product.availabilityState;
  return product.available === false ? "unavailable" : "available";
}

export function getEffectiveMenus(menus: BusinessMenu[] | undefined, vendors: Vendor[], products: Product[]): BusinessMenu[] {
  if (menus && menus.length > 0) return menus;
  const categories = [...new Set(products.map((p) => p.category))];
  const activeBranchIds = vendors.flatMap((v) => getEffectiveBranches(v).map((b) => b.id));
  return [
    {
      id: "menu-global-main",
      name: "Gebeta Shared Marketplace Menu",
      scope: "global",
      branchIds: activeBranchIds,
      schedule: "All operating hours",
      status: "published",
      updatedAt: new Date().toISOString(),
      categories: categories.slice(0, 6).map((catName, idx) => ({
        id: `gmc-${idx}`,
        name: catName,
        order: idx,
        productIds: products.filter((p) => p.category === catName).map((p) => p.id),
      })),
      demo: true,
    },
    {
      id: "menu-global-fasting",
      name: "Global Fasting Selection",
      scope: "global",
      branchIds: activeBranchIds,
      schedule: "Daily",
      status: "published",
      updatedAt: new Date().toISOString(),
      categories: [
        {
          id: "gmc-fast-0",
          name: "Fasting Picks",
          order: 0,
          productIds: products.filter((p) => p.fasting).map((p) => p.id),
        },
      ],
      demo: true,
    },
  ];
}

/** Customer storefront eligibility: product must be published, available, and parent business active + verified. */
export function isProductEligibleForStorefront(
  product: Product,
  vendor: Vendor | undefined,
  branchId?: string,
): boolean {
  if (!vendor) return false;
  if (getAccountStatus(vendor) !== "active") return false;
  if (vendor.verificationStatus && vendor.verificationStatus !== "approved") return false;
  if (getPublicationStatus(product) !== "published") return false;
  if (branchId) return getProductAvailabilityForBranch(product, branchId) === "available";
  return product.available !== false && product.availabilityState !== "unavailable" && product.availabilityState !== "temporarily_unavailable";
}

export function getEffectiveCollections(
  collections: CatalogCollection[] | undefined,
  products: Product[],
): CatalogCollection[] {
  if (collections && collections.length > 0) return collections;
  const best = products.toSorted((a, b) => b.sold - a.sold).slice(0, 6).map((p) => p.id);
  const newest = products.filter((p) => p.isNew).slice(0, 6).map((p) => p.id);
  const deals = products.filter((p) => p.originalPrice && p.originalPrice > p.price).slice(0, 6).map((p) => p.id);
  return [
    { id: "col-best", name: "Best Sellers", scope: "global", description: "Top ordered marketplace picks", productIds: best, status: "active", updatedAt: new Date().toISOString(), demo: true },
    { id: "col-new", name: "New Arrivals", scope: "global", description: "Recently added storefront items", productIds: newest, status: "active", updatedAt: new Date().toISOString(), demo: true },
    { id: "col-deals", name: "Special Offers", scope: "global", description: "Items with active strike-through discounts", productIds: deals, status: "active", updatedAt: new Date().toISOString(), demo: true },
    { id: "col-fasting", name: "Fasting Specials", scope: "global", description: "Curated fasting-friendly dishes", productIds: products.filter((p) => p.fasting).slice(0, 6).map((p) => p.id), status: "active", updatedAt: new Date().toISOString(), demo: true },
  ];
}

export function getBranchAvailabilitySummary(product: Product, vendor: Vendor | undefined) {
  if (!vendor) return { total: 0, available: 0 };
  const branches = getEffectiveBranches(vendor);
  const available = branches.filter((b) => getProductAvailabilityForBranch(product, b.id) === "available").length;
  return { total: branches.length, available };
}

export function getBranchPrice(product: Product, branchId: string): number {
  return product.branchSettings?.[branchId]?.price ?? product.price;
}

export function canPermanentlyDeleteProduct(product: Product, orders: Order[]): { allowed: boolean; reason?: string } {
  const referenced = orders.some((o) => o.items.some((item) => item.productId === product.id));
  if (referenced) {
    return {
      allowed: false,
      reason: "Referenced by historical orders. Archive instead to keep order history intact.",
    };
  }
  return { allowed: true };
}

export type CatalogHealthIssue = {
  id: string;
  scope: "product" | "menu" | "inventory";
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  detail: string;
  targetId: string;
  businessId?: string;
  dismissed: boolean;
};

export function detectCatalogHealthIssues(
  products: Product[],
  vendors: Vendor[],
  menus: BusinessMenu[],
  dismissedIds: string[] = [],
): CatalogHealthIssue[] {
  const dismissed = new Set(dismissedIds);
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const issues: CatalogHealthIssue[] = [];
  const push = (issue: Omit<CatalogHealthIssue, "dismissed">) => {
    issues.push({ ...issue, dismissed: dismissed.has(issue.id) });
  };

  // Duplicate names within the same business
  const nameKeys = new Map<string, number>();
  products.forEach((p) => {
    const k = `${p.vendorId}::${p.name.trim().toLowerCase()}`;
    nameKeys.set(k, (nameKeys.get(k) ?? 0) + 1);
  });

  for (const p of products) {
    const pub = getPublicationStatus(p);
    if (pub === "archived") continue;
    const vendor = vendorMap.get(p.vendorId);
    if (!p.image) push({ id: `img-${p.id}`, scope: "product", severity: "low", title: "Missing product image", detail: p.name, targetId: p.id, businessId: p.vendorId });
    if (!p.description?.trim()) push({ id: `desc-${p.id}`, scope: "product", severity: "low", title: "Missing description", detail: p.name, targetId: p.id, businessId: p.vendorId });
    if (p.price <= 0) push({ id: `price-${p.id}`, scope: "product", severity: "critical", title: "Invalid price", detail: `${p.name} (${p.price} ETB)`, targetId: p.id, businessId: p.vendorId });
    if (!p.category) push({ id: `cat-${p.id}`, scope: "product", severity: "medium", title: "Missing category", detail: p.name, targetId: p.id, businessId: p.vendorId });
    const key = `${p.vendorId}::${p.name.trim().toLowerCase()}`;
    if ((nameKeys.get(key) ?? 0) > 1) {
      push({ id: `dup-${p.id}`, scope: "product", severity: "medium", title: "Duplicate product name in business", detail: `${p.name}`, targetId: p.id, businessId: p.vendorId });
    }
    if (vendor && getAccountStatus(vendor) === "suspended" && pub === "published") {
      push({ id: `susp-${p.id}`, scope: "product", severity: "high", title: "Published product in suspended business", detail: `${p.name} · ${vendor.name}`, targetId: p.id, businessId: p.vendorId });
    }
    if (vendor) {
      const bSummary = getBranchAvailabilitySummary(p, vendor);
      if (bSummary.total === 0) {
        push({ id: `nobr-${p.id}`, scope: "product", severity: "medium", title: "No branch assignments", detail: p.name, targetId: p.id, businessId: p.vendorId });
      } else if (bSummary.available === 0 && pub === "published") {
        push({ id: `unav-${p.id}`, scope: "product", severity: "high", title: "Unavailable across every branch", detail: p.name, targetId: p.id, businessId: p.vendorId });
      }
    }
    if (p.variantItems?.some((v) => !v.name.trim())) {
      push({ id: `var-${p.id}`, scope: "product", severity: "medium", title: "Incomplete variant record", detail: p.name, targetId: p.id, businessId: p.vendorId });
    }
  }

  for (const menu of menus) {
    const vendor = menu.businessId ? vendorMap.get(menu.businessId) : undefined;
    const allIds = menu.categories.flatMap((c) => c.productIds);
    if (!menu.categories.length || !allIds.length) {
      push({ id: `menu-empty-${menu.id}`, scope: "menu", severity: "medium", title: "Empty menu", detail: menu.name, targetId: menu.id, ...(menu.businessId ? { businessId: menu.businessId } : {}) });
    }
    const hasPublished = allIds.some((pid) => {
      const item = products.find((p) => p.id === pid);
      return item && getPublicationStatus(item) === "published";
    });
    if (allIds.length > 0 && !hasPublished) {
      push({ id: `menu-nopub-${menu.id}`, scope: "menu", severity: "high", title: "Menu has no published products", detail: menu.name, targetId: menu.id, ...(menu.businessId ? { businessId: menu.businessId } : {}) });
    }
    menu.categories.forEach((cat) => {
      if (!cat.productIds.length) {
        push({ id: `mcat-empty-${cat.id}`, scope: "menu", severity: "low", title: "Empty menu category", detail: `${menu.name} → ${cat.name}`, targetId: menu.id, ...(menu.businessId ? { businessId: menu.businessId } : {}) });
      }
    });
    if (vendor) {
      const branches = getEffectiveBranches(vendor);
      const inactiveAssigned = menu.branchIds.some(
        (bid) => branches.find((b) => b.id === bid)?.accountStatus === "inactive",
      );
      if (inactiveAssigned) {
        push({ id: `menu-inact-${menu.id}`, scope: "menu", severity: "medium", title: "Menu assigned to inactive branch", detail: menu.name, targetId: menu.id, ...(menu.businessId ? { businessId: menu.businessId } : {}) });
      }
    }
  }

  const rank = { critical: 0, high: 1, medium: 2, low: 3 };
  return issues.toSorted((a, b) => rank[a.severity] - rank[b.severity]);
}

export function computeCatalogKpis(products: Product[], vendors: Vendor[], menus: BusinessMenu[]) {
  const nonArchived = products.filter((p) => getPublicationStatus(p) !== "archived");
  const available = nonArchived.filter((p) => p.available !== false && getPublicationStatus(p) === "published");
  const unavailable = nonArchived.filter((p) => p.available === false || getPublicationStatus(p) === "hidden");
  const businessesWithProducts = new Set(nonArchived.map((p) => p.vendorId)).size;
  const activeBranches = vendors.reduce(
    (sum, v) => sum + getEffectiveBranches(v).filter((b) => b.accountStatus === "active").length,
    0,
  );
  const totalMenuCategories = menus.reduce((sum, m) => sum + m.categories.length, 0);
  const totalVariants = nonArchived.reduce(
    (sum, p) => sum + (p.variantItems?.length ?? (p.sizePrices ? 3 : 0)),
    0,
  );
  const featured = nonArchived.filter((p) => p.featured).length;
  const issues = detectCatalogHealthIssues(products, vendors, menus);
  const needsAttention = issues.filter((i) => !i.dismissed && i.severity !== "low").length;

  return {
    total: nonArchived.length,
    available: available.length,
    unavailable: unavailable.length,
    needsAttention,
    businessesWithProducts,
    activeBranches,
    totalMenuCategories,
    totalVariants,
    featured,
    archived: products.length - nonArchived.length,
  };
}

export type CatalogFilters = {
  q: string;
  businessId: string;
  branchId: string;
  category: string;
  availability: "all" | "available" | "unavailable" | "temporarily_unavailable" | "out_of_stock";
  publication: "all" | "draft" | "published" | "hidden" | "archived";
  minPrice: string;
  maxPrice: string;
  featured: "all" | "yes" | "no";
  hasVariants: "all" | "yes" | "no";
  missingImage: "all" | "yes";
  incomplete: "all" | "yes";
};

export function defaultCatalogFilters(): CatalogFilters {
  return {
    q: "",
    businessId: "all",
    branchId: "all",
    category: "all",
    availability: "all",
    publication: "all",
    minPrice: "",
    maxPrice: "",
    featured: "all",
    hasVariants: "all",
    missingImage: "all",
    incomplete: "all",
  };
}

export function filterCatalogProducts(products: Product[], vendors: Vendor[], filters: CatalogFilters): Product[] {
  const q = filters.q.trim().toLowerCase();
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const minP = filters.minPrice !== "" ? Number(filters.minPrice) : null;
  const maxP = filters.maxPrice !== "" ? Number(filters.maxPrice) : null;
  return products.filter((p) => {
    const pub = getPublicationStatus(p);
    const avail = getProductAvailabilityLabel(p);
    if (filters.businessId !== "all" && p.vendorId !== filters.businessId) return false;
    if (filters.category !== "all" && p.category !== filters.category) return false;
    if (filters.publication !== "all" && pub !== filters.publication) return false;
    if (filters.availability !== "all" && avail !== filters.availability) return false;
    if (filters.featured === "yes" && !p.featured) return false;
    if (filters.featured === "no" && p.featured) return false;
    if (filters.hasVariants === "yes" && !((p.variantItems?.length ?? 0) > 0 || p.sized)) return false;
    if (filters.hasVariants === "no" && ((p.variantItems?.length ?? 0) > 0 || p.sized)) return false;
    if (filters.missingImage === "yes" && Boolean(p.image)) return false;
    if (filters.incomplete === "yes" && Boolean(p.image && p.description?.trim() && p.price > 0)) return false;
    if (minP !== null && Number.isFinite(minP) && p.price < minP) return false;
    if (maxP !== null && Number.isFinite(maxP) && p.price > maxP) return false;
    if (filters.branchId !== "all" && getProductAvailabilityForBranch(p, filters.branchId) !== "available") {
      return false;
    }
    if (q) {
      const v = vendorMap.get(p.vendorId);
      const branchNames = v ? getEffectiveBranches(v).map((b) => b.name).join(" ") : "";
      const hay = [p.name, p.id, p.sku ?? "", p.category, p.description, v?.name ?? "", branchNames]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeProductAnalytics(products: Product[], vendors: Vendor[], orders: Order[]) {
  const delivered = orders.filter((o) => o.status === "delivered");
  const cancelled = orders.filter((o) => o.status === "cancelled");
  const stats = new Map<string, { qty: number; gov: number; cancels: number }>();
  for (const o of delivered) {
    for (const item of o.items) {
      const cur = stats.get(item.productId) ?? { qty: 0, gov: 0, cancels: 0 };
      cur.qty += item.quantity;
      cur.gov += item.quantity * item.unitPrice;
      stats.set(item.productId, cur);
    }
  }
  for (const o of cancelled) {
    for (const item of o.items) {
      const cur = stats.get(item.productId) ?? { qty: 0, gov: 0, cancels: 0 };
      cur.cancels += item.quantity;
      stats.set(item.productId, cur);
    }
  }
  const enriched = products.map((p) => {
    const s = stats.get(p.id) ?? { qty: 0, gov: 0, cancels: 0 };
    return {
      product: p,
      vendorName: vendors.find((v) => v.id === p.vendorId)?.name ?? p.vendorId,
      qty: s.qty,
      gov: s.gov,
      cancels: s.cancels,
    };
  });
  const byCategory = new Map<string, number>();
  enriched.forEach((row) => {
    byCategory.set(row.product.category, (byCategory.get(row.product.category) ?? 0) + row.gov);
  });
  const byBusiness = vendors.map((v) => {
    const bizRows = enriched.filter((r) => r.product.vendorId === v.id);
    return {
      id: v.id,
      name: v.name,
      products: bizRows.length,
      orderGov: bizRows.reduce((s, r) => s + r.gov, 0),
    };
  }).toSorted((a, b) => b.orderGov - a.orderGov);

  return {
    topOrdered: enriched.toSorted((a, b) => b.qty - a.qty).slice(0, 6),
    topGov: enriched.toSorted((a, b) => b.gov - a.gov).slice(0, 6),
    lowSales: enriched.filter((r) => r.qty === 0).slice(0, 6),
    topCancels: enriched.filter((r) => r.cancels > 0).toSorted((a, b) => b.cancels - a.cancels).slice(0, 5),
    topCategories: [...byCategory.entries()].map(([category, gov]) => ({ category, gov })).toSorted((a, b) => b.gov - a.gov),
    byBusiness: byBusiness.slice(0, 8),
  };
}

export type ImportPreviewRow = {
  line: number;
  name: string;
  businessId: string;
  category: string;
  price: number;
  sku: string;
  description: string;
  error?: string;
};

export function validateImportCsv(csvText: string, vendors: Vendor[]): ImportPreviewRow[] {
  const vendorIds = new Set(vendors.map((v) => v.id));
  const lines = csvText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const startIdx = lines[0]?.toLowerCase().startsWith("name,") ? 1 : 0;
  return lines.slice(startIdx).map((line, i) => {
    const cols = line.split(",").map((c) => c.trim());
    const [name = "", businessId = "", category = "Ethiopian", rawPrice = "0", sku = "", description = ""] = cols;
    const price = Number(rawPrice);
    let error: string | undefined;
    if (name.length < 2) error = "Name must be at least 2 characters";
    else if (!vendorIds.has(businessId)) error = `Unknown businessId "${businessId}"`;
    else if (!Number.isFinite(price) || price <= 0) error = "Price must be a positive number";
    return { line: i + startIdx + 1, name, businessId, category, price, sku, description, ...(error ? { error } : {}) };
  });
}
