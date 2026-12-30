export const APP_NAME = "Gebeta";
export const VERIFICATION_CODE = "123456";
export const SEED_PASSWORD = "Gebeta2026!";

export const STORAGE_KEYS = {
  data: "gebeta.data.v2",
  session: "gebeta.session.v1",
  recovery: "gebeta.recovery.v1",
  preferences: "gebeta.preferences.v1",
} as const;

export const SEED_ACCOUNT_IDS = {
  customer: "user-customer",
  seller: "user-seller",
  delivery: "user-delivery",
} as const;
