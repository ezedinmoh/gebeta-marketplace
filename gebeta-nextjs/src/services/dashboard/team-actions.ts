import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, Role } from "../types";
import type { Command } from "./actions";
import { canModifyAccountPrivileges, getEffectiveDepartments } from "./team-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function isScope(v: string): v is "global" | "department" | "assigned" | "zone" {
  return v === "global" || v === "department" || v === "assigned" || v === "zone";
}

/**
 * Internal Team & RBAC handlers.
 * Fixes previous bugs where `create` and `role` fell through to suspension toggle!
 */
export function handleTeamCommand(account: Account, role: Role, c: Command): { message: string } {
  if (role !== "super_admin" && role !== "manager") {
    throw new Error("You do not have permission to manage internal team accounts.");
  }
  const now = new Date().toISOString();
  const payload = c.payload ?? {};
  const mode = c.value ?? "status";
  let message = "Team record updated locally (demo)";

  if (c.action === "create") {
    const name = str(c.name);
    const email = str(payload["email"] ?? c.message);
    if (name.length < 2 || !email.includes("@")) {
      throw new Error("Enter employee full name and valid work email.");
    }
    const targetRole: "super_admin" | "manager" =
      payload["role"] === "super_admin" && role === "super_admin" ? "super_admin" : "manager";
    const scopeRaw = str(payload["accessScope"], "department");
    const accessScope = isScope(scopeRaw) ? scopeRaw : "department";
    const departmentId = str(payload["departmentId"], "dept-ops");
    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
    const invId = createId("inv");

    updateAppData((d) => {
      const s = d.superAdmin;
      s.teamInvitations = [
        {
          id: invId,
          name,
          email,
          role: targetRole,
          departmentId,
          ...(str(payload["jobTitle"]) ? { jobTitle: str(payload["jobTitle"]) } : {}),
          accessScope,
          status: "pending",
          createdAt: now,
          expiresAt,
          invitedBy: account.name,
        },
        ...(s.teamInvitations ?? []),
      ];
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: invited team member · ${name} (${targetRole})`,
        resource: invId,
        after: `scope=${accessScope}`,
        date: now,
        demo: true,
      });
    });
    return { message: `Single-use expiring invitation created for ${email} (demo — no email sent)` };
  }

  updateAppData((d) => {
    const s = d.superAdmin;
    const pushAudit = (title: string, resource: string, after?: string) => {
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title,
        resource,
        ...(after ? { after } : {}),
        date: now,
        demo: true,
      });
    };

    if (mode === "dept_save") {
      const depts = [...getEffectiveDepartments(s.departments)];
      const name = str(c.name);
      if (name.length < 2) throw new Error("Department name is required.");
      const id = str(payload["departmentId"]) || createId("dept");
      const existing = depts.find((item) => item.id === id);
      const updated = {
        id,
        name,
        active: existing ? existing.active : true,
        ...(str(payload["description"]) ? { description: str(payload["description"]) } : {}),
        ...(str(payload["managerId"]) ? { managerId: str(payload["managerId"]) } : {}),
      };
      s.departments = existing ? depts.map((item) => (item.id === id ? updated : item)) : [...depts, updated];
      pushAudit(`${account.name}: saved department · ${name}`, id);
      message = `Department "${name}" saved (demo)`;
      return;
    }

    if (mode === "dept_toggle") {
      const depts = [...getEffectiveDepartments(s.departments)];
      s.departments = depts.map((item) => (item.id === c.id ? { ...item, active: !item.active } : item));
      pushAudit(`${account.name}: toggled department status`, c.id ?? "");
      message = "Department status updated (demo)";
      return;
    }

    if (mode === "inv_accept" || mode === "inv_revoke" || mode === "inv_resend") {
      const inv = (s.teamInvitations ?? []).find((item) => item.id === c.id);
      if (!inv) throw new Error("Invitation not found.");
      if (mode === "inv_revoke") {
        inv.status = "revoked";
        pushAudit(`${account.name}: revoked invitation · ${inv.email}`, inv.id);
        message = "Invitation revoked (demo)";
      } else if (mode === "inv_resend") {
        inv.status = "pending";
        inv.expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
        pushAudit(`${account.name}: extended invitation expiry · ${inv.email}`, inv.id);
        message = "Invitation expiry extended by 7 days (demo — no email sent)";
      } else if (inv.status === "pending") {
        inv.status = "accepted";
        const newId = createId("staff");
        const created: Account = {
          id: newId,
          employeeId: `EMP-${newId.slice(-4).toUpperCase()}`,
          name: inv.name,
          email: inv.email,
          phone: "—",
          password: "",
          verified: true,
          roles: [inv.role],
          departmentId: inv.departmentId,
          ...(inv.jobTitle ? { jobTitle: inv.jobTitle } : {}),
          accessScope: inv.accessScope,
          mfaEnrolled: false, // Mandatory MFA enrollment still required
          forcePasswordChange: true,
          activeSessions: 0,
          failedLoginAttempts: 0,
          status: "active",
          createdAt: now,
        };
        s.accounts.unshift(created);
        pushAudit(`${account.name}: accepted invitation · ${inv.name}`, newId, `role=${inv.role}`);
        message = `"${inv.name}" onboarded (mandatory MFA enrollment pending)`;
      }
      return;
    }

    const target = [...d.accounts, ...s.accounts].find((a) => a.id === c.id);
    if (!target) throw new Error("Team member not found.");

    if (mode === "role") {
      const check = canModifyAccountPrivileges(account.id, target.id);
      if (!check.allowed) throw new Error(check.reason);
      const nextRoleRaw = str(c.name ?? payload["role"]);
      const nextRole: "super_admin" | "manager" = nextRoleRaw === "super_admin" ? "super_admin" : "manager";
      if (nextRole === "super_admin" && role !== "super_admin") {
        throw new Error("Only Super Admins can assign the Super Admin role.");
      }
      const prev = target.roles.join(", ");
      target.roles = [nextRole];
      target.activityHistory = [
        { id: createId("tact"), action: `Role changed: ${prev} → ${nextRole}`, actor: account.name, timestamp: now },
        ...(target.activityHistory ?? []),
      ];
      pushAudit(`${account.name}: changed role · ${target.name}`, target.id, `${prev} → ${nextRole}`);
      message = `Role updated to ${nextRole} · active sessions affected (demo)`;
    } else if (mode === "scope") {
      const check = canModifyAccountPrivileges(account.id, target.id);
      if (!check.allowed) throw new Error(check.reason);
      const nextScope = str(payload["accessScope"]);
      if (!isScope(nextScope)) throw new Error("Invalid access scope.");
      target.accessScope = nextScope;
      pushAudit(`${account.name}: changed scope · ${target.name}`, target.id, nextScope);
      message = `Access scope set to ${nextScope} (demo)`;
    } else if (mode === "department") {
      target.departmentId = str(payload["departmentId"], "dept-ops");
      pushAudit(`${account.name}: transferred department · ${target.name}`, target.id, target.departmentId);
      message = "Department updated (permissions unchanged)";
    } else if (mode === "mfa_toggle") {
      target.mfaEnrolled = !target.mfaEnrolled;
      pushAudit(`${account.name}: MFA status toggled · ${target.name}`, target.id, target.mfaEnrolled ? "enrolled" : "pending");
      message = target.mfaEnrolled ? "MFA marked enrolled (demo)" : "MFA enrollment required (demo)";
    } else if (mode === "revoke_sessions") {
      target.activeSessions = 0;
      target.securityEvents = [
        { id: createId("tsec"), label: "All sessions revoked by admin (demo)", actor: account.name, timestamp: now },
        ...(target.securityEvents ?? []),
      ];
      pushAudit(`${account.name}: revoked sessions · ${target.name}`, target.id);
      message = "All active sessions revoked locally (demo)";
    } else if (mode === "force_password" || mode === "reset_password") {
      target.forcePasswordChange = true;
      target.securityEvents = [
        { id: createId("tsec"), label: "Password reset required (demo — no email sent)", actor: account.name, timestamp: now },
        ...(target.securityEvents ?? []),
      ];
      pushAudit(`${account.name}: forced password reset · ${target.name}`, target.id);
      message = "Password reset required on next login (demo)";
    } else if (mode === "note") {
      const text = str(c.message);
      if (!text) throw new Error("Enter a note.");
      target.notes = [{ id: createId("tnote"), author: account.name, text, createdAt: now }, ...(target.notes ?? [])];
      message = "Internal management note saved (demo)";
    } else if (mode === "status") {
      if (target.id === account.id) throw new Error("You cannot suspend or deactivate your own account.");
      const req = str(payload["status"], target.status === "suspended" ? "active" : "suspended");
      const next: NonNullable<Account["status"]> =
        req === "active" || req === "suspended" || req === "deactivated" ? req : "suspended";
      const reason = str(c.message ?? payload["reason"]);
      if (!reason) throw new Error("A reason is required for every account status change.");
      target.status = next;
      if (next !== "active") target.activeSessions = 0;
      pushAudit(`${account.name}: team account ${next} · ${target.name}`, target.id, reason);
      message = `Team member set to ${next} · historical audit preserved`;
    } else {
      throw new Error("Unsupported team action.");
    }
  });

  return { message };
}
