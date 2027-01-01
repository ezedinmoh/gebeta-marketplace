import { SEED_PASSWORD } from "@/config";
import type { Account, Order, OrderStatus, Rider } from "../types";
import type { Product, Vendor } from "@/lib/catalog";
import type { SuperAdminState } from "../types";
import type { CategoryRecord, Review } from "./types";
import type { SellerApplication } from "../types";

const zones = ["Bole", "Kazanchis", "Piassa", "CMC", "Sarbet", "Megenagna"];
const businessNames = [
  "Addis Ababa Kitchen",
  "Bole Bowl Co.",
  "Merkato Fresh Market",
  "Zoma Coffee House",
  "Lalibela Fast Food",
  "CMC Green Eats",
  "Sarbet Juice Lab",
  "Piassa Pasta Bar",
  "Megenagna Grill",
  "Kazanchis Cake Studio",
  "Bole Burger Club",
  "Habesha Vegan Table",
  "Addis Roastery",
  "Sunny Side Bakery",
  "The Daily Injera",
  "Mango & Mint",
  "Atlas Pizza Works",
  "Sheger Shawarma",
];
const productImages = [
  "/assets/food-doro-wat.webp",
  "/assets/food-beyaynetu.webp",
  "/assets/food-cheeseburger.webp",
  "/assets/food-pepperoni-pizza.webp",
  "/assets/food-cappuccino.webp",
  "/assets/food-butter-croissant.webp",
];
const statuses: OrderStatus[] = ["placed", "accepted", "ready", "picked_up", "delivered", "cancelled"];
const iso = (date: Date) => date.toISOString();
const daysAgo = (now: Date, days: number, hours = 0) =>
  new Date(now.getTime() - days * 86400000 - hours * 3600000);

function demoAccount(index: number): Account {
  const first = ["Hanna", "Noah", "Liya", "Samuel", "Meron", "Daniel", "Sara", "Yonas"][index % 8]!;
  const last = ["Bekele", "Tadesse", "Alemu", "Getachew", "Mohammed", "Haile"][index % 6]!;
  return {
    id: `demo-customer-${index + 1}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}${index + 1}@example.demo`,
    password: SEED_PASSWORD,
    name: `${first} ${last}`,
    phone: `+2519${String(10000000 + index * 137).slice(0, 8)}`,
    roles: ["customer"],
    verified: true,
    status: index % 47 === 0 ? "suspended" : "active",
    createdAt: iso(daysAgo(new Date("2026-12-28T12:00:00.000Z"), 300 - (index % 280))),
  };
}

function extraVendor(base: Vendor, index: number): Vendor {
  const name = businessNames[index]!;
  const id = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "");
  return {
    ...base,
    id,
    name,
    initials: name.split(" ").map((part) => part[0]).slice(0, 2).join(""),
    location: `${zones[index % zones.length]}, Addis Ababa`,
    category: ["Ethiopian & fasting", "Burgers & fries", "Juices & smoothies", "Coffee & bakery", "Pizza & shares"][index % 5]!,
    rating: Number((4.3 + (index % 7) / 10).toFixed(1)),
    reviews: 80 + index * 37,
    followers: `${(1.2 + index * 0.4).toFixed(1)}k`,
    deliveryTime: `${15 + (index % 4) * 5}–${30 + (index % 4) * 5} min`,
    hours: index % 3 === 0 ? "07:00–22:00" : "09:00–23:00",
    badge: index % 3 === 0 ? "Top Seller" : index % 3 === 1 ? "Fast delivery" : "New store",
    description: `${name} serves a considered menu of local favourites, prepared for delivery across Addis Ababa.`,
    deliveryFee: 35 + (index % 4) * 5,
    status: index % 11 === 0 ? "pending" : "active",
    isOpen: index % 9 !== 0,
    verified: index % 11 !== 0,
  };
}

