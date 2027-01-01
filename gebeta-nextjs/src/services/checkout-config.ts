import { createId, readJson, writeJson } from "./storage";

// Active receiving payment accounts (mirrored in Neon PostgreSQL `PaymentAccount` table).
export const transferDetailsConfigured = true;
export const transferProviders = [
  { id: "cbe-birr", name: "CBE Birr", bank: "Commercial Bank of Ethiopia", number: "0983029638", holder: "Gebeta Marketplace" },
  { id: "telebirr", name: "Telebirr", bank: "Telebirr wallet", number: "0983029638", holder: "Gebeta Marketplace" },
  { id: "cbe-mobile", name: "CBE Mobile Banking", bank: "Commercial Bank of Ethiopia", number: "1000431481859", holder: "Gebeta Marketplace" },
  { id: "boa", name: "Bank of Abyssinia (BOA)", bank: "Bank of Abyssinia", number: "305689752", holder: "Gebeta Marketplace" },
] as const;
export const storePickup = { lat: 8.9971, lng: 38.7867, address: "Store pickup · Bole, Addis Ababa" };
export function guestCustomerId(): string {
  const existing = readJson<string>("gebeta.guest.id", "");
  if (existing) return existing;
  const id = createId("guest");
  writeJson("gebeta.guest.id", id);
  return id;
}