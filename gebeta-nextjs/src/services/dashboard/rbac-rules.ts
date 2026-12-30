import type { TeamMemberRef } from "./team-rules";
import type {
  AccessAuditRecord,
  AccessScopeType,
  CustomRole,
  RoleAssignmentRecord,
} from "./types";

export type PermissionDef = {
  key: string;
  module: string;
  moduleLabel: string;
  action: string;
  label: string;
  sensitive?: boolean;
};

export const PERMISSION_MODULES: Array<{ id: string; label: string; actions: Array<{ action: string; label: string; sensitive?: boolean }> }> = [
  { id: "overview", label: "Overview", actions: [{ action: "view", label: "View dashboard" }, { action: "export", label: "Export overview" }] },
  { id: "orders", label: "Orders", actions: [{ action: "view", label: "View orders" }, { action: "create", label: "Create order" }, { action: "edit", label: "Edit order" }, { action: "accept", label: "Accept / progress" }, { action: "cancel", label: "Cancel order", sensitive: true }, { action: "export", label: "Export orders" }] },
  { id: "delivery", label: "Delivery", actions: [{ action: "view", label: "View deliveries" }, { action: "assign", label: "Assign / reassign rider" }, { action: "manage", label: "Manage dispatch" }] },
  { id: "businesses", label: "Businesses", actions: [{ action: "view", label: "View businesses" }, { action: "create", label: "Register business" }, { action: "edit", label: "Edit profile" }, { action: "verify", label: "Verify legal docs", sensitive: true }, { action: "suspend", label: "Suspend business", sensitive: true }] },
  { id: "products", label: "Products & Menus", actions: [{ action: "view", label: "View catalog" }, { action: "create", label: "Create product" }, { action: "edit", label: "Edit product" }, { action: "publish", label: "Publish product" }, { action: "archive", label: "Archive product" }, { action: "delete", label: "Delete product", sensitive: true }] },
  { id: "reviews", label: "Reviews", actions: [{ action: "view", label: "View reviews" }, { action: "moderate", label: "Moderate review" }, { action: "respond", label: "Respond officially" }] },
  { id: "customers", label: "Customers", actions: [{ action: "view", label: "View customers" }, { action: "edit", label: "Edit customer" }, { action: "verify", label: "Verify account" }, { action: "suspend", label: "Suspend / block", sensitive: true }] },
  { id: "riders", label: "Riders", actions: [{ action: "view", label: "View riders" }, { action: "create", label: "Register rider" }, { action: "edit", label: "Edit rider" }, { action: "verify", label: "Verify docs" }, { action: "suspend", label: "Restrict rider", sensitive: true }] },
  { id: "team", label: "Team & Users", actions: [{ action: "view", label: "View team" }, { action: "create", label: "Invite member", sensitive: true }, { action: "edit", label: "Edit member" }, { action: "suspend", label: "Deactivate account", sensitive: true }] },
  { id: "finance", label: "Finance", actions: [{ action: "view", label: "View finance" }, { action: "verify_payments", label: "Verify payments", sensitive: true }, { action: "approve_refunds", label: "Approve refunds", sensitive: true }, { action: "manage_payouts", label: "Manage payouts", sensitive: true }, { action: "manage_commission", label: "Manage commission", sensitive: true }] },
  { id: "growth", label: "Growth", actions: [{ action: "view", label: "View growth" }, { action: "promotions", label: "Manage promotions" }, { action: "campaigns", label: "Manage campaigns" }, { action: "broadcasts", label: "Send broadcasts", sensitive: true }, { action: "banners", label: "Manage banners & home" }] },
  { id: "settings", label: "Settings", actions: [{ action: "view", label: "View settings" }, { action: "manage", label: "Manage configuration", sensitive: true }, { action: "rollback", label: "Rollback config", sensitive: true }] },
  { id: "roles", label: "Roles & Permissions", actions: [{ action: "view", label: "View roles" }, { action: "manage_permissions", label: "Manage permissions", sensitive: true }, { action: "assign", label: "Assign roles", sensitive: true }] },
  { id: "activity", label: "Activity Log", actions: [{ action: "view", label: "View audit log" }, { action: "export", label: "Export audit log" }] },
];

export const ALL_PERMISSIONS: PermissionDef[] = PERMISSION_MODULES.flatMap((mod) =>
  mod.actions.map((a) => ({
    key: `${mod.id}.${a.action}`,
    module: mod.id,
    moduleLabel: mod.label,
    action: a.action,
    label: a.label,
    ...(a.sensitive ? { sensitive: true } : {}),
  })),
);

