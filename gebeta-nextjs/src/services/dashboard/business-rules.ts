import type {
  BusinessAccountStatus,
  BusinessAuditEntry,
  BusinessBranch,
  BusinessLegalDocType,
  BusinessLegalDocument,
  BusinessOperationalStatus,
  BusinessVerificationStatus,
  OwnerAccountStatus,
  Product,
  Vendor,
} from "@/lib/catalog";
import type { Order } from "@/services/types";
import type { ActivityLog, Payment, Refund, Review, Settlement, SupportTicket } from "./types";

export type SafeAccountRef = {
  id: string;
  name: string;
  email: string;
  phone: string;
  verified?: boolean;
  status?: "active" | "suspended" | "blocked" | "pending" | "deactivated";
  createdAt?: string;
};

export const LEGAL_DOC_CATEGORIES: ReadonlyArray<{ type: BusinessLegalDocType; label: string }> = [
  { type: "registration_certificate", label: "Business registration certificate" },
  { type: "trade_license", label: "Trade license" },
  { type: "tax_id", label: "Tax identification (TIN)" },
  { type: "owner_id", label: "Owner identity document" },
  { type: "address_evidence", label: "Business address evidence" },
  { type: "food_permit", label: "Food-related permit" },
  { type: "bank_proof", label: "Bank / payout proof" },
];

export const OPERATING_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const BUSINESS_CATEGORIES = [
  "Juices & smoothies",
  "Ethiopian & fasting",
  "Burgers & fries",
  "Pizza & shares",
  "Coffee & bakery",
  "Desserts & bakery",
  "Grocery & market",
  "Other",
] as const;

export function getAccountStatus(vendor: Vendor): BusinessAccountStatus {
  return vendor.status ?? "active";
}

export function getVerificationStatus(vendor: Vendor): BusinessVerificationStatus {
  if (vendor.verificationStatus) return vendor.verificationStatus;
  if (vendor.verified) return "approved";
  if (vendor.status === "pending" || vendor.status === "incomplete") return "pending";
  if (vendor.status === "rejected") return "rejected";
  return vendor.status === "active" || vendor.status === "suspended" ? "approved" : "pending";
}

export function getOperationalStatus(vendor: Vendor): BusinessOperationalStatus {
  if (vendor.operationalStatus) return vendor.operationalStatus;
  return vendor.isOpen === false ? "closed" : "open";
}

export function getStorefrontStatus(vendor: Vendor): "published" | "hidden" {
  if (vendor.storefrontVisible !== undefined) return vendor.storefrontVisible ? "published" : "hidden";
  const account = getAccountStatus(vendor);
  return account === "active" ? "published" : "hidden";
}

export function getOwnerAccountStatus(vendor: Vendor, accounts: ReadonlyArray<SafeAccountRef>): OwnerAccountStatus {
  if (vendor.ownerInfo?.accountStatus) return vendor.ownerInfo.accountStatus;
  const linked = vendor.ownerId ? accounts.find((a) => a.id === vendor.ownerId) : undefined;
  if (!linked) return "active";
  return linked.status === "suspended" ? "suspended" : "active";
}

export function getBusinessOwnerSummary(vendor: Vendor, accounts: ReadonlyArray<SafeAccountRef>) {
  const linked = vendor.ownerId ? accounts.find((a) => a.id === vendor.ownerId) : undefined;
  const info = vendor.ownerInfo;
  const name = info?.name || linked?.name || "Unassigned owner";
  const email = info?.email || linked?.email || "—";
  const phone = info?.phone || linked?.phone || "—";
  const accountStatus = getOwnerAccountStatus(vendor, accounts);
  return {
    name,
    email,
    phone,
    altContact: info?.altContact ?? "",
    address: info?.address ?? vendor.location,
    idReference: info?.idReference ?? `ID-${vendor.id.slice(0, 6).toUpperCase()}`,
    dateOfBirth: info?.dateOfBirth ?? "",
    accountStatus,
    emailVerified: info?.emailVerified ?? linked?.verified ?? false,
    phoneVerified: info?.phoneVerified ?? false,
    identityVerified: info?.identityVerified ?? getVerificationStatus(vendor) === "approved",
    identityDocStatus: info?.identityDocStatus ?? (getVerificationStatus(vendor) === "approved" ? "verified" : "pending"),
    lastLogin: info?.lastLogin,
    failedAttempts: info?.failedAttempts ?? 0,
    activeSessions: info?.activeSessions ?? 0,
    securityEvents: info?.securityEvents ?? [],
    notes: info?.notes ?? [],
    createdAt: info?.createdAt ?? linked?.createdAt ?? vendor.createdAt,
  };
}