function extraProduct(base: Product, vendor: Vendor, index: number, variant: number): Product {
  const suffix = ["House Special", "Family Table", "Market Favourite"][variant]!;
  return {
    ...base,
    id: `${vendor.id}-product-${variant + 1}`,
    name: `${base.name} · ${suffix}`,
    vendorId: vendor.id,
    image: productImages[(index + variant) % productImages.length]!,
    price: base.price + index * 5 + variant * 35,
    detailPrice: (base.detailPrice ?? base.price) + index * 5 + variant * 35,
    sold: 40 + ((index * 83 + variant * 47) % 900),
    reviews: 12 + ((index * 13 + variant * 7) % 160),
    rating: Number((4.2 + ((index + variant) % 8) / 10).toFixed(1)),
    isNew: variant === 2,
    available: index % 13 !== 0 || variant !== 1,
  };
}

function buildOrders(now: Date, vendors: Vendor[], products: Product[], customers: Account[], riders: Rider[]): Order[] {
  if (!vendors.length || !products.length || !customers.length || !riders.length) return [];
  return Array.from({ length: 1200 }, (_, index) => {
    const vendor = vendors[(index * 7) % vendors.length]!;
    const product = products.find((item) => item.vendorId === vendor.id) ?? products[index % products.length]!;
    const customer = customers[(index * 11) % customers.length]!;
    const days = Math.floor(index / 3.3);
    const recent = days < 12;
    const status = recent
      ? statuses[(index * 5) % statuses.length]!
      : index % 19 === 0
        ? "cancelled"
        : "delivered";
    const quantity = 1 + (index % 3);
    const unitPrice = product.detailPrice ?? product.price;
    const createdAt = iso(daysAgo(now, days, index % 20));
    const rider = riders[(index * 3) % riders.length]!;
    const hasRider = ["ready", "picked_up", "delivered"].includes(status);
    const paymentStatus = index % 47 === 0 ? "PENDING_VERIFICATION" : index % 61 === 0 ? "PENDING" : "PAID";
    return {
      id: `demo-order-${String(20000000000 + index)}`,
      demo: true,
      customer_id: customer.id,
      shop_id: vendor.id,
      items: [{ productId: product.id, name: product.name, size: "M", quantity, unitPrice }],
      status,
      address: `${zones[index % zones.length]} landmark, Addis Ababa`,
      zone: zones[index % zones.length]!,
      payment_method: index % 3 === 0 ? "Telebirr" : index % 3 === 1 ? "CBE Birr" : "Cash on delivery",
      subtotal: unitPrice * quantity,
      delivery_fee: 35 + (index % 4) * 5,
      delivery_minutes: 18 + (index % 5) * 5,
      rider_id: hasRider ? rider.id : null,
      created_at: createdAt,
      status_times: { placed: createdAt, ...(hasRider ? { assigned: createdAt } : {}) },
      checkout: {
        name: customer.name,
        phone: customer.phone,
        location: null,
        provider: index % 2 ? "telebirr" : "cbe-birr",
        receipt: null,
        paymentStatus,
      },
      ...(index % 37 === 0 ? { issue: "Delivery is outside the promised time window" } : {}),
    } satisfies Order;
  });
}

