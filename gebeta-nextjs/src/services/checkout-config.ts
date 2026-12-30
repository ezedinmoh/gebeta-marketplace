import { createId, readJson, writeJson } from "./storage";

// Display-only transfer placeholders. Replace numbers and holders before enabling live transfers.
export const transferDetailsConfigured = false;
export const transferProviders = [
  { id: "cbe-birr", name: "CBE Birr", bank: "Commercial Bank of Ethiopia", number: "CBE-0001", holder: "Gebeta Marketplace" },
  { id: "telebirr", name: "Telebirr", bank: "Telebirr wallet", number: "TELE-0002", holder: "Gebeta Marketplace" },
  { id: "cbe-mobile", name: "CBE Mobile Banking", bank: "Commercial Bank of Ethiopia", number: "CBE-0003", holder: "Gebeta Marketplace" },
  { id: "boa", name: "Bank of Abyssinia (BOA)", bank: "Bank of Abyssinia", number: "BOA-0004", holder: "Gebeta Marketplace" },
] as const;
export const storePickup = { lat: 8.9971, lng: 38.7867, address: "Store pickup · Bole, Addis Ababa" };
export function guestCustomerId(): string {
  const existing = readJson<string>("gebeta.guest.id", "");
  if (existing) return existing;
  const id = createId("guest");
  writeJson("gebeta.guest.id", id);
  return id;
}