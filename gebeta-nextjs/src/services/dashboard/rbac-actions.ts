import { createId } from "../storage";
import type { Account, AppData } from "../types";
import type { Command } from "./actions";
import type { AccessScopeType, CustomRole } from "./types";
import { isInternalTeamAccount } from "./team-rules";
import {
  ALL_PERMISSIONS,
  canDeleteCustomRole,
  getEffectiveAssignments,
  getEffectiveRoles,
  isLastActiveSuperAdmin,
} from "./rbac-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function isScope(v: string): v is AccessScopeType {
  return v === "global" || v === "department" || v === "assigned" || v === "zone";
}

function summarizePerms(keys: string[]): string {
  if (keys.length === ALL_PERMISSIONS.length) return "All permissions";
  if (keys.length === 0) return "No permissions";
  return `${keys.length} permission(s)`;
}

export function handleRbacSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();
  const validKeys = new Set(ALL_PERMISSIONS.map((p) => p.key));
  const members = [...d.accounts, ...s.accounts].filter(isInternalTeamAccount);
  const roles = getEffectiveRoles(s.customRoles);
  const assignments = getEffectiveAssignments(members, s.roleAssignments);

  const pushAudit = (
    action: string,
    targetType: "role" | "permission" | "assignment" | "scope",
    targetId: string,
    targetLabel: string,
    before: string,
    after: string,
    reason: string,
  ) => {
    const version = (s.rbacVersion ?? 1) + 1;
    s.rbacVersion = version;
    s.accessAuditLogs = [
      {
        id: createId("rbac"),
        version,
        action,
        targetType,
        targetId,
        targetLabel,
        before,
        after,
        reason,
        actor: account.name,
        timestamp: now,
      },
      ...(s.accessAuditLogs ?? []),
    ];
    d.activityLogs.unshift({
      id: createId("log"),
      accountId: account.id,
      title: `${account.name}: RBAC ${action} · ${targetLabel} (v${version})`,
      resource: "roles",
      before,
      after,
      date: now,
      demo: true,
    });
  };

  const upsertRole = (nextRole: CustomRole) => {
    const idx = s.customRoles.findIndex((r) => r.id === nextRole.id);
    if (idx >= 0) {
      s.customRoles[idx] = nextRole;
    } else {
      s.customRoles.push(nextRole);
    }
  };

  if (c.action === "create") {
    const name = str(c.name);
    if (name.length < 2) throw new Error("Enter a role name (min 2 characters).");
    if (roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`A role named "${name}" already exists.`);
    }
    const rawKeys = str(payload["permissionKeys"])
      .split(",")
      .map((k) => k.trim())
      .filter((k) => validKeys.has(k));
    const scopeRaw = str(payload["accessScope"], "department");
    const accessScope: AccessScopeType = isScope(scopeRaw) ? scopeRaw : "department";
    const id = createId("role");
    const newRole: CustomRole = {
      id,
      name,
      description: str(c.message, "Custom role"),
      permissions: summarizePerms(rawKeys),
      roleType: "custom",
      permissionKeys: rawKeys,
      accessScope,
      ...(str(payload["departmentId"]) ? { departmentId: str(payload["departmentId"]) } : {}),
      active: true,
      createdBy: account.name,
      updatedAt: now,
      demo: true,
    };
    s.customRoles.unshift(newRole);
    pushAudit("created role", "role", id, name, "none", `${summarizePerms(rawKeys)} · ${accessScope}`, str(payload["reason"], "Created custom role"));
    return `Custom role "${name}" created (v${s.rbacVersion} · demo)`;
  }

  if (mode === "assign_role" || mode === "remove_role") {
    const memberId = str(payload["memberId"]);
    const roleId = str(payload["roleId"] ?? c.id);
    const member = members.find((m) => m.id === memberId);
    const role = roles.find((r) => r.id === roleId);
    if (!member || !role) throw new Error("Select a valid team member and role.");

    if (mode === "assign_role") {
      if (memberId === account.id && role.id === "sys-super-admin") {
        throw new Error("Self-escalation blocked: you cannot grant yourself Super Admin.");
      }
      if (role.active === false) {
        throw new Error("Cannot assign an inactive role. Reactivate it first.");
      }
      const exists = assignments.some((a) => a.memberId === memberId && a.roleId === roleId);
      if (exists) throw new Error(`${member.name} already holds "${role.name}".`);
      s.roleAssignments = [
        { id: createId("asgn"), memberId, roleId, assignedBy: account.name, assignedAt: now },
        ...assignments,
      ];
      pushAudit("assigned role", "assignment", memberId, `${member.name} ← ${role.name}`, "not assigned", role.name, str(payload["reason"], "Role assignment updated"));
      return `Assigned "${role.name}" to ${member.name} (union policy · demo)`;
    }

    if (roleId === "sys-super-admin" && isLastActiveSuperAdmin(memberId, members, assignments)) {
      throw new Error("Cannot remove the last active Super Admin.");
    }
    s.roleAssignments = assignments.filter((a) => !(a.memberId === memberId && a.roleId === roleId));
    pushAudit("removed role", "assignment", memberId, `${member.name} ✕ ${role.name}`, role.name, "removed", str(payload["reason"], "Role removed"));
    return `Removed "${role.name}" from ${member.name} (demo)`;
  }

  const target = roles.find((r) => r.id === c.id);
  if (!target) throw new Error("Role not found.");

  if (mode === "duplicate") {
    const copyId = createId("role");
    const copyName = `${target.name} (Copy)`;
    const keys = [...(target.permissionKeys ?? [])];
    s.customRoles.unshift({
      id: copyId,
      name: copyName,
      description: target.description,
      permissions: summarizePerms(keys),
      roleType: "custom",
      permissionKeys: keys,
      accessScope: target.accessScope ?? "department",
      active: true,
      createdBy: account.name,
      updatedAt: now,
      demo: true,
    });
    pushAudit("duplicated role", "role", copyId, copyName, target.name, `${summarizePerms(keys)}`, "Duplicated from existing role");
    return `Duplicated "${target.name}" as "${copyName}" (demo)`;
  }

  if (mode === "toggle_permission") {
    if (target.protected) {
      throw new Error(`"${target.name}" is a protected system role; its privileges cannot be altered.`);
    }
    const permKey = str(payload["permKey"]);
    if (!validKeys.has(permKey)) throw new Error("Unknown permission key.");
    const current = new Set(target.permissionKeys ?? []);
    const had = current.has(permKey);
    if (had) current.delete(permKey);
    else current.add(permKey);
    const nextKeys = [...current].toSorted();
    upsertRole({ ...target, permissionKeys: nextKeys, permissions: summarizePerms(nextKeys), updatedAt: now });
    pushAudit(had ? "removed permission" : "granted permission", "permission", target.id, `${target.name} · ${permKey}`, had ? "granted" : "denied", had ? "denied" : "granted", str(payload["reason"], "Updated in Access Matrix"));
    return `${had ? "Revoked" : "Granted"} ${permKey} on "${target.name}" (demo)`;
  }

  if (mode === "module_toggle") {
    if (target.protected) {
      throw new Error(`"${target.name}" is a protected system role.`);
    }
    const modId = str(payload["moduleId"]);
    const enable = payload["enable"] === true;
    const modKeys = ALL_PERMISSIONS.filter((p) => p.module === modId).map((p) => p.key);
    const current = new Set(target.permissionKeys ?? []);
    for (const k of modKeys) {
      if (enable) current.add(k);
      else current.delete(k);
    }
    const nextKeys = [...current].toSorted();
    upsertRole({ ...target, permissionKeys: nextKeys, permissions: summarizePerms(nextKeys), updatedAt: now });
    pushAudit(enable ? "enabled module" : "disabled module", "permission", target.id, `${target.name} · ${modId}`, enable ? "partial/off" : "enabled", enable ? "enabled" : "off", "Batch module toggle");
    return `${enable ? "Enabled" : "Disabled"} ${modId} permissions on "${target.name}" (demo)`;
  }

  if (mode === "scope_update") {
    const scopeRaw = str(payload["accessScope"]);
    if (!isScope(scopeRaw)) throw new Error("Select a valid access scope.");
    const prev = target.accessScope ?? "global";
    upsertRole({ ...target, accessScope: scopeRaw, updatedAt: now });
    pushAudit("changed scope", "scope", target.id, target.name, prev, scopeRaw, str(payload["reason"], "Scope updated"));
    return `Scope for "${target.name}" set to ${scopeRaw} (demo)`;
  }

  if (mode === "deactivate" || mode === "reactivate") {
    if (target.protected || target.id === "sys-super-admin") {
      throw new Error("Protected system roles cannot be deactivated.");
    }
    const nextActive = mode === "reactivate";
    upsertRole({ ...target, active: nextActive, updatedAt: now });
    pushAudit(nextActive ? "reactivated role" : "deactivated role", "role", target.id, target.name, nextActive ? "inactive" : "active", nextActive ? "active" : "inactive", str(payload["reason"], "Status changed"));
    return `Role "${target.name}" ${nextActive ? "reactivated" : "deactivated (grants zero permissions)"}`;
  }

  if (mode === "delete") {
    const check = canDeleteCustomRole(target, assignments);
    if (!check.allowed) throw new Error(check.reason ?? "Cannot delete this role.");
    s.customRoles = s.customRoles.filter((r) => r.id !== target.id);
    pushAudit("deleted custom role", "role", target.id, target.name, "active/inactive", "deleted", str(payload["reason"], "Safe deletion (0 members)"));
    return `Custom role "${target.name}" permanently deleted (demo)`;
  }

  // Edit description
  if (str(c.message)) {
    const prev = target.description;
    upsertRole({ ...target, description: str(c.message), updatedAt: now });
    pushAudit("updated description", "role", target.id, target.name, prev, str(c.message), "Metadata update");
  }
  return `Role "${target.name}" updated (demo)`;
}
