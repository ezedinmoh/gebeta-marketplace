export type SettingsCategoryId =
  | "general"
  | "marketplace"
  | "delivery"
  | "finance"
  | "orders"
  | "customers"
  | "notifications"
  | "security"
  | "app"
  | "integrations"
  | "system"
  | "history";

export type SettingValue = string | number | boolean;

export type SettingDefinition = {
  key: string;
  category: SettingsCategoryId;
  label: string;
  description: string;
  dataType: "string" | "number" | "boolean" | "select";
  defaultValue: SettingValue;
  options?: string[];
  min?: number;
  max?: number;
  unit?: string;
  overridable: boolean;
  critical?: boolean;
};

export type ConfigOverrideRecord = {
  id: string;
  key: string;
  scope: "business" | "branch";
  targetId: string;
  targetLabel: string;
  value: SettingValue;
  updatedBy: string;
  updatedAt: string;
};

export type ConfigHistoryRecord = {
  id: string;
  version: number;
  key: string;
  label: string;
  category: string;
  previousValue: SettingValue;
  newValue: SettingValue;
  reason: string;
  actor: string;
  timestamp: string;
  rollbackOfVersion?: number;
};

export const SETTINGS_CATEGORIES: Array<{ id: SettingsCategoryId; label: string; description: string }> = [
  { id: "general", label: "General", description: "Platform identity, branding, language & timezone" },
  { id: "marketplace", label: "Marketplace", description: "Business registration, verification & catalog policies" },
  { id: "delivery", label: "Location & Delivery", description: "Service zones, fees & delivery coverage rules" },
  { id: "finance", label: "Payment & Financial", description: "Providers, currency, tax & payout defaults" },
  { id: "orders", label: "Order Settings", description: "Lifecycle timeouts, limits & cancellation rules" },
  { id: "customers", label: "Customer & Accounts", description: "Registration, verification & session limits" },
  { id: "notifications", label: "Notifications", description: "Push & email defaults and templates" },
  { id: "security", label: "Security", description: "Password policy, MFA & admin protection" },
  { id: "app", label: "Application", description: "Flutter app versions, force update & feature flags" },
  { id: "integrations", label: "Integrations", description: "Centralized external provider registry (no secrets)" },
  { id: "system", label: "System & Maintenance", description: "Maintenance controls, health & backup status" },
  { id: "history", label: "Configuration History", description: "Versioned changes & safe rollback" },
];