/** Single global platform commission rate (confirmed Task 5 architecture decision). */
export function getBusinessCommissionRate(_vendor: Vendor, globalRate = 10): number {
  return globalRate;
}

/** Every business supports multi-branch; derives a default Main Branch when none are saved yet. */
export function getEffectiveBranches(vendor: Vendor): BusinessBranch[] {
  if (vendor.branches && vendor.branches.length > 0) return vendor.branches;
  return [
    {
      id: `br-${vendor.id}-main`,
      name: `${vendor.name} — Main Branch`,
      address: vendor.address ?? vendor.location,
      city: vendor.city ?? "Addis Ababa",
      zone: vendor.zone ?? (vendor.location.split(",")[0]?.trim() || "Central"),
      phone: vendor.phone ?? vendor.ownerInfo?.phone ?? "—",
      hours: vendor.hours,
      prepMinutes: vendor.prepMinutes ?? 20,
      operationalStatus: getOperationalStatus(vendor),
      accountStatus: getAccountStatus(vendor) === "closed" ? "inactive" : "active",
      verificationStatus: getVerificationStatus(vendor),
      ...(vendor.coordinates ? { coordinates: vendor.coordinates } : {}),
      ...(vendor.createdAt ? { createdAt: vendor.createdAt } : {}),
    },
  ];
}

/** Per-branch availability: changing one branch never forces other branches unavailable. */
export function getProductAvailabilityForBranch(
  product: Product,
  branchId: string,
): "available" | "unavailable" | "out_of_stock" {
  const setting = product.branchSettings?.[branchId];
  if (setting) return setting.availability;
  const override = product.branchAvailability?.[branchId];
  if (override) return override;
  if (product.availabilityState === "out_of_stock") return "out_of_stock";
  return product.available === false ? "unavailable" : "available";
}

export function isDocumentExpiringSoon(expiryDate: string | undefined, nowMs: number, days = 30): boolean {
  if (!expiryDate) return false;
  const ms = new Date(expiryDate).getTime();
  if (!Number.isFinite(ms)) return false;
  const diffDays = (ms - nowMs) / 86400000;
  return diffDays >= 0 && diffDays <= days;
}

export function getEffectiveLegalDocuments(vendor: Vendor): BusinessLegalDocument[] {
  const existing = new Map((vendor.legalDocuments ?? []).map((doc) => [doc.type, doc]));
  const verified = getVerificationStatus(vendor) === "approved";
  return LEGAL_DOC_CATEGORIES.map(({ type, label }) => {
    const found = existing.get(type);
    if (found) return found;
    return {
      id: `doc-${vendor.id}-${type}`,
      type,
      label,
      status: verified ? "verified" : "pending",
      version: 1,
      history: [],
    };
  });
}

export function getLegalDocSummary(vendor: Vendor) {
  const docs = getEffectiveLegalDocuments(vendor);
  const verified = docs.filter((d) => d.status === "verified").length;
  const pending = docs.filter((d) => d.status === "pending").length;
  const rejected = docs.filter((d) => d.status === "rejected").length;
  const expired = docs.filter((d) => d.status === "expired").length;
  const missing = docs.filter((d) => d.status === "missing").length;
  const overall: "complete" | "issues" | "pending" =
    rejected > 0 || expired > 0 ? "issues" : verified === docs.length ? "complete" : "pending";
  return { total: docs.length, verified, pending, rejected, expired, missing, overall };
}

export function canBusinessAcceptOrders(vendor: Vendor): { allowed: boolean; reason?: string } {
  const account = getAccountStatus(vendor);
  if (account === "suspended") return { allowed: false, reason: "Business is suspended." };
  if (account === "closed") return { allowed: false, reason: "Business is deactivated/closed." };
  if (account === "rejected") return { allowed: false, reason: "Business verification was rejected." };
  const verification = getVerificationStatus(vendor);
  if (verification !== "approved") {
    return { allowed: false, reason: "Business must be verified before accepting public orders." };
  }
  const operational = getOperationalStatus(vendor);
  if (operational !== "open") {
    return { allowed: false, reason: `Business is currently ${operational}.` };
  }
  return { allowed: true };
}

