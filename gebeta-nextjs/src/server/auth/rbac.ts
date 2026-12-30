import type { Role } from "../../services/types";
import type { Action, Resource } from "../../services/dashboard/types";
import { can as policyCan } from "../../services/dashboard/policy";

/**
 * Server-side permission check delegating to the canonical policy matrix.
 * Evaluates all roles assigned to the user; grants if any role permits.
 */
export function hasPermission(roles: readonly string[], action: Action, resource: Resource): boolean {
  return roles.some((role) => policyCan(role as Role, action, resource));
}

export function isStaff(roles: readonly string[]): boolean {
  return roles.some((r) => ["super_admin", "manager", "seller", "delivery"].includes(r));
}
