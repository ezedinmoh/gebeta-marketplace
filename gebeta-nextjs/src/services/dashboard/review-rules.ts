import type { Product, Vendor } from "@/lib/catalog";
import type { Order, Rider } from "@/services/types";
import type { Review, ReviewStatus, ReviewTargetType } from "./types";

export const REPORT_REASONS = [
  "Spam or fake review",
  "Abusive or offensive language",
  "Harassment",
  "Irrelevant content",
  "Personal information exposure",
  "Conflict of interest",
  "Suspected manipulation",
  "Other",
] as const;

export const MIN_VOLUME_FOR_RELIABLE_RATING = 3;

export function inferReviewTargetType(review: Review): ReviewTargetType {
  if (review.targetType) return review.targetType;
  if (review.productId) return "product";
  if (review.riderId) return "rider";
  if (review.branchId) return "branch";
  return review.businessId ? "business" : "platform";
}

/** Verified purchase MUST come from actual completed order records, never a customer checkbox. */
export function isReviewVerifiedPurchase(review: Review, orders: Order[]): boolean {
  if (inferReviewTargetType(review) === "platform" && !review.orderId) return false;
  const order = orders.find((o) => o.id === review.orderId);
  if (!order || order.status !== "delivered") return false;
  if (review.productId) {
    return order.items.some((i) => i.productId === review.productId);
  }
  return true;
}

/** Only published reviews contribute to public rating summaries. */
export function isEligibleForRatingSummary(review: Review): boolean {
  return review.status === "published";
}

export function averageRating(reviews: Review[]): { avg: number; count: number; insufficientVolume: boolean } {
  const eligible = reviews.filter(isEligibleForRatingSummary);
  if (!eligible.length) return { avg: 0, count: 0, insufficientVolume: true };
  const sum = eligible.reduce((acc, r) => acc + r.rating, 0);
  return {
    avg: Number((sum / eligible.length).toFixed(1)),
    count: eligible.length,
    insufficientVolume: eligible.length < MIN_VOLUME_FOR_RELIABLE_RATING,
  };
}

/** Separate averages by review target so product, business, delivery, and platform ratings are never blindly conflated. */
export function computeReviewKpis(reviews: Review[], orders: Order[]) {
  const byType = (types: ReviewTargetType[]) =>
    reviews.filter((r) => types.includes(inferReviewTargetType(r)));
  const productStats = averageRating(byType(["product"]));
  const businessStats = averageRating(byType(["business", "branch"]));
  const deliveryStats = averageRating(byType(["rider"]));
  const platformStats = averageRating(byType(["platform"]));

  const uniqueCustomers = new Set(reviews.map((r) => r.customerId)).size;
  const pendingModeration = reviews.filter((r) => r.status === "pending").length;
  const reported = reviews.filter(
    (r) => r.status === "reported" || r.status === "flagged" || (r.reports?.length ?? 0) > 0,
  ).length;
  const verifiedCount = reviews.filter((r) => isReviewVerifiedPurchase(r, orders)).length;

  // Transparently weighted overall indicator: average across eligible non-empty category averages.
  const activeBuckets = [productStats, businessStats, deliveryStats, platformStats].filter((s) => s.count > 0);
  const balancedPlatformScore = activeBuckets.length
    ? Number((activeBuckets.reduce((s, b) => s + b.avg, 0) / activeBuckets.length).toFixed(1))
    : 0;

  return {
    totalReviews: reviews.length,
    uniqueCustomers,
    balancedPlatformScore,
    product: productStats,
    business: businessStats,
    delivery: deliveryStats,
    platform: platformStats,
    pendingModeration,
    reported,
    verifiedCount,
    distribution: computeRatingDistribution(reviews.filter(isEligibleForRatingSummary)),
  };
}

export function computeRatingDistribution(reviews: Review[]) {
  return [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((r) => Math.round(r.rating) === stars).length,
  }));
}

/** Ensures all 6 review tabs have structured demo samples when existing seed only holds flat business reviews. */
export function enrichReviewsWithDemoTargets(
  raw: Review[],
  products: Product[],
  riders: Rider[],
): Review[] {
  return raw.map((r, idx) => {
    if (r.targetType) return r;
    const mod = idx % 10;
    if (mod === 0 || mod === 1 || mod === 2) {
      const match = products.find((p) => p.vendorId === r.businessId) ?? products[idx % Math.max(1, products.length)];
      return {
        ...r,
        targetType: "product",
        ...(match ? { productId: match.id } : {}),
        dimensions: { quality: Math.min(5, Math.max(1, r.rating)), portion: Math.min(5, Math.max(1, r.rating - (idx % 2))) },
      };
    }
    if (mod === 3 || mod === 4) {
      return {
        ...r,
        targetType: "branch",
        branchId: `br-${r.businessId}-main`,
        dimensions: { service: r.rating, packaging: Math.min(5, Math.max(1, r.rating)) },
      };
    }
    if (mod === 5 || mod === 6) {
      const rider = riders[idx % Math.max(1, riders.length)];
      return {
        ...r,
        targetType: "rider",
        ...(rider ? { riderId: rider.id } : {}),
        dimensions: { speed: r.rating, professionalism: Math.min(5, Math.max(1, r.rating)), handling: r.rating },
      };
    }
    if (mod === 7) {
      return {
        ...r,
        targetType: "platform",
        appVersion: "2.4.1",
        platform: idx % 2 === 0 ? "android" : "ios",
        dimensions: { usability: r.rating, payments: Math.min(5, Math.max(1, r.rating)), support: r.rating },
      };
    }
    return { ...r, targetType: "business", dimensions: { quality: r.rating, value: r.rating } };
  });
}