export function createSuperAdminState(
  now: Date,
  baseVendors: Vendor[],
  baseProducts: Product[],
): SuperAdminState {
  const extraVendors = businessNames.map((_, index) => extraVendor(baseVendors[index % baseVendors.length]!, index));
  const vendors = [...baseVendors, ...extraVendors];
  const extraProducts =
    baseProducts.length > 0
      ? extraVendors.flatMap((vendor, index) =>
          [0, 1, 2].map((variant) =>
            extraProduct(baseProducts[(index + variant) % baseProducts.length]!, vendor, index, variant),
          ),
        )
      : [];
  const products = [...baseProducts, ...extraProducts];
  const customers = Array.from({ length: 297 }, (_, index) => demoAccount(index));
  const staff: Account[] = Array.from({ length: 8 }, (_, index) => ({
    id: `demo-staff-${index + 1}`,
    email: `staff${index + 1}@gebeta.demo`,
    password: SEED_PASSWORD,
    name: ["Aster Worku", "Biniam Girma", "Helen Tesfaye", "Robel Assefa", "Mahi Bekele", "Dagmawi Alemu", "Sofia Tadesse", "Nahom Getnet"][index]!,
    phone: `+2519110000${String(index + 10)}`,
    roles: [index % 3 === 0 ? "manager" : index % 3 === 1 ? "seller" : "delivery"],
    verified: true,
    status: index === 6 ? "suspended" : "active",
    createdAt: iso(daysAgo(now, 90 - index * 7)),
  }));
  const riders: Rider[] = Array.from({ length: 18 }, (_, index) => ({
    id: `demo-rider-${index + 1}`,
    name: ["Mimi Alemu", "Kaleb Tadesse", "Bruk Haile", "Sena Bekele", "Yared Girma", "Lulit Alemu"][index % 6]! + ` ${index + 1}`,
    email: `rider${index + 1}@gebeta.demo`,
    active: index % 13 !== 0,
    online: index % 4 !== 0,
    zone: zones[index % zones.length]!,
  }));
  const allRiders = [
    { id: "rider-abel", name: "Abel Bekele", email: "rider@gebeta.com", active: true, online: true, zone: "Bole" },
    { id: "rider-mimi", name: "Mimi Alemu", email: "mimi@gebeta.com", active: true, online: true, zone: "Bole" },
    ...riders,
  ];
  const orders = buildOrders(now, vendors, products, customers, allRiders);
  const payments = orders.map((order) => ({
    id: `payment-${order.id}`,
    orderId: order.id,
    shopId: order.shop_id,
    amount: order.subtotal + order.delivery_fee,
    method: order.payment_method,
    status: order.checkout?.paymentStatus ?? "PAID",
    date: order.created_at,
    demo: true,
  }));
  const refunds = orders.filter((_, index) => index % 83 === 0).map((order, index) => ({
    id: `refund-${index + 1}`,
    orderId: order.id,
    shopId: order.shop_id,
    amount: order.subtotal,
    reason: ["Customer reported a missing item", "Order arrived outside the delivery window", "Duplicate order requested by customer"][index % 3]!,
    status: index % 4 === 0 ? "requested" : index % 4 === 1 ? "approved" : "rejected",
    date: order.created_at,
    demo: true,
  }));
  const reviews: Review[] = orders.filter((order) => order.status === "delivered").slice(0, 96).map((order, index) => ({
    id: `review-${index + 1}`,
    orderId: order.id,
    customerId: order.customer_id,
    businessId: order.shop_id,
    rating: 3 + (index % 3),
    comment: ["Great packaging and the food arrived warm.", "Good flavour, but delivery took a little longer.", "The portion was generous and the team was helpful."][index % 3]!,
    status: index % 13 === 0 ? "flagged" : index % 17 === 0 ? "hidden" : "published",
    date: order.created_at,
    demo: true,
  }));
  const sellerApplications: SellerApplication[] = Array.from({ length: 8 }, (_, index) => ({
    id: `application-${index + 1}`,
    business: `${["Lula's Kitchen", "Bole Greens", "Kaffa Express", "Addis Dumpling House"][index % 4]} ${index + 1}`,
    contact: ["Lula Tesfaye", "Mikias Alemu", "Sara Haile", "Nati Bekele"][index % 4]!,
    phone: `+2519220000${index + 10}`,
    type: index % 2 ? "Restaurant" : "Juice & bakery",
    location: `${zones[index % zones.length]}, Addis Ababa`,
    createdAt: iso(daysAgo(now, index + 1, index)),
    status: index % 4 === 0 ? "approved" : index % 4 === 1 ? "rejected" : "pending",
    note: index % 4 === 1 ? "Please upload a clearer business licence." : "",
  }));
  return {
    orders,
    accounts: [...customers, ...staff],
    vendors: extraVendors,
    products: extraProducts,
    riders,
    payments,
    refunds,
    settlements: vendors.map((vendor) => ({
      id: `settlement-${vendor.id}`,
      shopId: vendor.id,
      amount: Math.round(orders.filter((order) => order.shop_id === vendor.id && order.status === "delivered").reduce((sum, order) => sum + order.subtotal * 0.9, 0)),
      status: "pending",
      date: iso(now),
      demo: true,
    })),
    riderEarnings: orders.filter((order) => order.status === "delivered").map((order) => ({
      id: `earning-${order.id}`,
      orderId: order.id,
      riderId: order.rider_id ?? allRiders[0]!.id,
      amount: 35 + (order.delivery_fee - 35) / 2,
      date: order.created_at,
      demo: true,
    })),
    promotions: ["WELCOME50", "BOLE20", "FREEDELIVERY", "WEEKEND15", "HABESHA40", "FRESH30", "FAMILY100", "COFFEE10"].map((id, index) => ({
      id,
      vendorId: vendors[index % vendors.length]!.id,
      amount: [50, 20, 40, 15, 40, 30, 100, 10][index]!,
      minimum: 250 + index * 50,
      startsAt: iso(daysAgo(now, 20)),
      endsAt: iso(new Date(now.getTime() + (30 + index * 5) * 86400000)),
      limit: 100 + index * 25,
      used: 12 + index * 9,
      active: index !== 6,
      demo: true,
    })),
    supportTickets: Array.from({ length: 16 }, (_, index) => ({
      id: `demo-ticket-${index + 1}`,
      accountId: customers[index % customers.length]!.id,
      shopId: vendors[index % vendors.length]!.id,
      subject: ["Missing item in my order", "Question about a refund", "Delivery arrived late", "Business menu update"][index % 4]!,
      status: index % 5 === 0 ? "resolved" : "open",
      priority: index % 4 === 0 ? "high" : "normal",
      date: iso(daysAgo(now, index % 9, index)),
      demo: true,
      messages: [{ id: `demo-message-${index}`, sender: customers[index % customers.length]!.name, body: "Could you help me with this request? I have included the order details.", date: iso(daysAgo(now, index % 9, index)) }],
    })),
    notifications: Array.from({ length: 10 }, (_, index) => ({
      id: `admin-notification-${index + 1}`,
      accountId: "user-admin",
      title: ["New seller application", "Refund needs review", "Delivery SLA alert", "Weekly report is ready"][index % 4]!,
      body: "This is a labelled demo notification. No external message was sent.",
      read: index > 3,
      date: iso(daysAgo(now, index % 5, index)),
      demo: true,
    })),
    activityLogs: Array.from({ length: 32 }, (_, index) => ({
      id: `demo-activity-${index + 1}`,
      accountId: index % 3 === 0 ? "user-admin" : "user-manager",
      title: `${["Selam Tadesse", "Ezedin Mohammed", "Aster Worku"][index % 3]} ${["updated delivery zone fees", "approved a seller application", "reviewed a refund", "published a home banner"][index % 4]}`,
      date: iso(daysAgo(now, index % 14, index)),
      demo: true,
    })),
    sellerApplications,
    reviews,
    categories: ["Ethiopian", "Burgers", "Pizza", "Juices", "Coffee", "Bakery", "Desserts", "Fasting", "Groceries", "Drinks"].map((name, index): CategoryRecord => ({
      id: `category-${name.toLowerCase()}`,
      name,
      icon: ["🍲", "🍔", "🍕", "🥭", "☕", "🥐", "🍰", "🥗", "🛒", "🥤"][index]!,
      productCount: products.filter((product) => product.category === name).length + index * 3,
      active: index !== 8,
      order: index,
      demo: true,
    })),
    riderApplications: Array.from({ length: 7 }, (_, index) => ({
      id: `rider-application-${index + 1}`,
      name: ["Yosef Alemu", "Beti Tadesse", "Abel Girma", "Miki Bekele", "Ruth Haile", "Samson Worku", "Dagi Getnet"][index]!,
      phone: `+2519330000${index + 10}`,
      zone: zones[index % zones.length]!,
      status: index % 4 === 0 ? "approved" : index % 4 === 1 ? "rejected" : "pending",
      date: iso(daysAgo(now, index + 1)),
      documents: ["ID verified", "Driver licence", "Phone confirmed"],
      demo: true,
    })),
    payoutRuns: Array.from({ length: 6 }, (_, index) => ({
      id: `payout-run-${index + 1}`,
      period: `${new Date(now.getTime() - (index + 1) * 7 * 86400000).toLocaleDateString("en", { month: "short", day: "numeric" })} – ${new Date(now.getTime() - index * 7 * 86400000).toLocaleDateString("en", { month: "short", day: "numeric" })}`,
      businessCount: 12 + index * 2,
      amount: 12800 + index * 4750,
      status: index === 0 ? "pending" : index === 1 ? "review" : "paid",
      createdAt: iso(daysAgo(now, index * 7 + 1)),
      demo: true,
    })),
    disputes: refunds.slice(0, 12).map((refund, index) => ({
      id: `dispute-${index + 1}`,
      orderId: refund.orderId,
      customerId: orders.find((order) => order.id === refund.orderId)?.customer_id ?? customers[0]!.id,
      amount: refund.amount,
      type: index % 2 ? "Refund request" : "Service dispute",
      status: index % 4 === 0 ? "open" : index % 4 === 1 ? "investigating" : "resolved",
      priority: index % 3 === 0 ? "high" : "normal",
      evidence: index % 2 ? "Customer photo attached · demo" : "Order timeline and support thread · demo",
      date: refund.date,
      demo: true,
    })),
    campaigns: [
      ["Weekend in Bole", "Push", "Bole customers", "Your weekend favourites are closer than you think."],
      ["Welcome back", "Email", "Inactive 30 days", "A little something to bring you back to the table."],
      ["Fasting menu guide", "Email", "Ethiopian & fasting fans", "Explore this week’s fasting menu from local kitchens."],
      ["New store openings", "Push", "All customers", "Meet the newest independent kitchens on Gebeta."],
    ].map(([name, channel, segment, body], index) => ({
      id: `campaign-${index + 1}`,
      name: name!,
      channel: channel!,
      segment: segment!,
      subject: name!,
      body: body!,
      status: index === 0 ? "draft" : index === 1 ? "scheduled" : "completed",
      audience: 240 + index * 180,
      ...(index > 1 ? { sentAt: iso(daysAgo(now, index * 4)) } : {}),
      demo: true,
    })),
    banners: [
      ["Good food. Closer to you.", "Marketplace hero", "/assets/hero-market.webp"],
      ["A fresh start, delivered.", "Featured collection", "/assets/hero-spris-banner.webp"],
      ["Meet your local kitchens.", "Business spotlight", "/assets/marketplace-discovery.webp"],
      ["Weekend offers are here.", "Promotional strip", "/assets/offer-juice-trio-banner.webp"],
    ].map(([title, slot, image], index) => ({
      id: `banner-${index + 1}`,
      title: title!,
      subtitle: "Demo home content · no live marketplace change",
      image: image!,
      slot: slot!,
      status: index === 3 ? "scheduled" : "published",
      startsAt: iso(daysAgo(now, 10)),
      endsAt: iso(new Date(now.getTime() + 30 * 86400000)),
      demo: true,
    })),
    integrations: [
      ["telebirr", "Telebirr", "Payments", "Demo configuration only · no live provider connection"],
      ["bank-transfer", "Bank transfer", "Payments", "Manual receipt review is available in the demo"],
      ["sms", "SMS notifications", "Messaging", "Demo templates · no SMS will be sent"],
      ["maps", "Maps & location", "Delivery", "Estimated map positions, not live GPS"],
      ["email", "Email notifications", "Messaging", "Demo templates · no email will be sent"],
    ].map(([id, name, category, description]) => ({ id: id!, name: name!, category: category!, status: "not_connected", description: description!, demo: true })),
    incidents: [
      ["incident-1", "Elevated delivery latency", "warning", "monitoring", "12 min"],
      ["incident-2", "Receipt review queue delayed", "info", "resolved", "28 min"],
      ["incident-3", "Demo queue backlog", "warning", "resolved", "8 min"],
    ].map(([id, title, severity, status, duration], index) => ({ id: id!, title: title!, severity: severity!, status: status!, duration: duration!, date: iso(daysAgo(now, index * 3 + 1)), demo: true })),
    customRoles: [
      { id: "role-support-lead", name: "Support lead", description: "Can manage support conversations and review customer issues.", permissions: "Support · Customers · Reviews", demo: true },
      { id: "role-finance-reviewer", name: "Finance reviewer", description: "Can review payments, refunds and payout runs.", permissions: "Finance · Payouts · Disputes", demo: true },
    ],
  };
}
