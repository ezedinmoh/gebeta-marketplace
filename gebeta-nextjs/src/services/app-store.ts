import { isCurrentData, migrateData, validStoredData } from "./dashboard/migration";
import { SEED_ACCOUNT_IDS, SEED_PASSWORD, STORAGE_KEYS } from "@/config";
import { products as seedProducts, vendors as seedVendors } from "@/lib/catalog";
import { readJson, removeStoredValue, writeJson } from "./storage";
import type { AppData, Order, ShoppingState } from "./types";

export const emptyShoppingState: ShoppingState = {
  cart: [],
  favorites: [],
  claimedCoupons: [],
  followedStores: [],
  orderedName: "your order",
  hasOrder: false,
};

function seedOrders(): Order[] {
  const cheeseburger = seedProducts.find((product) => product.id === "classic-cheeseburger")!;
  const avocado = seedProducts.find((product) => product.id === "avocado")!;
  const doro = seedProducts.find((product) => product.id === "doro-wat")!;
  return [
    {
      id: "order-cheeseburger",
      customer_id: SEED_ACCOUNT_IDS.customer,
      shop_id: "burger-house",
      items: [
        {
          productId: cheeseburger.id,
          name: cheeseburger.name,
          size: "M",
          quantity: 1,
          unitPrice: 390,
        },
      ],
      status: "placed",
      address: "Friendship Building, near Bole Medhanialem",
      zone: "Bole",
      payment_method: "Telebirr",
      subtotal: 390,
      delivery_fee: 40,
      delivery_minutes: 20,
      rider_id: null,
      created_at: "2026-12-19T08:30:00.000Z",
    },
    {
      id: "order-avocado",
      customer_id: SEED_ACCOUNT_IDS.customer,
      shop_id: "fresh-press",
      items: [
        { productId: avocado.id, name: avocado.name, size: "M", quantity: 2, unitPrice: 150 },
      ],
      status: "accepted",
      address: "Friendship Building, near Bole Medhanialem",
      zone: "Bole",
      payment_method: "Cash on delivery",
      subtotal: 300,
      delivery_fee: 40,
      delivery_minutes: 15,
      rider_id: null,
      created_at: "2026-12-18T15:20:00.000Z",
    },
    {
      id: "order-doro",
      customer_id: SEED_ACCOUNT_IDS.customer,
      shop_id: "habesha-kitchen",
      items: [{ productId: doro.id, name: doro.name, size: "M", quantity: 1, unitPrice: 420 }],
      status: "picked_up",
      address: "Friendship Building, near Bole Medhanialem",
      zone: "Bole",
      payment_method: "CBE Birr",
      subtotal: 420,
      delivery_fee: 40,
      delivery_minutes: 25,
      rider_id: "rider-abel",
      created_at: "2026-12-18T12:10:00.000Z",
    },
  ];
}

export function createSeedData(): AppData {
  return migrateData(
    {
      version: 2,
      accounts: [
        {
          id: SEED_ACCOUNT_IDS.customer,
          email: "customer@gebeta.com",
          password: SEED_PASSWORD,
          name: "Ezedin Mohammed",
          phone: "+251 911 234 567",
          roles: ["customer"],
          verified: true,
          createdAt: "2026-12-01T09:00:00.000Z",
        },
        {
          id: SEED_ACCOUNT_IDS.seller,
          email: "seller@gebeta.com",
          password: SEED_PASSWORD,
          name: "Marta Tesfaye",
          phone: "+251 922 345 678",
          roles: ["customer", "seller"],
          verified: true,
          createdAt: "2026-12-01T09:00:00.000Z",
        },
        {
          id: SEED_ACCOUNT_IDS.delivery,
          email: "rider@gebeta.com",
          password: SEED_PASSWORD,
          name: "Abel Bekele",
          phone: "+251 933 456 789",
          roles: ["customer", "delivery"],
          verified: true,
          createdAt: "2026-12-01T09:00:00.000Z",
        },
      ],
      vendors: seedVendors.map((vendor) => ({
        ...vendor,
        deliveryFee: vendor.deliveryFee ?? 40,
        ...(vendor.id === "burger-house" ? { ownerId: SEED_ACCOUNT_IDS.seller } : {}),
      })),
      products: seedProducts.map((product) => ({ ...product, available: true })),
      orders: seedOrders(),
      riders: [
        { id: "rider-abel", name: "Abel Bekele", email: "rider@gebeta.com", active: true },
        { id: "rider-mimi", name: "Mimi Alemu", email: "mimi@gebeta.com", active: true },
      ],
      shoppingByUser: {},
      sellerApplications: [],
    },
    new Date(),
  );
}

export function getAppData(): AppData {
  const stored = readJson<unknown>(STORAGE_KEYS.data, null);
  if (validStoredData(stored)) {
    if (stored.version === 2 || (stored.version === 3 && !isCurrentData(stored))) {
      const migrated = migrateData(stored, new Date());
      saveAppData(migrated);
      return migrated;
    }
    if (isCurrentData(stored)) return stored;
  }
  const seed = createSeedData();
  writeJson(STORAGE_KEYS.data, seed);
  return seed;
}

export function saveAppData(data: AppData): void {
  if (!writeJson(STORAGE_KEYS.data, data))
    throw new Error(
      "Browser storage is full or disabled. Free space or enable storage, then retry.",
    );
}

export function updateAppData(mutator: (data: AppData) => void): AppData {
  const data = getAppData();
  mutator(data);
  saveAppData(data);
  return data;
}

export function resetAppData(): AppData {
  removeStoredValue(STORAGE_KEYS.session, "local");
  removeStoredValue(STORAGE_KEYS.session, "session");
  removeStoredValue(STORAGE_KEYS.recovery, "session");
  const seed = createSeedData();
  saveAppData(seed);
  return seed;
}
