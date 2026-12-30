import type { SafeCustomer } from "./customer-rules";

export type TeamDepartment = {
  id: string;
  name: string;
  managerId?: string;
  active: boolean;
  description?: string;
};

export type TeamInvitation = {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "manager";
  departmentId: string;
  jobTitle?: string;
  accessScope: "global" | "department" | "assigned" | "zone";
  status: "pending" | "accepted" | "expired" | "revoked";
  createdAt: string;
  expiresAt: string;
  invitedBy: string;
};

export type TeamMemberRef = SafeCustomer & {
  employeeId?: string;
  jobTitle?: string;
  departmentId?: string;
  accessScope?: "global" | "department" | "assigned" | "zone";
  mfaEnrolled?: boolean;
  forcePasswordChange?: boolean;
};

export const ACCESS_SCOPES = [
  { id: "global", label: "Global", description: "Access all authorized platform records." },
  { id: "department", label: "Department", description: "Access resources within assigned department." },
  { id: "assigned", label: "Assigned records", description: "Access specifically assigned records only." },
  { id: "zone", label: "Location / Zone", description: "Access resources within authorized zones." },
] as const;

export const DEFAULT_DEPARTMENTS: TeamDepartment[] = [
  { id: "dept-exec", name: "Executive Management", active: true, description: "Platform leadership & strategy" },
  { id: "dept-ops", name: "Operations", active: true, description: "Orders, delivery, and daily ops" },
  { id: "dept-biz", name: "Business Management", active: true, description: "Partner onboarding and branches" },
  { id: "dept-cat", name: "Product & Catalog", active: true, description: "Menus, items, and categories" },
  { id: "dept-fin", name: "Finance", active: true, description: "Payments, refunds, and payouts" },
  { id: "dept-sup", name: "Customer Support", active: true, description: "Tickets and dispute resolution" },
  { id: "dept-log", name: "Delivery & Logistics", active: true, description: "Riders, zones, and dispatch" },
  { id: "dept-mkt", name: "Marketing", active: true, description: "Promotions, banners, campaigns" },
  { id: "dept-eng", name: "Technology & Engineering", active: true, description: "Platform reliability & security" },
  { id: "dept-hr", name: "Human Resources", active: true, description: "Team records & onboarding" },
];

/** Strictly separates internal Gebeta staff from customers, business owners, and riders. */
export function isInternalTeamAccount(account: { roles: string[] }): boolean {
  return account.roles.includes("super_admin") || account.roles.includes("manager");
}

export function getEffectiveDepartments(saved?: TeamDepartment[]): TeamDepartment[] {
  return saved && saved.length > 0 ? saved : DEFAULT_DEPARTMENTS;
}

export function getPrimaryTeamRole(account: { roles: string[] }): "super_admin" | "manager" {
  return account.roles.includes("super_admin") ? "super_admin" : "manager";
}

/** Prevents users from self-escalating their own role or privileges. */
export function canModifyAccountPrivileges(actorId: string, targetId: string): { allowed: boolean; reason?: string } {
  if (actorId === targetId) {
    return { allowed: false, reason: "You cannot change your own role, permissions, or access scope." };
  }
  return { allowed: true };
}

/** Honest workforce KPIs — onlineCount checks real activeSessions > 0, mfaMissing checks real mfaEnrolled flag. */
export function computeTeamKpis(members: TeamMemberRef[], invitations: TeamInvitation[]) {
  const active = members.filter((m) => (m.status ?? "active") === "active").length;
  const superAdmins = members.filter((m) => m.roles.includes("super_admin")).length;
  const managers = members.filter((m) => !m.roles.includes("super_admin") && m.roles.includes("manager")).length;
  const pendingInvitations = invitations.filter((i) => i.status === "pending").length;
  const suspended = members.filter((m) => m.status === "suspended" || m.status === "blocked").length;
  const unverified = members.filter((m) => !m.verified).length;
  const onlineNow = members.filter((m) => (m.activeSessions ?? 0) > 0).length;
  const mfaEnrolled = members.filter((m) => Boolean(m.mfaEnrolled)).length;
  const mfaMissing = members.length - mfaEnrolled;

  return {
    total: members.length,
    active,
    superAdmins,
    managers,
    pendingInvitations,
    suspended,
    unverified,
    onlineNow,
    mfaEnrolled,
    mfaMissing,
  };
}

export type TeamAttentionFlag = {
  id: string;
  targetId: string;
  label: string;
  reason: string;
  severity: "high" | "medium" | "low";
};

export function detectTeamAttentionFlags(members: TeamMemberRef[], invitations: TeamInvitation[]): TeamAttentionFlag[] {
  const flags: TeamAttentionFlag[] = [];
  for (const m of members) {
    if (!m.mfaEnrolled && (m.status ?? "active") === "active") {
      flags.push({ id: `mfa-${m.id}`, targetId: m.id, label: m.name, reason: "Mandatory MFA enrollment pending", severity: "high" });
    }
    if ((m.failedLoginAttempts ?? 0) >= 3) {
      flags.push({ id: `fl-${m.id}`, targetId: m.id, label: m.name, reason: `${m.failedLoginAttempts} failed login attempts`, severity: "high" });
    }
    if (!m.verified) {
      flags.push({ id: `ver-${m.id}`, targetId: m.id, label: m.name, reason: "Email verification incomplete", severity: "medium" });
    }
  }
  for (const inv of invitations) {
    if (inv.status === "pending") {
      flags.push({ id: `inv-${inv.id}`, targetId: inv.id, label: inv.name, reason: "Pending invitation acceptance", severity: "low" });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return flags.toSorted((a, b) => rank[a.severity] - rank[b.severity]);
}

export type TeamFilters = {
  q: string;
  tab: "overview" | "members" | "roles" | "departments" | "invitations" | "security" | "activity";
  status: "all" | "active" | "suspended" | "deactivated";
  role: "all" | "super_admin" | "manager";
  departmentId: string;
  scope: "all" | "global" | "department" | "assigned" | "zone";
  mfa: "all" | "enrolled" | "missing";
};

export function defaultTeamFilters(): TeamFilters {
  return { q: "", tab: "overview", status: "all", role: "all", departmentId: "all", scope: "all", mfa: "all" };
}

export function filterTeamMembers(members: TeamMemberRef[], departments: TeamDepartment[], filters: TeamFilters): TeamMemberRef[] {
  const q = filters.q.trim().toLowerCase();
  return members.filter((m) => {
    const st = m.status ?? "active";
    if (filters.status !== "all" && st !== filters.status) return false;
    if (filters.role !== "all" && getPrimaryTeamRole(m) !== filters.role) return false;
    if (filters.departmentId !== "all" && (m.departmentId ?? "dept-ops") !== filters.departmentId) return false;
    if (filters.scope !== "all" && (m.accessScope ?? "global") !== filters.scope) return false;
    if (filters.mfa === "enrolled" && !m.mfaEnrolled) return false;
    if (filters.mfa === "missing" && m.mfaEnrolled) return false;
    if (q) {
      const dept = departments.find((d) => d.id === m.departmentId)?.name ?? "";
      const hay = [m.name, m.employeeId ?? m.id, m.email, m.phone, dept, m.roles.join(" "), m.jobTitle ?? ""].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