const ALL_KEYS = ALL_PERMISSIONS.map((p) => p.key);
const keysMatching = (prefixes: string[]) =>
  ALL_KEYS.filter((k) => prefixes.some((p) => k.startsWith(`${p}.`)));

export const SYSTEM_ROLES: CustomRole[] = [
  { id: "sys-super-admin", name: "Super Admin", description: "Complete platform administration (protected role).", permissions: "All permissions", demo: true, roleType: "system", permissionKeys: ALL_KEYS, accessScope: "global", active: true, protected: true },
  { id: "sys-admin", name: "Admin", description: "Authorized platform operations administration.", permissions: "Operations, Marketplace, People, Growth", demo: true, roleType: "system", permissionKeys: ALL_KEYS.filter((k) => !k.startsWith("roles.manage") && k !== "settings.rollback"), accessScope: "global", active: true, protected: true },
  { id: "sys-ops-mgr", name: "Operations Manager", description: "Orders and delivery operations oversight.", permissions: "Overview, Orders, Delivery", demo: true, roleType: "system", permissionKeys: ["overview.view", ...keysMatching(["orders", "delivery"])], accessScope: "department", active: true },
  { id: "sys-biz-mgr", name: "Business Manager", description: "Business onboarding, branches, and verification.", permissions: "Overview, Businesses", demo: true, roleType: "system", permissionKeys: ["overview.view", ...keysMatching(["businesses"])], accessScope: "department", active: true },
  { id: "sys-cat-mgr", name: "Catalog Manager", description: "Products, menus, categories, and catalog health.", permissions: "Overview, Products & Menus", demo: true, roleType: "system", permissionKeys: ["overview.view", ...keysMatching(["products"])], accessScope: "department", active: true },
  { id: "sys-fin-mgr", name: "Finance Manager", description: "Payments, payouts, refunds, disputes, and commission.", permissions: "Overview, Finance, Orders (view)", demo: true, roleType: "system", permissionKeys: ["overview.view", "orders.view", ...keysMatching(["finance"])], accessScope: "global", active: true },
  { id: "sys-support", name: "Customer Support", description: "Support tickets, reviews, and customer assistance.", permissions: "Overview, Orders (view), Customers (view), Reviews", demo: true, roleType: "system", permissionKeys: ["overview.view", "orders.view", "customers.view", ...keysMatching(["reviews"])], accessScope: "assigned", active: true },
  { id: "sys-rider-mgr", name: "Rider Manager", description: "Rider profiles, verification, vehicles, and zones.", permissions: "Overview, Riders, Delivery (view)", demo: true, roleType: "system", permissionKeys: ["overview.view", "delivery.view", ...keysMatching(["riders"])], accessScope: "zone", active: true },
  { id: "sys-mkt-mgr", name: "Marketing Manager", description: "Promotions, campaigns, banners, and home sections.", permissions: "Overview, Growth", demo: true, roleType: "system", permissionKeys: ["overview.view", "growth.view", "growth.promotions", "growth.campaigns", "growth.banners"], accessScope: "department", active: true },
  { id: "sys-analyst", name: "Analyst", description: "Read-only reporting and platform analytics.", permissions: "View & export across core modules", demo: true, roleType: "system", permissionKeys: ALL_KEYS.filter((k) => k.endsWith(".view") || k.endsWith(".export")), accessScope: "global", active: true },
];

export function getEffectiveRoles(savedCustomRoles: CustomRole[] = []): CustomRole[] {
  const savedById = new Map(savedCustomRoles.map((r) => [r.id, r]));
  const mergedSystem = SYSTEM_ROLES.map((sys) => {
    const saved = savedById.get(sys.id);
    return saved
      ? {
          ...sys,
          ...saved,
          roleType: "system" as const,
          protected: sys.protected === true,
          permissionKeys: sys.protected ? ALL_KEYS : (saved.permissionKeys ?? sys.permissionKeys ?? []),
          active: sys.protected ? true : (saved.active ?? true),
        }
      : sys;
  });
  const sysIds = new Set(SYSTEM_ROLES.map((r) => r.id));
  const customOnly = savedCustomRoles
    .filter((r) => !sysIds.has(r.id))
    .map((r) => ({
      ...r,
      roleType: r.roleType ?? ("custom" as const),
      permissionKeys: r.permissionKeys ?? [],
      accessScope: r.accessScope ?? ("department" as const),
      active: r.active ?? true,
    }));
  return [...mergedSystem, ...customOnly];
}

