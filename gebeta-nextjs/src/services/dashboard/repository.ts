import { getAppData, updateAppData } from "../app-store";
import { getCurrentAccount } from "../auth-service";
import { can, staffRole } from "./policy";
import { safeAccounts } from "./migration";
import { getEffectiveCommissionBase, getEffectiveSettlementPolicy } from "./finance-rules";
import type { Action, Resource } from "./types";
import type { AppData, Order, Rider } from "../types";
import { queryOptions } from "@tanstack/react-query";
import { redirect } from "@/lib/navigation";
import { gebetaApi, type ApiCheckout, type ApiSellerOrder } from "@/lib/gebeta-api";
import { sellerOrderToUi } from "../api-adapters";
import { apiBusinessToVendor, apiProductToUi } from "../marketplace-service";
import type { Product, Vendor } from "@/lib/catalog";
export async function authorized(resource: Resource, action: Action = "view") {
  const account = await getCurrentAccount();
  const role = staffRole(account?.roles ?? []);
  if (!account || !role || account.status === "suspended" || !can(role, action, resource))
    throw new Error("You do not have permission for this action.");
  return { account, role };
}
export async function guard(resource: Resource) {
  const account = await getCurrentAccount();
  const role = staffRole(account?.roles ?? []);
  if (!account || account.status === "suspended") throw redirect({ to: "/login" });
  if (!role || !can(role, "view", resource)) throw redirect({ to: "/" });
}
export function scopeData(data: AppData, accountId: string, role: ReturnType<typeof staffRole>) {
  const state = data.superAdmin;
  const source: AppData =
    role === "super_admin" && state
      ? {
        ...data,
        accounts: [...data.accounts, ...state.accounts],
        vendors: [...data.vendors, ...state.vendors],
        products: [...data.products, ...state.products],
        riders: [...data.riders, ...state.riders],
        demoOrders: state.orders,
        payments: [...data.payments.filter((payment) => !payment.demo), ...state.payments],
        refunds: [...data.refunds.filter((refund) => !refund.demo), ...state.refunds],
        settlements: state.settlements,
        riderEarnings: [...data.riderEarnings.filter((earning) => !earning.demo), ...state.riderEarnings],
        promotions: [...data.promotions.filter((promotion) => !promotion.demo), ...state.promotions],
        supportTickets: [...data.supportTickets.filter((ticket) => !ticket.demo), ...state.supportTickets],
        notifications: [...data.notifications.filter((notification) => !notification.demo), ...state.notifications],
        activityLogs: [...data.activityLogs.filter((activity) => !activity.demo), ...state.activityLogs],
        sellerApplications: [...data.sellerApplications, ...state.sellerApplications],
      }
      : data;
  const shopIds = new Set(
    source.vendors.filter((v) => role !== "seller" || v.ownerId === accountId).map((v) => v.id),
  );
  const rider = source.riders.find((r) => r.accountId === accountId);
  const ownOrder = (o: Order) =>
    role === "seller"
      ? shopIds.has(o.shop_id)
      : role === "delivery"
        ? o.rider_id === rider?.id
        : true;
  const orders = [...source.orders, ...source.demoOrders]
    .filter(ownOrder)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
  const customerIds = new Set(orders.map((o) => o.customer_id));
  const activeDeliveryOrders =
    role === "delivery"
      ? orders.filter((o) => ["accepted", "ready", "picked_up"].includes(o.status))
      : [];
  const activeCustomerIds = new Set(activeDeliveryOrders.map((o) => o.customer_id));
  const riderAvailableOrders =
    role === "delivery"
      ? [...source.orders, ...source.demoOrders]
        .filter((o) => !o.rider_id && o.status === "ready")
        .map((o) => {
          if (!o.checkout) return o;
          return { ...o, checkout: { ...o.checkout, phone: "" } };
        })
        .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
      : [];
  const availableShopIds = new Set(riderAvailableOrders.map((o) => o.shop_id));
  const cfgVals = source.platformSettings?.configValues ?? {};
  const rawRadius = Number(cfgVals["delivery.searchRadiusKm"]);
  const rawMax = Number(cfgVals["delivery.maxActivePerRider"]);
  const rawMode = cfgVals["delivery.assignmentMode"];
  return {
    role,
    vendors:
      role === "delivery"
        ? source.vendors.filter((v) => orders.some((o) => o.shop_id === v.id) || availableShopIds.has(v.id))
        : source.vendors.filter((v) => shopIds.has(v.id)),
    products: role === "delivery" ? [] : source.products.filter((p) => shopIds.has(p.vendorId)),
    orders,
    accounts: safeAccounts(
      source.accounts.filter((a) =>
        role === "seller"
          ? customerIds.has(a.id) || a.id === accountId
          : role === "delivery"
            ? a.id === accountId || activeCustomerIds.has(a.id)
            : true,
      ),
    ).map((a) => (role === "seller" && a.id !== accountId ? { ...a, email: "", phone: "" } : a)),
    riders:
      role === "delivery" ? source.riders.filter((r) => r.accountId === accountId) : source.riders,
    payments: role === "delivery" ? [] : source.payments.filter((p) => shopIds.has(p.shopId)),
    refunds: role === "delivery" ? [] : source.refunds.filter((p) => shopIds.has(p.shopId)),
    settlements: role === "delivery" ? [] : source.settlements.filter((p) => shopIds.has(p.shopId)),
    riderEarnings: source.riderEarnings.filter((e) =>
      role === "delivery" ? e.riderId === rider?.id : role !== "seller",
    ),
    promotions: role === "delivery" ? [] : source.promotions.filter((p) => shopIds.has(p.vendorId)),
    zones: source.zones,
    supportTickets: source.supportTickets.filter((t) =>
      ["seller", "delivery"].includes(role ?? "") ? t.accountId === accountId : true,
    ),
    notifications: source.notifications.filter((n) => n.accountId === accountId),
    activityLogs: source.activityLogs.filter(
      (a) => role === "super_admin" || role === "manager" || a.accountId === accountId,
    ),
    sellerApplications: role === "super_admin" || role === "manager" ? source.sellerApplications : [],
    platformSettings: role === "super_admin" ? source.platformSettings : null,
    superAdmin: role === "super_admin" ? state : null,
    // Strictly scoped read-only business context for Business Owner dashboards (no marketplace-wide data or secrets).
    businessReviews:
      role === "seller" && state
        ? state.reviews.filter((r) => shopIds.has(r.businessId) && r.status !== "removed" && r.status !== "rejected")
        : [],
    businessPayoutRuns:
      role === "seller" && state
        ? state.payoutRuns.filter((run) => run.shopId !== undefined && shopIds.has(run.shopId))
        : [],
    businessAnnouncements:
      role === "seller" && state
        ? (state.broadcasts ?? []).filter((b) => b.status === "sent_demo").slice(0, 6)
        : [],
    businessFinanceConfig:
      role === "seller"
        ? {
          commissionRate: source.platformSettings?.commission ?? 10,
          commissionBase: getEffectiveCommissionBase(source.platformSettings),
          settlementDayOfMonth: getEffectiveSettlementPolicy(source.platformSettings).settlementDayOfMonth,
        }
        : null,
    businessMenus: role === "seller" && state ? (state.menus ?? []) : [],
    businessDisputes:
      role === "seller" && state
        ? state.disputes.filter((disp) => disp.shopId !== undefined && shopIds.has(disp.shopId))
        : [],
    riderAvailableOrders,
    riderConfig:
      role === "delivery"
        ? {
          searchRadiusKm: Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 10,
          maxActiveDeliveries: Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 3,
          assignmentMode: rawMode === "automatic" ? ("automatic" as const) : ("manual" as const),
        }
        : null,
  };
}
export async function readDashboard(resource: Resource) {
  const { account, role } = await authorized(resource);
  const data = getAppData();
  // Payments for new storefront orders are derived, never represented as provider-confirmed.
  const missing = data.orders.filter((o) => !data.payments.some((p) => p.orderId === o.id));
  if (missing.length)
    updateAppData((d) => {
      d.payments.push(
        ...missing.map((o) => ({
          id: `payment-${o.id}`,
          orderId: o.id,
          shopId: o.shop_id,
          amount: o.subtotal + o.delivery_fee,
          method: o.payment_method,
          status: o.checkout?.paymentStatus ?? "PENDING",
          date: o.created_at,
          demo: false,
        })),
      );
    });

  // Overlay real API orders, payments, vendors, and products so the dashboard shows live data.
  const apiOrders: Order[] = [];
  const apiVendors: Vendor[] = [];
  const apiProducts: Product[] = [];
  const apiPayments: Array<{
    id: string; orderId: string; shopId: string; amount: number;
    method: string; status: string; date: string; demo: boolean;
    providerRef?: string;
  }> = [];
  try {
    const [vendorsRes, productsRes] = await Promise.all([
      gebetaApi.catalog.listVendors(),
      gebetaApi.catalog.listProducts(),
    ]);
    const liveVendors = vendorsRes.vendors.map(apiBusinessToVendor);
    const liveProducts = productsRes.products.map((p) => apiProductToUi(p, p.businessId));
    if (role === "seller") {
      const owned = liveVendors.filter((v) => v.ownerId === account.id);
      const ownedIds = new Set(owned.map((v) => v.id));
      apiVendors.push(...owned);
      apiProducts.push(...liveProducts.filter((p) => ownedIds.has(p.vendorId)));
    } else if (role !== "delivery") {
      apiVendors.push(...liveVendors);
      apiProducts.push(...liveProducts);
    }
  } catch {
    // Fall back to localStorage catalog only if API is unreachable.
  }
  try {
    if (role === "super_admin" || role === "manager") {
      const result = await gebetaApi.admin.listCheckouts();
      for (const co of result.checkouts as ApiCheckout[]) {
        for (const o of co.orders as ApiSellerOrder[]) {
          apiOrders.push(sellerOrderToUi(o, co));
        }
        if (co.orders.length && (co as unknown as { payment?: { id: string; amount: number; status: string; provider: string } }).payment) {
          const pay = (co as unknown as { payment: { id: string; amount: number; status: string; provider: string; reference: string | null; createdAt: string } }).payment;
          apiPayments.push({
            id: pay.id,
            orderId: co.orders[0]!.id,
            shopId: co.orders[0]!.businessId,
            amount: pay.amount,
            method: pay.provider,
            status: pay.status,
            date: pay.createdAt,
            demo: false,
            providerRef: pay.reference ?? undefined,
          });
        }
      }
    } else if (role === "seller") {
      const result = await gebetaApi.seller.listOrders();
      for (const o of result.orders as ApiSellerOrder[]) {
        apiOrders.push(sellerOrderToUi(o));
      }
    }
  } catch {
    // Fall back to localStorage only.
  }

  const apiRiders: Rider[] = [];
  try {
    if (role === "super_admin" || role === "manager") {
      const result = await gebetaApi.admin.listRiders();
      apiRiders.push(...result.riders);
    }
  } catch {
    // Fall back to empty if unreachable.
  }

  const scopedBase = scopeData(getAppData(), account.id, role);
  // Merge: de-duplicate by id, real API data takes precedence.
  const existingOrderIds = new Set(apiOrders.map((o) => o.id));
  const mergedOrders = [
    ...apiOrders,
    ...scopedBase.orders.filter((o) => !existingOrderIds.has(o.id)),
  ];
  const existingPaymentIds = new Set(apiPayments.map((p) => p.id));
  const mergedPayments = [
    ...apiPayments,
    ...scopedBase.payments.filter((p) => !existingPaymentIds.has(p.id)),
  ];
  const liveVendorsResult = apiVendors;
  const liveProductsResult = apiProducts;

  return {
    account: { id: account.id, name: account.name, email: account.email, phone: account.phone },
    ...scopedBase,
    vendors: liveVendorsResult.length > 0 ? liveVendorsResult : scopedBase.vendors,
    products: liveProductsResult,
    orders: mergedOrders,
    payments: mergedPayments,
    riders: role === "super_admin" || role === "manager" ? apiRiders : scopedBase.riders,
  };
}
export const dashboardQuery = (resource: Resource) =>
  queryOptions({
    queryKey: ["private", "dashboard", resource],
    queryFn: () => readDashboard(resource),
    staleTime: 0,
  });
export type DashboardData = Awaited<ReturnType<typeof readDashboard>>;
