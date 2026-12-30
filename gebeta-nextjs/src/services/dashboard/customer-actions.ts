import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, Role } from "../types";
import type { Command } from "./actions";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

/**
 * Auditable customer account handlers.
 * Fixes previous bug where `note` and `reset` fell through and toggled suspension!
 */
export function handleCustomerCommand(account: Account, role: Role, c: Command): { message: string } {
  const isAdmin = role === "super_admin";
  const now = new Date().toISOString();
  const payload = c.payload ?? {};
  const mode = c.value ?? "status";
  let message = "Customer updated locally (demo)";

  if (c.action === "create") {
    if (!isAdmin) throw new Error("Only Super Admins can create customer accounts.");
    const name = str(c.name);
    const email = str(payload["email"] ?? c.message);
    const phone = str(payload["phone"]);
    if (name.length < 2 || (!email && !phone)) {
      throw new Error("Enter customer name and email or phone.");
    }
    const id = createId("cust");
    updateAppData((d) => {
      const created: Account = {
        id,
        name,
        email: email || `${id}@example.demo`,
        phone: phone || "—",
        password: "",
        verified: Boolean(payload["emailVerified"]),
        phoneVerified: Boolean(payload["phoneVerified"]),
        status: "active",
        roles: ["customer"],
        city: str(payload["city"], "Addis Ababa"),
        preferredLanguage: payload["preferredLanguage"] === "AM" ? "AM" : "EN",
        createdAt: now,
        activeSessions: 0,
        failedLoginAttempts: 0,
        activityHistory: [{ id: createId("cact"), action: "Account created by admin (demo)", actor: account.name, timestamp: now }],
      };
      d.superAdmin.accounts.unshift(created);
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: created customer · ${name}`,
        resource: id,
        date: now,
        demo: true,
      });
    });
    return { message: `Customer "${name}" created locally (demo)` };
  }

  updateAppData((d) => {
    const target = [...d.accounts, ...d.superAdmin.accounts].find((a) => a.id === c.id);
    if (!target) throw new Error("Customer account not found.");
    const pushAct = (action: string, detail?: string) => {
      target.activityHistory = [
        { id: createId("cact"), action, actor: account.name, ...(detail ? { detail } : {}), timestamp: now },
        ...(target.activityHistory ?? []),
      ].slice(0, 80);
    };

    if (mode === "note") {
      const text = str(c.message);
      if (!text) throw new Error("Enter an internal note before saving.");
      target.notes = [
        { id: createId("cnote"), author: account.name, text, createdAt: now },
        ...(target.notes ?? []),
      ];
      pushAct("Internal note added", text.slice(0, 80));
      message = "Internal customer note saved locally (demo)";
    } else if (mode === "reset") {
      target.securityEvents = [
        { id: createId("csec"), label: "Password reset initiated (demo — no email sent)", actor: account.name, timestamp: now },
        ...(target.securityEvents ?? []),
      ].slice(0, 30);
      pushAct("Password reset initiated (demo)");
      message = "Demo password reset logged · no email was sent";
    } else if (mode === "revoke_sessions") {
      target.activeSessions = 0;
      target.securityEvents = [
        { id: createId("csec"), label: "Active sessions revoked (demo)", actor: account.name, timestamp: now },
        ...(target.securityEvents ?? []),
      ].slice(0, 30);
      pushAct("Active sessions revoked (demo)");
      message = "Active sessions revoked locally (demo)";
    } else if (mode === "verify") {
      if (typeof payload["verified"] === "boolean") target.verified = payload["verified"];
      if (typeof payload["phoneVerified"] === "boolean") target.phoneVerified = payload["phoneVerified"];
      pushAct("Verification flags updated", `Email: ${target.verified}, Phone: ${Boolean(target.phoneVerified)}`);
      message = "Customer verification updated independently (demo)";
    } else if (mode === "edit_profile") {
      if (str(c.name).length >= 2) target.name = str(c.name);
      if (typeof payload["email"] === "string" && payload["email"].trim()) target.email = payload["email"].trim();
      if (typeof payload["phone"] === "string") target.phone = payload["phone"].trim();
      if (typeof payload["city"] === "string") target.city = payload["city"].trim();
      if (payload["preferredLanguage"] === "EN" || payload["preferredLanguage"] === "AM") {
        target.preferredLanguage = payload["preferredLanguage"];
      }
      pushAct("Profile edited by admin", target.name);
      message = "Customer profile saved locally (demo)";
    } else if (mode === "segment_add") {
      const seg = str(c.name ?? payload["segment"]);
      if (!seg) throw new Error("Enter a segment name.");
      const prev = target.manualSegments ?? [];
      if (!prev.includes(seg)) target.manualSegments = [...prev, seg];
      pushAct("Added to manual segment", seg);
      message = `Added "${seg}" segment (demo)`;
    } else if (mode === "segment_remove") {
      const seg = str(c.name ?? payload["segment"]);
      target.manualSegments = (target.manualSegments ?? []).filter((s) => s !== seg);
      pushAct("Removed from manual segment", seg);
      message = `Removed "${seg}" segment (demo)`;
    } else if (mode === "address_toggle") {
      const addrId = str(payload["addressId"]);
      target.addresses = (target.addresses ?? []).map((a) =>
        a.id === addrId ? { ...a, active: !a.active, updatedAt: now } : a,
      );
      pushAct("Address status toggled", addrId);
      message = "Address status updated (demo)";
    } else if (mode === "deletion_request") {
      const reason = str(c.message);
      if (!reason) throw new Error("Record a retention/deletion reason.");
      target.deletionRequestedAt = now;
      pushAct("Controlled deletion requested", reason);
      message = "Deletion request logged for retention review (orders & financial history preserved)";
    } else if (mode === "status" || mode === "toggle") {
      if (!isAdmin) throw new Error("Only Super Admins can change customer account status.");
      if (target.id === account.id) throw new Error("You cannot restrict your own account.");
      const req = str(payload["status"]);
      const next: NonNullable<Account["status"]> =
        req === "active" || req === "suspended" || req === "blocked" || req === "pending" || req === "deactivated"
          ? req
          : target.status === "suspended"
            ? "active"
            : "suspended";
      const reason = str(c.message ?? payload["reason"]);
      if (!reason) throw new Error("A reason is required for every account status change.");
      const prev = target.status ?? "active";
      target.status = next;
      const rType =
        next === "suspended"
          ? "suspend"
          : next === "blocked"
            ? "block"
            : next === "deactivated"
              ? "deactivate"
              : prev === "blocked"
                ? "unblock"
                : "activate";
      target.restrictions = [
        {
          id: createId("crest"),
          type: rType,
          reason,
          ...(str(payload["reference"]) ? { reference: str(payload["reference"]) } : {}),
          actor: account.name,
          startedAt: now,
          ...(str(payload["expiresAt"]) ? { expiresAt: str(payload["expiresAt"]) } : {}),
          status: next === "active" ? "resolved" : "active",
        },
        ...(target.restrictions ?? []),
      ];
      pushAct(`Status changed: ${prev} → ${next}`, reason);
      message = `Customer account set to ${next} · orders & history preserved`;
    } else {
      throw new Error("Unsupported customer action.");
    }

    d.activityLogs.unshift({
      id: createId("log"),
      accountId: account.id,
      title: `${account.name}: customer ${mode} · ${target.name}`,
      resource: target.id,
      after: message,
      date: now,
      demo: true,
    });
  });

  return { message };
}