export function getEffectiveAssignments(
  members: TeamMemberRef[],
  saved?: RoleAssignmentRecord[],
): RoleAssignmentRecord[] {
  if (saved && saved.length > 0) return saved;
  return members.map((m) => ({
    id: `asgn-${m.id}`,
    memberId: m.id,
    roleId: m.roles.includes("super_admin") ? "sys-super-admin" : "sys-ops-mgr",
    assignedBy: "System seed",
    assignedAt: m.createdAt,
  }));
}

/**
 * Union combination policy across ALL active assigned roles.
 * Deactivated roles grant zero permissions.
 */
export function computeEffectivePermissions(
  memberId: string,
  roles: CustomRole[],
  assignments: RoleAssignmentRecord[],
): { roleIds: string[]; roleNames: string[]; permissions: string[]; sensitiveCount: number; scopes: AccessScopeType[] } {
  const assignedIds = assignments.filter((a) => a.memberId === memberId).map((a) => a.roleId);
  const activeRoles = roles.filter((r) => assignedIds.includes(r.id) && r.active !== false);
  const permSet = new Set<string>();
  const scopeSet = new Set<AccessScopeType>();
  for (const r of activeRoles) {
    for (const key of r.permissionKeys ?? []) permSet.add(key);
    scopeSet.add(r.accessScope ?? "global");
  }
  const permissions = [...permSet].toSorted();
  const sensitiveKeys = new Set(ALL_PERMISSIONS.filter((p) => p.sensitive).map((p) => p.key));
  const sensitiveCount = permissions.filter((k) => sensitiveKeys.has(k)).length;
  return {
    roleIds: activeRoles.map((r) => r.id),
    roleNames: activeRoles.map((r) => r.name),
    permissions,
    sensitiveCount,
    scopes: [...scopeSet],
  };
}

export function compareRoles(roleA: CustomRole, roleB: CustomRole): { onlyA: string[]; onlyB: string[]; shared: string[] } {
  const a = new Set(roleA.permissionKeys ?? []);
  const b = new Set(roleB.permissionKeys ?? []);
  return {
    onlyA: [...a].filter((k) => !b.has(k)).toSorted(),
    onlyB: [...b].filter((k) => !a.has(k)).toSorted(),
    shared: [...a].filter((k) => b.has(k)).toSorted(),
  };
}

export function canDeleteCustomRole(role: CustomRole, assignments: RoleAssignmentRecord[]): { allowed: boolean; reason?: string } {
  if (role.roleType === "system" || role.protected) {
    return { allowed: false, reason: "System and protected roles cannot be deleted." };
  }
  if (role.active !== false) {
    return { allowed: false, reason: "Deactivate this custom role first before permanent deletion." };
  }
  const count = assignments.filter((a) => a.roleId === role.id).length;
  if (count > 0) {
    return { allowed: false, reason: `${count} team member(s) still hold this role. Reassign or remove them first.` };
  }
  return { allowed: true };
}

/**
 * Per-role authorization evaluation (never merges role scopes into unrestricted global access).
 * A permission only applies within the access scope of the role granting it.
 */
export function evaluateMemberAccess(input: {
  member: TeamMemberRef;
  permKey: string;
  roles: CustomRole[];
  assignments: RoleAssignmentRecord[];
  context?: { departmentId?: string; zone?: string; isAssigned?: boolean };
}): { allowed: boolean; matchedRole?: string; reason: string } {
  const { member, permKey, roles, assignments, context } = input;
  if (member.status === "suspended" || member.status === "deactivated" || member.status === "blocked") {
    return { allowed: false, reason: `Account is ${member.status}.` };
  }
  const assignedIds = new Set(assignments.filter((a) => a.memberId === member.id).map((a) => a.roleId));
  const grantingRoles = roles.filter(
    (r) => assignedIds.has(r.id) && r.active !== false && (r.permissionKeys ?? []).includes(permKey),
  );
  if (grantingRoles.length === 0) {
    return { allowed: false, reason: `No active role grants "${permKey}".` };
  }
  for (const r of grantingRoles) {
    const scope = r.accessScope ?? "global";
    if (scope === "global") {
      return { allowed: true, matchedRole: r.name, reason: `Granted by "${r.name}" (global scope).` };
    }
    if (scope === "department" && context?.departmentId && (!r.departmentId || r.departmentId === context.departmentId)) {
      return { allowed: true, matchedRole: r.name, reason: `Granted by "${r.name}" (department scope).` };
    }
    if (scope === "zone" && context?.zone) {
      return { allowed: true, matchedRole: r.name, reason: `Granted by "${r.name}" (zone scope).` };
    }
    if (scope === "assigned" && context?.isAssigned === true) {
      return { allowed: true, matchedRole: r.name, reason: `Granted by "${r.name}" (assigned-record scope).` };
    }
  }
  return {
    allowed: false,
    reason: `Permission "${permKey}" is held, but denied outside the granting role's access scope.`,
  };
}