export type ReviewFilters = {
  q: string;
  tab: "overview" | "product" | "business" | "delivery" | "platform" | "moderation";
  rating: "all" | "1" | "2" | "3" | "4" | "5";
  status: "all" | ReviewStatus;
  businessId: string;
  verified: "all" | "yes" | "no";
  hasMedia: "all" | "yes";
  reportedOnly: boolean;
  dateFrom: string;
  dateTo: string;
};

export function defaultReviewFilters(): ReviewFilters {
  return {
    q: "",
    tab: "overview",
    rating: "all",
    status: "all",
    businessId: "all",
    verified: "all",
    hasMedia: "all",
    reportedOnly: false,
    dateFrom: "",
    dateTo: "",
  };
}

export function filterReviews(
  reviews: Review[],
  orders: Order[],
  vendors: Vendor[],
  products: Product[],
  riders: Rider[],
  accounts: ReadonlyArray<{ id: string; name: string }>,
  filters: ReviewFilters,
): Review[] {
  const q = filters.q.trim().toLowerCase();
  return reviews.filter((r) => {
    const type = inferReviewTargetType(r);
    if (filters.tab === "product" && type !== "product") return false;
    if (filters.tab === "business" && type !== "business" && type !== "branch") return false;
    if (filters.tab === "delivery" && type !== "rider") return false;
    if (filters.tab === "platform" && type !== "platform") return false;
    if (filters.tab === "moderation") {
      const flagged =
        r.status === "pending" ||
        r.status === "reported" ||
        r.status === "flagged" ||
        r.status === "hidden" ||
        r.status === "rejected" ||
        r.status === "removed" ||
        (r.reports?.length ?? 0) > 0;
      if (!flagged) return false;
    }
    if (filters.rating !== "all" && Math.round(r.rating) !== Number(filters.rating)) return false;
    if (filters.status !== "all" && r.status !== filters.status) return false;
    if (filters.businessId !== "all" && r.businessId !== filters.businessId) return false;
    if (filters.verified === "yes" && !isReviewVerifiedPurchase(r, orders)) return false;
    if (filters.verified === "no" && isReviewVerifiedPurchase(r, orders)) return false;
    if (filters.hasMedia === "yes" && !(r.media?.length)) return false;
    if (filters.reportedOnly && !(r.status === "reported" || r.status === "flagged" || (r.reports?.length ?? 0) > 0)) {
      return false;
    }
    if (filters.dateFrom && r.date.slice(0, 10) < filters.dateFrom) return false;
    if (filters.dateTo && r.date.slice(0, 10) > filters.dateTo) return false;
    if (q) {
      const customer = accounts.find((a) => a.id === r.customerId)?.name ?? "";
      const biz = vendors.find((v) => v.id === r.businessId)?.name ?? "";
      const prod = r.productId ? products.find((p) => p.id === r.productId)?.name ?? "" : "";
      const rider = r.riderId ? riders.find((rd) => rd.id === r.riderId)?.name ?? "" : "";
      const hay = [r.id, r.orderId, r.comment, customer, biz, prod, rider].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeReviewTargetBreakdowns(
  reviews: Review[],
  vendors: Vendor[],
  products: Product[],
  riders: Rider[],
) {
  const byBusiness = vendors
    .map((v) => {
      const list = reviews.filter((r) => r.businessId === v.id && (inferReviewTargetType(r) === "business" || inferReviewTargetType(r) === "branch"));
      const stats = averageRating(list);
      return { id: v.id, name: v.name, ...stats };
    })
    .filter((row) => row.count > 0)
    .toSorted((a, b) => b.avg - a.avg);

  const byProduct = products
    .map((p) => {
      const list = reviews.filter((r) => r.productId === p.id && inferReviewTargetType(r) === "product");
      const stats = averageRating(list);
      return { id: p.id, name: p.name, ...stats };
    })
    .filter((row) => row.count > 0)
    .toSorted((a, b) => b.avg - a.avg);

  const byRider = riders
    .map((rd) => {
      const list = reviews.filter((r) => r.riderId === rd.id && inferReviewTargetType(r) === "rider");
      const stats = averageRating(list);
      return { id: rd.id, name: rd.name, ...stats };
    })
    .filter((row) => row.count > 0)
    .toSorted((a, b) => b.avg - a.avg);

  return { byBusiness, byProduct, byRider };
}