export function canSetOperationalOpen(vendor: Vendor): { allowed: boolean; reason?: string } {
  const account = getAccountStatus(vendor);
  if (account === "suspended" || account === "closed" || account === "rejected") {
    return { allowed: false, reason: `Cannot open a business with account status "${account}".` };
  }
  const verification = getVerificationStatus(vendor);
  if (verification !== "approved") {
    return { allowed: false, reason: "Unverified businesses cannot become publicly operational." };
  }
  return { allowed: true };
}

export function orderGrossValue(order: Order): number {
  return Math.max(0, order.subtotal + order.delivery_fee - (order.discount ?? 0));
}

export function computeBusinessFinancials(
  vendor: Vendor,
  orders: Order[],
  payments: Payment[],
  refunds: Refund[],
  settlements: Settlement[],
  defaultRate = 10,
) {
  const commissionRate = getBusinessCommissionRate(vendor, defaultRate);
  const bizOrders = orders.filter((o) => o.shop_id === vendor.id);
  const delivered = bizOrders.filter((o) => o.status === "delivered");
  const grossOrderValue = delivered.reduce((sum, o) => sum + orderGrossValue(o), 0);
  const subtotalDelivered = delivered.reduce((sum, o) => sum + o.subtotal, 0);
  const deliveryFees = delivered.reduce((sum, o) => sum + o.delivery_fee, 0);
  // Preserves each order's snapshotted commission rate when available so global changes never recalculate history.
  const commissionGenerated = delivered.reduce(
    (sum, o) => sum + Math.round(o.subtotal * ((o.commissionRate ?? commissionRate) / 100)),
    0,
  );

  const bizPayments = payments.filter((p) => p.shopId === vendor.id);
  const successfulPayments = bizPayments
    .filter((p) => p.status === "PAID")
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingPayments = bizPayments
    .filter((p) => p.status === "PENDING" || p.status === "PENDING_VERIFICATION")
    .reduce((sum, p) => sum + p.amount, 0);
  const failedPayments = bizPayments
    .filter((p) => p.status === "FAILED" || p.status === "REJECTED")
    .reduce((sum, p) => sum + p.amount, 0);

  const bizRefunds = refunds.filter((r) => r.shopId === vendor.id);
  const refundedAmount = bizRefunds
    .filter((r) => r.status === "approved")
    .reduce((sum, r) => sum + r.amount, 0);
  const pendingRefunds = bizRefunds
    .filter((r) => r.status === "requested")
    .reduce((sum, r) => sum + r.amount, 0);

  // Business earnings strictly exclude delivery fees, platform commission, and approved refunds.
  const businessEarnings = Math.max(0, subtotalDelivered - commissionGenerated - refundedAmount);

  const bizSettlements = settlements.filter((s) => s.shopId === vendor.id);
  const totalPaidPayouts = bizSettlements
    .filter((s) => s.status === "paid")
    .reduce((sum, s) => sum + s.amount, 0);
  const outstandingPayouts = bizSettlements
    .filter((s) => s.status === "pending" || s.status === "review")
    .reduce((sum, s) => sum + s.amount, 0);

  return {
    commissionRate,
    grossOrderValue,
    subtotalDelivered,
    deliveryFees,
    commissionGenerated,
    businessEarnings,
    successfulPayments,
    pendingPayments,
    failedPayments,
    refundedAmount,
    pendingRefunds,
    totalPaidPayouts,
    outstandingPayouts,
    settlements: bizSettlements,
    refunds: bizRefunds,
    payments: bizPayments,
  };
}

export type BusinessAlertItem = {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  detail: string;
  targetTab: string;
};

