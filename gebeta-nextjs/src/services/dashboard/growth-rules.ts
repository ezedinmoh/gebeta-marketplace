import type { Product, Vendor } from "@/lib/catalog";
import type { Order } from "../types";
import type { SafeCustomer } from "./customer-rules";
import { DEFAULT_SEGMENT_THRESHOLDS, getCustomerSegments } from "./customer-rules";
import type {
  Banner,
  Campaign,
  CouponRecord,
  GrowthBroadcast,
  HomeSection,
  Promotion,
  PromotionLifecycleStatus,
} from "./types";

export const GROWTH_CHANNELS = ["Push", "Email"] as const;
export type GrowthChannel = (typeof GROWTH_CHANNELS)[number];

export const GROWTH_AUDIENCE_SEGMENTS = [
  "All customers",
  "New customers",
  "Returning customers",
  "Loyal customers",
  "High-value customers",
  "Inactive customers",
  "Bole customers",
  "Ethiopian & fasting fans",
] as const;

export const PROMOTION_TYPES: Array<{ id: NonNullable<Promotion["type"]>; label: string; hint: string }> = [
  { id: "percentage", label: "Percentage discount", hint: "e.g. 15% off eligible items" },
  { id: "fixed", label: "Fixed discount", hint: "e.g. 100 ETB off order" },
  { id: "free_delivery", label: "Free delivery", hint: "Waive delivery fee" },
  { id: "first_order", label: "First-order offer", hint: "Incentive for new customers" },
  { id: "minimum_order", label: "Minimum-order offer", hint: "Unlocks above threshold" },
  { id: "product", label: "Product discount", hint: "Applies to selected items" },
  { id: "buy_x_get_y", label: "Buy X Get Y", hint: "Bundle quantity promotion" },
];

export const DEFAULT_HOME_SECTIONS: HomeSection[] = [
  { id: "sec-hero", title: "Featured Banners", subtitle: "Hero carousel", type: "main_banners", source: "automatic", rule: "active_promotions", selectedIds: [], order: 0, maxItems: 5, visible: true, audience: "All customers", demo: true },
  { id: "sec-cats", title: "Categories", subtitle: "Browse by cuisine", type: "categories", source: "automatic", rule: "popular_categories", selectedIds: [], order: 1, maxItems: 8, visible: true, audience: "All customers", demo: true },
  { id: "sec-biz", title: "Featured Businesses", subtitle: "Active partner kitchens", type: "featured_businesses", source: "automatic", rule: "newest", selectedIds: [], order: 2, maxItems: 6, visible: true, audience: "All customers", demo: true },
  { id: "sec-pop", title: "Popular Products", subtitle: "Most ordered items", type: "popular_products", source: "automatic", rule: "best_selling", selectedIds: [], order: 3, maxItems: 8, visible: true, audience: "All customers", demo: true },
  { id: "sec-offers", title: "Special Offers", subtitle: "Active Gebeta promos", type: "special_offers", source: "automatic", rule: "active_promotions", selectedIds: [], order: 4, maxItems: 6, visible: true, audience: "All customers", demo: true },
];

export function getEffectiveHomeSections(saved?: HomeSection[]): HomeSection[] {
  const list = saved && saved.length > 0 ? saved : DEFAULT_HOME_SECTIONS;
  return list.toSorted((a, b) => a.order - b.order);
}

export function computePromotionFundingSplit(
  discountAmount: number,
  funding: Promotion["funding"] = "platform",
  platformSharePct = 50,
): { platformShare: number; businessShare: number; platformPct: number; businessPct: number } {
  const cleanDiscount = Math.max(0, Math.round(discountAmount * 100) / 100);
  if (funding === "business") {
    return { platformShare: 0, businessShare: cleanDiscount, platformPct: 0, businessPct: 100 };
  }
  if (funding === "shared") {
    const pPct = Math.max(0, Math.min(100, Math.round(platformSharePct)));
    const pShare = Math.round(cleanDiscount * pPct) / 100;
    const bShare = Math.max(0, Math.round((cleanDiscount - pShare) * 100) / 100);
    return { platformShare: pShare, businessShare: bShare, platformPct: pPct, businessPct: 100 - pPct };
  }
  return { platformShare: cleanDiscount, businessShare: 0, platformPct: 100, businessPct: 0 };
}

