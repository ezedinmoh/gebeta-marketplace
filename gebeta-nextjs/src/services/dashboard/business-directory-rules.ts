import type {
  BusinessAccountStatus,
  BusinessOperationalStatus,
  BusinessVerificationStatus,
  Vendor,
} from "@/lib/catalog";
import type { Order } from "@/services/types";
import {
  getAccountStatus,
  getBusinessOwnerSummary,
  getEffectiveBranches,
  getLegalDocSummary,
  getOperationalStatus,
  getVerificationStatus,
  type SafeAccountRef,
} from "./business-rules";

export type BusinessDirectoryFilters = {
  q: string;
  tab: "all" | BusinessAccountStatus;
  category: string;
  verification: "all" | BusinessVerificationStatus;
  operational: "all" | BusinessOperationalStatus;
  location: string;
  dateFrom: string;
  dateTo: string;
  performance: "all" | "high" | "medium" | "low";
  accountStatus: "all" | BusinessAccountStatus;
  legalStatus: "all" | "complete" | "pending" | "issues";
  branches: "all" | "single" | "multi";
};

export function defaultBusinessFilters(): BusinessDirectoryFilters {
  return {
    q: "",
    tab: "all",
    category: "all",
    verification: "all",
    operational: "all",
    location: "all",
    dateFrom: "",
    dateTo: "",
    performance: "all",
    accountStatus: "all",
    legalStatus: "all",
    branches: "all",
  };
}

export function filterBusinesses(
  vendors: Vendor[],
  accounts: ReadonlyArray<SafeAccountRef>,
  orders: Order[],
  filters: BusinessDirectoryFilters,
): Vendor[] {
  const query = filters.q.trim().toLowerCase();
  return vendors.filter((vendor) => {
    const accountStatus = getAccountStatus(vendor);
    const verification = getVerificationStatus(vendor);
    const operational = getOperationalStatus(vendor);
    const owner = getBusinessOwnerSummary(vendor, accounts);
    const legal = getLegalDocSummary(vendor);
    const bizOrders = orders.filter((o) => o.shop_id === vendor.id);

    if (filters.tab !== "all") {
      if (filters.tab === "pending") {
        if (verification !== "pending" && accountStatus !== "pending") return false;
      } else if (accountStatus !== filters.tab) {
        return false;
      }
    }
    if (filters.accountStatus !== "all" && accountStatus !== filters.accountStatus) return false;
    if (filters.verification !== "all" && verification !== filters.verification) return false;
    if (filters.operational !== "all" && operational !== filters.operational) return false;
    if (filters.category !== "all" && vendor.category !== filters.category) return false;
    if (filters.location !== "all" && !vendor.location.toLowerCase().includes(filters.location.toLowerCase())) {
      return false;
    }
    if (filters.legalStatus !== "all" && legal.overall !== filters.legalStatus) return false;
    if (filters.branches !== "all") {
      const branchCount = getEffectiveBranches(vendor).length;
      if (filters.branches === "single" && branchCount !== 1) return false;
      if (filters.branches === "multi" && branchCount < 2) return false;
    }
    if (filters.dateFrom && vendor.createdAt && vendor.createdAt.slice(0, 10) < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && vendor.createdAt && vendor.createdAt.slice(0, 10) > filters.dateTo) {
      return false;
    }
    if (filters.performance !== "all") {
      if (filters.performance === "high" && !(vendor.rating >= 4.7 && bizOrders.length >= 5)) return false;
      if (filters.performance === "medium" && (vendor.rating < 4.2 || (vendor.rating >= 4.7 && bizOrders.length >= 5))) return false;
      if (filters.performance === "low" && vendor.rating >= 4.2 && bizOrders.length >= 2) return false;
    }
    if (query) {
      const hay = [
        vendor.name,
        vendor.id,
        vendor.category,
        vendor.location,
        vendor.registrationNumber ?? "",
        owner.name,
        owner.email,
        owner.phone,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function computeDirectoryCounts(vendors: Vendor[]) {
  const totalActiveBranches = vendors.reduce(
    (sum, v) => sum + getEffectiveBranches(v).filter((b) => b.accountStatus === "active").length,
    0,
  );
  return {
    all: vendors.length,
    active: vendors.filter((v) => getAccountStatus(v) === "active").length,
    pending: vendors.filter((v) => getVerificationStatus(v) === "pending" || getAccountStatus(v) === "pending").length,
    incomplete: vendors.filter((v) => getAccountStatus(v) === "incomplete").length,
    rejected: vendors.filter((v) => getAccountStatus(v) === "rejected").length,
    suspended: vendors.filter((v) => getAccountStatus(v) === "suspended").length,
    closed: vendors.filter((v) => getAccountStatus(v) === "closed").length,
    totalActiveBranches,
  };
}