export function computeBusinessMetrics(
  vendor: Vendor,
  context: {
    orders: Order[];
    products: Product[];
    payments: Payment[];
    refunds: Refund[];
    settlements: Settlement[];
    reviews: Review[];
    tickets: SupportTicket[];
    defaultCommission: number;
  },
  nowMs: number,
  granularity: "daily" | "weekly" | "monthly" = "daily",
) {
  const orders = context.orders.filter((o) => o.shop_id === vendor.id);
  const products = context.products.filter((p) => p.vendorId === vendor.id);
  const reviews = context.reviews.filter((r) => r.businessId === vendor.id);
  const tickets = context.tickets.filter((t) => t.shopId === vendor.id);
  const finance = computeBusinessFinancials(
    vendor,
    context.orders,
    context.payments,
    context.refunds,
    context.settlements,
    context.defaultCommission,
  );

  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const todayOrders = orders.filter((o) => new Date(o.created_at).getTime() >= startOfToday.getTime());
  const delivered = orders.filter((o) => o.status === "delivered");
  const cancelled = orders.filter((o) => o.status === "cancelled");
  const placed = orders.filter((o) => o.status === "placed");
  const preparing = orders.filter((o) => o.status === "accepted" || o.status === "ready");
  const inDelivery = orders.filter((o) => o.status === "picked_up");
  const delayedOrders = orders.filter((o) => {
    if (o.status === "delivered" || o.status === "cancelled") return false;
    const elapsedMin = (nowMs - new Date(o.created_at).getTime()) / 60000;
    return elapsedMin > (o.delivery_minutes || 35) + 15;
  });

  const aov = delivered.length ? Math.round(finance.grossOrderValue / delivered.length) : 0;

  // Product stats
  const productSalesMap = new Map<string, number>();
  delivered.forEach((o) => {
    o.items.forEach((item) => {
      productSalesMap.set(item.productId, (productSalesMap.get(item.productId) ?? 0) + item.quantity);
    });
  });
  const activeProducts = products.filter((p) => (p.availabilityState ?? (p.available === false ? "unavailable" : "available")) === "available" && p.published !== false);
  const unavailableProducts = products.filter((p) => p.available === false || p.availabilityState === "unavailable" || p.availabilityState === "temporarily_unavailable");
  const outOfStockProducts = products.filter((p) => p.availabilityState === "out_of_stock" || (p.trackStock && (p.stock ?? 0) <= 0));
  const bestSellers = products
    .toSorted((a, b) => (productSalesMap.get(b.id) ?? b.sold) - (productSalesMap.get(a.id) ?? a.sold))
    .slice(0, 5);
  const noSalesProducts = products.filter((p) => (productSalesMap.get(p.id) ?? 0) === 0);

  // Customer stats
  const ordersByCustomer = new Map<string, number>();
  orders.forEach((o) => ordersByCustomer.set(o.customer_id, (ordersByCustomer.get(o.customer_id) ?? 0) + 1));
  const uniqueCustomers = ordersByCustomer.size;
  const repeatCustomers = [...ordersByCustomer.values()].filter((c) => c > 1).length;
  const newCustomers = uniqueCustomers - repeatCustomers;
  const avgRating = reviews.length
    ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
    : vendor.rating;

  // Trend series
  const bucketCount = granularity === "daily" ? 7 : granularity === "weekly" ? 6 : 6;
  const bucketMs =
    granularity === "daily" ? 86400000 : granularity === "weekly" ? 7 * 86400000 : 30 * 86400000;
  const trendSeries = Array.from({ length: bucketCount }, (_, i) => {
    const end = nowMs - (bucketCount - 1 - i) * bucketMs;
    const start = end - bucketMs;
    const slice = orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t > start && t <= end;
    });
    const sliceDelivered = slice.filter((o) => o.status === "delivered");
    const gov = sliceDelivered.reduce((s, o) => s + orderGrossValue(o), 0);
    const sub = sliceDelivered.reduce((s, o) => s + o.subtotal, 0);
    const commission = Math.round(sub * (finance.commissionRate / 100));
    const earnings = Math.max(0, sub - commission);
    const date = new Date(end);
    const label =
      granularity === "monthly"
        ? date.toLocaleDateString("en-US", { month: "short" })
        : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return {
      label,
      orders: slice.length,
      completed: sliceDelivered.length,
      cancelled: slice.filter((o) => o.status === "cancelled").length,
      gov,
      commission,
      earnings,
    };
  });

  // Delivery stats
  const failedDeliveries = orders.filter((o) => o.deliveryStatus === "failed").length;
  const avgDeliveryMin = delivered.length
    ? Math.round(delivered.reduce((s, o) => s + (o.delivery_minutes || 25), 0) / delivered.length)
    : 0;
  const avgPickupWaitMin = orders.length
    ? Math.round(
        orders.reduce((s, o) => {
          const accepted = o.status_times?.accepted ? new Date(o.status_times.accepted).getTime() : 0;
          const picked = o.status_times?.picked_up ? new Date(o.status_times.picked_up).getTime() : 0;
          return s + (accepted && picked && picked > accepted ? (picked - accepted) / 60000 : 12);
        }, 0) / orders.length,
      )
    : 0;

  // Alerts
  const alerts: BusinessAlertItem[] = [];
  if (getAccountStatus(vendor) === "suspended") {
    alerts.push({ id: "suspended", severity: "critical", title: "Business is suspended", detail: "New orders are blocked until reactivated.", targetTab: "info" });
  }
  const docSummary = getLegalDocSummary(vendor);
  if (docSummary.rejected > 0) {
    alerts.push({ id: "doc-rejected", severity: "high", title: `${docSummary.rejected} verification document(s) rejected`, detail: "Review and request resubmission.", targetTab: "verification" });
  }
  if (docSummary.expired > 0) {
    alerts.push({ id: "doc-expired", severity: "high", title: `${docSummary.expired} document(s) expired`, detail: "Renew license/permits to remain compliant.", targetTab: "verification" });
  }
  const missingImg = products.filter((p) => !p.image).length;
  if (missingImg > 0) {
    alerts.push({ id: "missing-img", severity: "low", title: `${missingImg} product(s) missing images`, detail: "Add photos to improve storefront conversion.", targetTab: "products" });
  }
  if (unavailableProducts.length > 0) {
    alerts.push({ id: "unavail", severity: "medium", title: `${unavailableProducts.length} product(s) unavailable`, detail: "Hidden or paused from customers.", targetTab: "products" });
  }
  const cancelRate = orders.length ? Math.round((cancelled.length / orders.length) * 100) : 0;
  if (orders.length >= 3 && cancelRate >= 20) {
    alerts.push({ id: "cancel-rate", severity: "high", title: `High cancellation rate (${cancelRate}%)`, detail: "Investigate preparation or fulfillment issues.", targetTab: "orders" });
  }
  const openTickets = tickets.filter((t) => t.status !== "resolved").length;
  if (openTickets > 0) {
    alerts.push({ id: "tickets", severity: "medium", title: `${openTickets} open support ticket(s)`, detail: "Review customer complaints.", targetTab: "reviews" });
  }
  if (finance.outstandingPayouts > 0) {
    alerts.push({ id: "payout", severity: "medium", title: "Outstanding payout awaiting review", detail: `${Math.round(finance.outstandingPayouts).toLocaleString()} ETB pending settlement.`, targetTab: "finance" });
  }

  return {
    kpis: {
      totalOrders: orders.length,
      ordersToday: todayOrders.length,
      completedOrders: delivered.length,
      cancelledOrders: cancelled.length,
      grossOrderValue: finance.grossOrderValue,
      commission: finance.commissionGenerated,
      businessEarnings: finance.businessEarnings,
      aov,
    },
    finance,
    trendSeries,
    products: {
      total: products.length,
      active: activeProducts.length,
      unavailable: unavailableProducts.length,
      outOfStock: outOfStockProducts.length,
      bestSellers,
      noSales: noSalesProducts,
    },
    customers: { unique: uniqueCustomers, newCustomers, repeatCustomers, avgRating },
    operations: {
      awaitingAcceptance: placed.length,
      preparing: preparing.length,
      inDelivery: inDelivery.length,
      delayed: delayedOrders.length,
    },
    delivery: {
      total: orders.length,
      active: preparing.length + inDelivery.length,
      delivered: delivered.length,
      failed: failedDeliveries,
      cancelled: cancelled.length,
      delayed: delayedOrders.length,
      avgDeliveryMin,
      avgPickupWaitMin,
    },
    reviews: { total: reviews.length, avgRating, openTickets },
    alerts,
  };
}