/** Derives true promotion lifecycle status from manual flags and schedule dates. */
export function derivePromotionStatus(p: Promotion, nowMs: number): PromotionLifecycleStatus {
  if (p.archived || p.status === "archived") return "archived";
  if (p.status === "draft") return "draft";
  const start = new Date(p.startsAt).getTime();
  const end = new Date(p.endsAt).getTime();
  if (Number.isFinite(end) && end < nowMs) return "expired";
  if (!p.active || p.status === "paused") return "paused";
  if (Number.isFinite(start) && start > nowMs) return "scheduled";
  return "active";
}

export function deriveBannerStatus(b: Banner, nowMs: number): "draft" | "scheduled" | "published" | "paused" | "expired" | "archived" {
  if (b.archived || b.status === "archived") return "archived";
  if (b.status === "draft") return "draft";
  if (b.status === "paused") return "paused";
  const start = new Date(b.startsAt).getTime();
  const end = new Date(b.endsAt).getTime();
  if (Number.isFinite(end) && end < nowMs) return "expired";
  if (b.status === "scheduled" || (Number.isFinite(start) && start > nowMs)) return "scheduled";
  return "published";
}

/** Strict one-promotion-per-order policy: warns when two active/scheduled offers overlap same scope & period. */
export function detectPromotionConflicts(
  candidate: { id?: string; vendorId: string; target?: string; startsAt: string; endsAt: string },
  existing: Promotion[],
  nowMs: number,
): Promotion[] {
  const cStart = new Date(candidate.startsAt).getTime();
  const cEnd = new Date(candidate.endsAt).getTime();
  if (!Number.isFinite(cStart) || !Number.isFinite(cEnd)) return [];
  return existing.filter((p) => {
    if (candidate.id && p.id === candidate.id) return false;
    const st = derivePromotionStatus(p, nowMs);
    if (st !== "active" && st !== "scheduled") return false;
    const pStart = new Date(p.startsAt).getTime();
    const pEnd = new Date(p.endsAt).getTime();
    const overlaps = cStart <= pEnd && cEnd >= pStart;
    const sameScope = candidate.vendorId === "platform" || p.vendorId === "platform" || p.vendorId === candidate.vendorId;
    const sameAudience = (candidate.target ?? "All customers") === (p.target ?? "All customers");
    return overlaps && sameScope && sameAudience;
  });
}

export function detectBannerScheduleConflicts(banners: Banner[], nowMs: number): Array<{ slot: string; count: number; titles: string[] }> {
  const map = new Map<string, Banner[]>();
  for (const b of banners) {
    const st = deriveBannerStatus(b, nowMs);
    if (st !== "published" && st !== "scheduled") continue;
    const cur = map.get(b.slot) ?? [];
    cur.push(b);
    map.set(b.slot, cur);
  }
  const conflicts: Array<{ slot: string; count: number; titles: string[] }> = [];
  for (const [slot, items] of map.entries()) {
    if (items.length > 1) {
      let overlap = false;
      for (let i = 0; i < items.length; i += 1) {
        const a = items[i]!;
        const as = new Date(a.startsAt).getTime();
        const ae = new Date(a.endsAt).getTime();
        for (let j = i + 1; j < items.length; j += 1) {
          const b = items[j]!;
          const bs = new Date(b.startsAt).getTime();
          const be = new Date(b.endsAt).getTime();
          if (as <= be && ae >= bs) overlap = true;
        }
      }
      if (overlap) conflicts.push({ slot, count: items.length, titles: items.map((x) => x.title) });
    }
  }
  return conflicts;
}

