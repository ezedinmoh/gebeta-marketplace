import { coupons } from "@/lib/catalog";
import type { AppData, Account, Order, OrderStatus } from "../types";
import { SEED_PASSWORD } from "@/config";
import { createSuperAdminState } from "./super-admin-data";
type LegacyData = Omit<
  AppData,
  | "version"
  | "demoOrders"
  | "payments"
  | "refunds"
  | "settlements"
  | "riderEarnings"
  | "promotions"
  | "zones"
  | "supportTickets"
  | "notifications"
  | "activityLogs"
  | "platformSettings"
  | "superAdmin"
> & { version: 2 | 3 };
export function migrateData(old: LegacyData, now: Date): AppData {
  const date = now.toISOString();
  const accounts = [...old.accounts];
  for (const [id, email, name, role] of [
    ["user-admin", "admin@gebeta.com", "Ezedin Mohammed", "super_admin"],
    ["user-manager", "manager@gebeta.com", "Selam Tadesse", "manager"],
  ] as const) {
    if (!accounts.some((a) => a.id === id))
      accounts.push({
        id,
        email,
        name,
        password: SEED_PASSWORD,
        phone: "+251911234567",
        roles: [role],
        verified: true,
        status: "active",
        createdAt: date,
      });
  }
  const statuses: OrderStatus[] = [
    "placed",
    "accepted",
    "ready",
    "picked_up",
    "delivered",
    "delivered",
    "delivered",
    "cancelled",
  ];
  // Real orders come from Neon PostgreSQL — never seed 168 fake demo orders.
  const demoOrders: Order[] = [];
  const promotions = coupons.map((c) => ({
    ...c,
    startsAt: new Date(now.getTime() - 86400000).toISOString(),
    endsAt: new Date(now.getTime() + 30 * 86400000).toISOString(),
    limit: 100,
    used: 0,
    active: true,
    demo: false,
  }));
  return {
    ...old,
    version: 3,
    accounts: accounts.map((a) => ({ ...a, status: a.status ?? "active" })),
    vendors: old.vendors.map((v) => ({
      ...v,
      status: v.status ?? "active",
      isOpen: v.isOpen ?? true,
      verified: v.verified ?? true,
    })),
    riders: old.riders.map((r) => ({
      ...r,
      accountId: r.email === "rider@gebeta.com" ? "user-delivery" : (r.accountId ?? ""),
      online: true,
      zone: "Bole",
    })),
    demoOrders,
    payments: demoOrders.map((o) => ({
      id: `payment-${o.id}`,
      orderId: o.id,
      shopId: o.shop_id,
      amount: o.subtotal + o.delivery_fee,
      method: o.payment_method,
      status: o.checkout?.paymentStatus ?? "PAID",
      date: o.created_at,
      demo: true,
    })),
    refunds: [],
    settlements: old.vendors.map((v) => ({
      id: `settlement-${v.id}`,
      shopId: v.id,
      amount: demoOrders
        .filter((o) => o.shop_id === v.id && o.status === "delivered")
        .reduce((sum, o) => sum + o.subtotal * 0.9, 0),
      status: "pending",
      date,
      demo: true,
    })),
    riderEarnings: demoOrders
      .filter((o) => o.status === "delivered")
      .map((o) => ({
        id: `earning-${o.id}`,
        orderId: o.id,
        riderId: o.rider_id ?? "rider-abel",
        amount: 35,
        date: o.created_at,
        demo: true,
      })),
    promotions,
    zones: [
      ["Bole", 0, 0],
      ["Kazanchis", 10, 2],
      ["Piassa", 15, 3],
      ["CMC", 25, 5],
      ["Sarbet", 15, 3],
    ].map(([name, fee, minutes]) => ({
      id: String(name).toLowerCase(),
      name: String(name),
      fee: Number(fee),
      minutes: Number(minutes),
      active: true,
    })),
    supportTickets: old.vendors.slice(0, 4).map((v, i) => ({
      id: `ticket-${i + 1}`,
      accountId: i === 0 ? "user-delivery" : "user-seller",
      shopId: i === 0 ? "" : v.id,
      subject:
        [
          "Pickup location clarification",
          "Payment receipt review",
          "Menu availability question",
          "Settlement timing",
        ][i] ?? "Order support",
      status: "open",
      priority: i === 0 ? "high" : "normal",
      date,
      demo: true,
      messages: [
        {
          id: `message-${i}`,
          sender: "Demo customer",
          body: "Could you help me with this request? Thank you.",
          date,
        },
      ],
    })),
    notifications: accounts.map((a) => ({
      id: `notification-${a.id}`,
      accountId: a.id,
      title: "Welcome to your workspace",
      body: "Your Gebeta dashboard is ready. Demo history is labelled separately.",
      read: false,
      date,
      demo: true,
    })),
    activityLogs: old.vendors.map((v) => ({
      id: `activity-${v.id}`,
      accountId: "user-admin",
      title: `${v.name} is accepting orders`,
      date,
      demo: true,
    })),
    superAdmin: createSuperAdminState(now, old.vendors, old.products),
    platformSettings: {
      name: "Gebeta",
      supportEmail: "help@gebeta.com",
      commission: 10,
      maintenance: false,
      paymentAccount: "CBE • Demo account",
    },
  };
}
export function validStoredData(value: unknown): value is LegacyData {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    (value.version === 2 || value.version === 3) &&
    "accounts" in value &&
    Array.isArray(value.accounts) &&
    "vendors" in value &&
    Array.isArray(value.vendors) &&
    "products" in value &&
    Array.isArray(value.products) &&
    "orders" in value &&
    Array.isArray(value.orders) &&
    "riders" in value &&
    Array.isArray(value.riders) &&
    "shoppingByUser" in value &&
    typeof value.shoppingByUser === "object" &&
    "sellerApplications" in value &&
    Array.isArray(value.sellerApplications)
  );
}
export function safeAccounts(accounts: Account[]) {
  return accounts.map(({ password: _password, ...a }) => a);
}

export function isCurrentData(value: LegacyData): value is AppData {
  return (
    value.version === 3 &&
    "demoOrders" in value &&
    Array.isArray(value.demoOrders) &&
    "payments" in value &&
    Array.isArray(value.payments) &&
    "refunds" in value &&
    Array.isArray(value.refunds) &&
    "settlements" in value &&
    Array.isArray(value.settlements) &&
    "riderEarnings" in value &&
    Array.isArray(value.riderEarnings) &&
    "promotions" in value &&
    Array.isArray(value.promotions) &&
    "zones" in value &&
    Array.isArray(value.zones) &&
    "supportTickets" in value &&
    Array.isArray(value.supportTickets) &&
    "notifications" in value &&
    Array.isArray(value.notifications) &&
    "activityLogs" in value &&
    Array.isArray(value.activityLogs) &&
    "platformSettings" in value &&
    typeof value.platformSettings === "object" &&
    value.platformSettings !== null &&
    "superAdmin" in value &&
    typeof value.superAdmin === "object" &&
    value.superAdmin !== null
  );
}
