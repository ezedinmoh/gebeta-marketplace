import type { Role } from "../types";
import type { Action, Resource, StaffRole } from "./types";
export const roleLabels: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  manager: "Team Manager",
  seller: "Business Owner",
  delivery: "Delivery Partner",
};
export function staffRole(roles: Role[]): StaffRole | null {
  if (roles.includes("super_admin")) return "super_admin";
  if (roles.includes("manager")) return "manager";
  if (roles.includes("seller")) return "seller";
  if (roles.includes("delivery")) return "delivery";
  return null;
}
const sellerResources: Resource[] = [
  "dashboard",
  "products",
  "orders",
  "customers",
  "finance",
  "promotions",
  "support",
  "reports",
  "notifications",
  "settings",
  "profile",
  "businesses",
];
export const superAdminOnlyResources: Resource[] = [
  "roles",
  "categories",
  "reviews",
  "riders",
  "payouts",
  "disputes",
  "campaigns",
  "banners",
  "integrations",
  "health",
];

const deliveryResources: Resource[] = [
  "dashboard",
  "deliveries",
  "history",
  "earnings",
  "performance",
  "profile",
  "settings",
  "support",
  "notifications",
];
export function can(role: Role, action: Action, resource: Resource): boolean {
  if (role === "super_admin") return true;
  if (role === "customer") return false;
  if (role === "manager") {
    if (action === "view")
      return ![
        "earnings",
        "performance",
        "history",
        "deliveries",
        ...superAdminOnlyResources,
      ].includes(resource);
    return (
      (resource === "orders" && action === "update") ||
      (resource === "delivery" && ["assign", "update"].includes(action)) ||
      (resource === "products" && action === "update") ||
      (resource === "finance" && action === "refund") ||
      (resource === "support" && ["create", "update"].includes(action)) ||
      (["profile", "settings", "notifications"].includes(resource) && action === "update")
    );
  }
  if (role === "seller") {
    if (!sellerResources.includes(resource)) return false;
    if (action === "view") return true;
    if (["products", "promotions"].includes(resource))
      return ["create", "update", "delete"].includes(action);
    if (resource === "finance") return action === "review";
    if (resource === "support") return action === "create" || action === "update";
    return (
      ["orders", "businesses", "settings", "profile", "notifications"].includes(resource) &&
      action === "update"
    );
  }
  if (!deliveryResources.includes(resource)) return false;
  if (action === "view") return true;
  return (
    (resource === "support" && ["create", "update"].includes(action)) ||
    (["deliveries", "profile", "settings", "notifications"].includes(resource) &&
      action === "update")
  );
}