export function buildBusinessActivity(
  vendor: Vendor,
  activityLogs: ActivityLog[],
  accounts: ReadonlyArray<SafeAccountRef>,
): BusinessAuditEntry[] {
  const entries: BusinessAuditEntry[] = [...(vendor.activityHistory ?? []), ...(vendor.verificationEvents ?? [])];
  (vendor.commissionHistory ?? []).forEach((c) => {
    entries.push({
      id: `comm-${c.id}`,
      section: "Finance",
      action: "Commission rate updated",
      actor: c.actor,
      previousValue: `${c.previousRate}%`,
      newValue: `${c.newRate}%`,
      ...(c.reason ? { reason: c.reason } : {}),
      status: "warning",
      timestamp: c.timestamp,
    });
  });
  activityLogs
    .filter((log) => log.title.toLowerCase().includes(vendor.name.toLowerCase()) || log.resource === vendor.id)
    .forEach((log) => {
      const actor = accounts.find((a) => a.id === log.accountId)?.name ?? log.accountId;
      entries.push({
        id: `log-${log.id}`,
        section: "Platform",
        action: log.title,
        actor,
        ...(log.after ? { newValue: log.after } : {}),
        status: "ok",
        timestamp: log.date,
      });
    });
  return entries.toSorted((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export {
  type BusinessDirectoryFilters,
  defaultBusinessFilters,
  filterBusinesses,
  computeDirectoryCounts,
} from "./business-directory-rules";