export const SETTINGS_REGISTRY: SettingDefinition[] = [
  // General
  { key: "general.platformName", category: "general", label: "Platform name", description: "Official marketplace display name.", dataType: "string", defaultValue: "Gebeta", overridable: false },
  { key: "general.supportEmail", category: "general", label: "Support email", description: "Public contact email shown to users.", dataType: "string", defaultValue: "help@gebeta.com", overridable: false },
  { key: "general.supportPhone", category: "general", label: "Support phone", description: "Customer care hotline.", dataType: "string", defaultValue: "+251 11 000 0000", overridable: false },
  { key: "general.country", category: "general", label: "Default country", description: "Primary operating country.", dataType: "string", defaultValue: "Ethiopia", overridable: false },
  { key: "general.timezone", category: "general", label: "Default timezone", description: "Used for schedules and reports.", dataType: "select", defaultValue: "Africa/Addis_Ababa", options: ["Africa/Addis_Ababa", "UTC"], overridable: false },
  { key: "general.language", category: "general", label: "Default language", description: "Supported official languages: English & Amharic.", dataType: "select", defaultValue: "English", options: ["English", "Amharic"], overridable: false },
  { key: "general.paginationSize", category: "general", label: "Default table page size", description: "Rows per page in Super Admin tables.", dataType: "number", defaultValue: 20, min: 5, max: 100, overridable: false },

  // Marketplace
  { key: "marketplace.orderingEnabled", category: "marketplace", label: "Marketplace ordering enabled", description: "Global switch for accepting new orders.", dataType: "boolean", defaultValue: true, overridable: false, critical: true },
  { key: "marketplace.requireBusinessVerification", category: "marketplace", label: "Require legal verification", description: "Businesses must verify trade license & ID before going live.", dataType: "boolean", defaultValue: true, overridable: false, critical: true },
  { key: "marketplace.requireBranchSetup", category: "marketplace", label: "Require initial branch", description: "Every business must have at least one active branch.", dataType: "boolean", defaultValue: true, overridable: false },
  { key: "marketplace.allowTempClosure", category: "marketplace", label: "Allow temporary closures", description: "Businesses may pause storefronts temporarily.", dataType: "boolean", defaultValue: true, overridable: true },

  // Delivery (rules alongside real zone manager)
  { key: "delivery.defaultFee", category: "delivery", label: "Default delivery fee", description: "Fallback fee when a zone has no override.", dataType: "number", defaultValue: 40, min: 0, max: 500, unit: "ETB", overridable: true },
  { key: "delivery.maxRadiusKm", category: "delivery", label: "Maximum delivery radius", description: "Max dispatch distance from pickup branch.", dataType: "number", defaultValue: 12, min: 1, max: 50, unit: "km", overridable: true },
  { key: "delivery.estimatedBaseMinutes", category: "delivery", label: "Base delivery ETA", description: "Baseline estimated delivery time.", dataType: "number", defaultValue: 25, min: 10, max: 120, unit: "min", overridable: true },
  { key: "delivery.failedRetryLimit", category: "delivery", label: "Max failed delivery retries", description: "Attempts allowed before manual escalation.", dataType: "number", defaultValue: 2, min: 0, max: 5, overridable: false },

  // Payment & Financial defaults
  { key: "finance.currency", category: "finance", label: "Default currency", description: "Primary marketplace settlement currency.", dataType: "select", defaultValue: "ETB", options: ["ETB"], overridable: false, critical: true },
  { key: "finance.enableChapa", category: "finance", label: "Enable Chapa payments", description: "Allow online Chapa checkout (demo toggle).", dataType: "boolean", defaultValue: true, overridable: false, critical: true },
  { key: "finance.enableDirectTransfer", category: "finance", label: "Enable Direct Money Transfer", description: "Allow manual bank/transfer receipt verification.", dataType: "boolean", defaultValue: true, overridable: false, critical: true },
  { key: "finance.paymentExpiryMinutes", category: "finance", label: "Payment expiration", description: "Unpaid payment session timeout.", dataType: "number", defaultValue: 30, min: 5, max: 240, unit: "min", overridable: false },
  { key: "finance.refundWindowDays", category: "finance", label: "Refund eligibility window", description: "Days after delivery a refund may be requested.", dataType: "number", defaultValue: 7, min: 1, max: 90, unit: "days", overridable: false },
  { key: "finance.taxSourceMode", category: "finance", label: "Tax calculation mode", description: "Gebeta records externally supplied tax amounts; it does not calculate tax rates internally.", dataType: "select", defaultValue: "external_supplied", options: ["external_supplied"], overridable: false, critical: true },

  // Order Settings (supports business & branch overrides!)
  { key: "orders.prefix", category: "orders", label: "Order number prefix", description: "Prefix for newly generated order references.", dataType: "string", defaultValue: "GB-", overridable: false },
  { key: "orders.minOrderValue", category: "orders", label: "Minimum order value", description: "Minimum subtotal required to place an order.", dataType: "number", defaultValue: 200, min: 0, max: 10000, unit: "ETB", overridable: true },
  { key: "orders.maxOrderValue", category: "orders", label: "Maximum order value", description: "Upper safety limit per order.", dataType: "number", defaultValue: 25000, min: 500, max: 500000, unit: "ETB", overridable: true },
  { key: "orders.acceptTimeoutMin", category: "orders", label: "Order acceptance timeout", description: "Alert operations when unaccepted past this limit.", dataType: "number", defaultValue: 10, min: 2, max: 60, unit: "min", overridable: true },
  { key: "orders.defaultPrepMin", category: "orders", label: "Default preparation time", description: "Baseline kitchen prep time estimate.", dataType: "number", defaultValue: 20, min: 5, max: 120, unit: "min", overridable: true },
  { key: "orders.allowCustomerCancelBeforeAccept", category: "orders", label: "Customer cancel before acceptance", description: "Allow customers to cancel while status is Placed.", dataType: "boolean", defaultValue: true, overridable: false },

  // Customer & Accounts
  { key: "customers.selfRegistration", category: "customers", label: "Allow self-registration", description: "Customers can create accounts in the app.", dataType: "boolean", defaultValue: true, overridable: false },
  { key: "customers.requirePhoneVerification", category: "customers", label: "Require phone verification", description: "Verify phone number before first checkout.", dataType: "boolean", defaultValue: true, overridable: false },
  { key: "customers.maxSessions", category: "customers", label: "Max active sessions", description: "Concurrent logged-in devices per customer.", dataType: "number", defaultValue: 5, min: 1, max: 20, overridable: false },

  // Notifications
  { key: "notifications.senderName", category: "notifications", label: "Sender display name", description: "Shown on outbound push & email templates.", dataType: "string", defaultValue: "Gebeta Market", overridable: false },
  { key: "notifications.senderEmail", category: "notifications", label: "Sender email address", description: "From-address for transactional emails.", dataType: "string", defaultValue: "noreply@gebeta.com", overridable: false },
  { key: "notifications.pushEnabled", category: "notifications", label: "Enable Push notifications", description: "Global toggle for mobile push dispatch.", dataType: "boolean", defaultValue: true, overridable: false },
  { key: "notifications.emailEnabled", category: "notifications", label: "Enable Email notifications", description: "Global toggle for transactional email.", dataType: "boolean", defaultValue: true, overridable: false },

  // Security
  { key: "security.passwordPolicy", category: "security", label: "Admin password policy", description: "Minimum strength required for internal accounts.", dataType: "select", defaultValue: "10+ characters", options: ["8+ characters", "10+ characters", "12+ characters with number"], overridable: false, critical: true },
  { key: "security.requireMfa", category: "security", label: "Mandatory MFA for staff", description: "All internal staff must enroll MFA.", dataType: "boolean", defaultValue: true, overridable: false, critical: true },
  { key: "security.sessionHours", category: "security", label: "Admin session duration", description: "Auto-expire inactive admin sessions.", dataType: "number", defaultValue: 12, min: 1, max: 72, unit: "hrs", overridable: false, critical: true },
  { key: "security.lockoutThreshold", category: "security", label: "Failed login lockout threshold", description: "Lock account after consecutive failed attempts.", dataType: "number", defaultValue: 5, min: 3, max: 15, overridable: false, critical: true },

  // Application (Flutter remote config & feature flags)
  { key: "app.minVersion", category: "app", label: "Minimum supported app version", description: "Older versions see an update prompt.", dataType: "string", defaultValue: "1.0.0", overridable: false, critical: true },
  { key: "app.latestVersion", category: "app", label: "Latest app version", description: "Current store release version.", dataType: "string", defaultValue: "1.4.0", overridable: false },
  { key: "app.forceUpdate", category: "app", label: "Force update below minimum", description: "Block outdated builds when enabled.", dataType: "boolean", defaultValue: false, overridable: false, critical: true },
  { key: "app.featureReviews", category: "app", label: "Feature: Customer reviews", description: "Show ratings & review forms in app.", dataType: "boolean", defaultValue: true, overridable: false },
  { key: "app.featureCoupons", category: "app", label: "Feature: Promo coupons", description: "Show coupon redemption field at checkout.", dataType: "boolean", defaultValue: true, overridable: false },
];