export function generateCouponCodes(prefix: string, count: number, seed = 100): string[] {
  const clean = prefix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) || "GEBETA";
  const clamped = Math.max(1, Math.min(20, Math.round(count)));
  return Array.from({ length: clamped }, (_, idx) => `${clean}-${String(seed + idx).padStart(3, "0")}`);
}

/** Reuses the Customers module's real segmentation rules for Growth audience sizing. */
export function estimateSegmentAudience(
  segment: string,
  customers: Array<SafeCustomer & { preferences?: { offers?: boolean } }>,
  orders: Order[],
  nowMs: number,
): { total: number; optOutExcluded: number; reachable: number } {
  const norm = segment.trim().toLowerCase();
  const matched = customers.filter((c) => {
    if (norm === "all customers") return true;
    const segs = getCustomerSegments(c, orders, nowMs, DEFAULT_SEGMENT_THRESHOLDS).map((s) => s.toLowerCase());
    if (norm.includes("new")) return segs.includes("new");
    if (norm.includes("return")) return segs.includes("returning");
    if (norm.includes("loyal")) return segs.includes("loyal");
    if (norm.includes("high-value") || norm.includes("vip")) return segs.includes("high-value");
    if (norm.includes("inactive")) return segs.includes("inactive") || segs.includes("at-risk");
    return true;
  });
  const optOutExcluded = matched.filter((c) => c.preferences?.offers === false).length;
  return {
    total: matched.length,
    optOutExcluded,
    reachable: Math.max(0, matched.length - optOutExcluded),
  };
}

/** Automatic/manual home-section preview strictly excludes suspended/closed businesses & unavailable/archived products. */
export function resolveHomeSectionPreview(
  section: HomeSection,
  vendors: Array<Pick<Vendor, "id" | "name" | "status" | "isOpen">>,
  products: Array<Pick<Product, "id" | "vendorId" | "name" | "category" | "available" | "publicationStatus">>,
  promotions: Promotion[],
  nowMs: number,
): { labels: string[]; excludedCount: number } {
  const activeVendors = vendors.filter(
    (v) => v.status !== "suspended" && v.status !== "closed" && v.status !== "rejected" && v.isOpen !== false,
  );
  const activeVendorIds = new Set(activeVendors.map((v) => v.id));
  const eligibleProducts = products.filter(
    (p) =>
      p.available !== false &&
      p.publicationStatus !== "archived" &&
      p.publicationStatus !== "draft" &&
      p.publicationStatus !== "hidden" &&
      activeVendorIds.has(p.vendorId),
  );
  const limit = Math.max(1, section.maxItems);

  if (section.type === "featured_businesses" || section.type === "nearby_businesses") {
    const chosen = section.source === "manual" && section.selectedIds.length
      ? activeVendors.filter((v) => section.selectedIds.includes(v.id))
      : activeVendors;
    return {
      labels: chosen.slice(0, limit).map((v) => v.name),
      excludedCount: vendors.length - activeVendors.length,
    };
  }
  if (section.type === "special_offers") {
    const activePromos = promotions.filter((p) => derivePromotionStatus(p, nowMs) === "active");
    return {
      labels: activePromos.slice(0, limit).map((p) => p.title ?? p.name ?? p.id),
      excludedCount: promotions.length - activePromos.length,
    };
  }
  if (section.type === "categories") {
    const cats = [...new Set(eligibleProducts.map((p) => p.category))];
    return { labels: cats.slice(0, limit), excludedCount: 0 };
  }
  const chosenProducts = section.source === "manual" && section.selectedIds.length
    ? eligibleProducts.filter((p) => section.selectedIds.includes(p.id))
    : eligibleProducts;
  return {
    labels: chosenProducts.slice(0, limit).map((p) => p.name),
    excludedCount: products.length - eligibleProducts.length,
  };
}