export function computePermissionUsage(roles: CustomRole[], assignments: RoleAssignmentRecord[]) {
  return ALL_PERMISSIONS.map((perm) => {
    const matchingRoles = roles.filter((r) => r.active !== false && (r.permissionKeys ?? []).includes(perm.key));
    const roleIds = new Set(matchingRoles.map((r) => r.id));
    const memberCount = new Set(assignments.filter((a) => roleIds.has(a.roleId)).map((a) => a.memberId)).size;
    return {
      ...perm,
      roleNames: matchingRoles.map((r) => r.name),
      roleCount: matchingRoles.length,
      memberCount,
      unused: matchingRoles.length === 0,
    };
  });
}

export function isLastActiveSuperAdmin(
  memberId: string,
  members: TeamMemberRef[],
  assignments: RoleAssignmentRecord[],
): boolean {
  const superHolders = new Set(
    assignments
      .filter((a) => a.roleId === "sys-super-admin")
      .map((a) => a.memberId)
      .filter((id) => members.some((m) => m.id === id && m.status !== "suspended" && m.status !== "deactivated")),
  );
  return superHolders.has(memberId) && superHolders.size <= 1;
}

export type RbacWarning = { id: string; severity: "high" | "medium" | "low"; title: string; detail: string };

export function computeRbacOverview(
  members: TeamMemberRef[],
  roles: CustomRole[],
  assignments: RoleAssignmentRecord[],
  auditLogs: AccessAuditRecord[],
) {
  const systemRoles = roles.filter((r) => r.roleType === "system").length;
  const customRoles = roles.filter((r) => r.roleType !== "system").length;
  const unassignedMembers = members.filter((m) => !assignments.some((a) => a.memberId === m.id));
  const superCount = new Set(assignments.filter((a) => a.roleId === "sys-super-admin").map((a) => a.memberId)).size;
  const unusedCustom = roles.filter((r) => r.roleType !== "system" && r.active !== false && !assignments.some((a) => a.roleId === r.id));
  const inactiveCustom = roles.filter((r) => r.roleType !== "system" && r.active === false);
  const excessive = roles.filter((r) => r.id !== "sys-super-admin" && (r.permissionKeys?.length ?? 0) >= Math.floor(ALL_PERMISSIONS.length * 0.85));

  const warnings: RbacWarning[] = [];
  if (unassignedMembers.length > 0) warnings.push({ id: "unassigned", severity: "high", title: `${unassignedMembers.length} team member(s) without role`, detail: "Assign least-privilege roles promptly." });
  if (superCount > 2) warnings.push({ id: "multi-super", severity: "medium", title: `${superCount} accounts hold Super Admin`, detail: "Review high-privilege accounts regularly." });
  if (excessive.length > 0) warnings.push({ id: "excessive", severity: "medium", title: `${excessive.length} role(s) with 85%+ permissions`, detail: excessive.map((r) => r.name).join(", ") });
  if (unusedCustom.length > 0) warnings.push({ id: "unused", severity: "low", title: `${unusedCustom.length} unused custom role(s)`, detail: "Deactivate roles that have no members." });
  if (inactiveCustom.length > 0) warnings.push({ id: "inactive", severity: "low", title: `${inactiveCustom.length} inactive custom role(s)`, detail: "Grant zero permissions until reactivated." });

  return {
    kpis: {
      totalRoles: roles.length,
      systemRoles,
      customRoles,
      totalPermissions: ALL_PERMISSIONS.length,
      activeMembers: members.filter((m) => m.status !== "suspended" && m.status !== "deactivated").length,
      unassignedCount: unassignedMembers.length,
      highPrivilegeCount: superCount,
      recentChanges: auditLogs.length,
    },
    warnings,
    roleDistribution: roles.map((r) => ({
      id: r.id,
      name: r.name,
      count: assignments.filter((a) => a.roleId === r.id).length,
      permCount: r.permissionKeys?.length ?? 0,
    })),
  };
}