export const MAINTAINABLE_SERVICES = [
  { id: "ordering", label: "Customer ordering" },
  { id: "checkout", label: "Checkout & payments" },
  { id: "delivery", label: "Delivery services" },
  { id: "registration", label: "Customer registration" },
] as const;

export function getSettingDef(key: string): SettingDefinition | undefined {
  return SETTINGS_REGISTRY.find((item) => item.key === key);
}

export function getGlobalSettingValue(
  key: string,
  saved?: Record<string, SettingValue>,
): SettingValue {
  const def = getSettingDef(key);
  if (saved && Object.prototype.hasOwnProperty.call(saved, key)) {
    return saved[key]!;
  }
  return def ? def.defaultValue : "";
}

/**
 * Resolves effective setting value with strict priority:
 * branch override > business override > global configured value > default.
 */
export function resolveEffectiveSetting(
  key: string,
  savedValues: Record<string, SettingValue> | undefined,
  overrides: ConfigOverrideRecord[] | undefined,
  context?: { businessId?: string; branchId?: string },
): { value: SettingValue; source: "branch" | "business" | "global" } {
  const def = getSettingDef(key);
  if (def?.overridable && overrides?.length) {
    if (context?.branchId) {
      const branchHit = overrides.find((o) => o.key === key && o.scope === "branch" && o.targetId === context.branchId);
      if (branchHit) return { value: branchHit.value, source: "branch" };
    }
    if (context?.businessId) {
      const bizHit = overrides.find((o) => o.key === key && o.scope === "business" && o.targetId === context.businessId);
      if (bizHit) return { value: bizHit.value, source: "business" };
    }
  }
  return { value: getGlobalSettingValue(key, savedValues), source: "global" };
}

export function validateSettingValue(def: SettingDefinition, raw: SettingValue): string | null {
  if (def.dataType === "boolean") {
    return typeof raw === "boolean" ? null : "Expected a boolean value.";
  }
  if (def.dataType === "number") {
    const n = Number(raw);
    if (!Number.isFinite(n)) return `${def.label} must be a valid number.`;
    if (def.min !== undefined && n < def.min) return `${def.label} must be at least ${def.min}.`;
    if (def.max !== undefined && n > def.max) return `${def.label} must be at most ${def.max}.`;
    return null;
  }
  if (def.dataType === "select" && def.options?.length) {
    return def.options.includes(String(raw)) ? null : `Select a valid option for ${def.label}.`;
  }
  if (String(raw).trim().length === 0) return `${def.label} cannot be empty.`;
  return null;
}

export function searchSettingsRegistry(query: string, category?: SettingsCategoryId): SettingDefinition[] {
  const q = query.trim().toLowerCase();
  return SETTINGS_REGISTRY.filter((def) => {
    if (category && def.category !== category) return false;
    if (!q) return true;
    return (
      def.label.toLowerCase().includes(q) ||
      def.key.toLowerCase().includes(q) ||
      def.description.toLowerCase().includes(q) ||
      def.category.toLowerCase().includes(q)
    );
  });
}