export type GrowthOverviewResult = {
  kpis: {
    totalPromotions: number;
    activePromotions: number;
    scheduledPromotions: number;
    expiredPromotions: number;
    totalRedemptions: number;
    estimatedDiscountValue: number;
    activeCampaigns: number;
    broadcastsSent: number;
    publishedBanners: number;
    visibleHomeSections: number;
  };
  attention: Array<{ id: string; severity: "high" | "medium" | "low"; title: string; detail: string; tab: "promotions" | "campaigns" | "banners" }>;
};

export function computeGrowthOverview(input: {
  promotions: Promotion[];
  campaigns: Campaign[];
  broadcasts: GrowthBroadcast[];
  banners: Banner[];
  homeSections: HomeSection[];
  coupons: CouponRecord[];
  orders: Order[];
  nowMs: number;
}): GrowthOverviewResult {
  const { promotions, campaigns, broadcasts, banners, homeSections, orders, nowMs } = input;
  const activePromos = promotions.filter((p) => derivePromotionStatus(p, nowMs) === "active");
  const scheduledPromos = promotions.filter((p) => derivePromotionStatus(p, nowMs) === "scheduled");
  const expiredPromos = promotions.filter((p) => derivePromotionStatus(p, nowMs) === "expired");
  const totalRedemptions = promotions.reduce((s, p) => s + p.used, 0);
  const orderDiscounts = orders.reduce((s, o) => s + (o.discount ?? 0), 0);
  const activeCampaigns = campaigns.filter((c) => c.status === "scheduled" || c.status === "active").length;
  const broadcastsSent = broadcasts.filter((b) => b.status === "sent_demo").length;
  const publishedBanners = banners.filter((b) => deriveBannerStatus(b, nowMs) === "published").length;
  const visibleHomeSections = homeSections.filter((s) => s.visible && !s.archived).length;

  const attention: GrowthOverviewResult["attention"] = [];
  const bannerConflicts = detectBannerScheduleConflicts(banners, nowMs);
  if (bannerConflicts.length > 0) {
    attention.push({
      id: "banner-conflict",
      severity: "high",
      title: `${bannerConflicts.length} banner schedule overlap(s)`,
      detail: `Overlapping slots: ${bannerConflicts.map((c) => c.slot).join(", ")}`,
      tab: "banners",
    });
  }
  const nearCap = activePromos.filter((p) => p.limit > 0 && p.used / p.limit >= 0.85);
  if (nearCap.length > 0) {
    attention.push({
      id: "promo-cap",
      severity: "medium",
      title: `${nearCap.length} active promotion(s) near limit`,
      detail: "85%+ of total redemption limit reached.",
      tab: "promotions",
    });
  }
  const drafts = campaigns.filter((c) => c.status === "draft").length + banners.filter((b) => deriveBannerStatus(b, nowMs) === "draft").length;
  if (drafts > 0) {
    attention.push({
      id: "growth-drafts",
      severity: "low",
      title: `${drafts} draft campaign(s)/banner(s)`,
      detail: "Ready for review, scheduling, or local publish.",
      tab: "campaigns",
    });
  }
  if (expiredPromos.length > 0) {
    attention.push({
      id: "expired-promos",
      severity: "low",
      title: `${expiredPromos.length} expired promotion(s)`,
      detail: "Archive or clone for a new period.",
      tab: "promotions",
    });
  }

  return {
    kpis: {
      totalPromotions: promotions.length,
      activePromotions: activePromos.length,
      scheduledPromotions: scheduledPromos.length,
      expiredPromotions: expiredPromos.length,
      totalRedemptions,
      estimatedDiscountValue: Math.round(orderDiscounts),
      activeCampaigns,
      broadcastsSent,
      publishedBanners,
      visibleHomeSections,
    },
    attention,
  };
}
