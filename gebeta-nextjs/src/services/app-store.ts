import { isCurrentData, migrateData, validStoredData } from "./dashboard/migration";
import { SEED_ACCOUNT_IDS, SEED_PASSWORD, STORAGE_KEYS } from "@/config";
import { vendors as seedVendors } from "@/lib/catalog";
import { readJson, removeStoredValue, writeJson } from "./storage";
import type { AppData, ShoppingState } from "./types";

export const emptyShoppingState: ShoppingState = {
  cart: [],
  favorites: [],
  claimedCoupons: [],
  followedStores: [],
  orderedName: "your order",
  hasOrder: false,
};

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
      products: [],
      orders: [],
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
