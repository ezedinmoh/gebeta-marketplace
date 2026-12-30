import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, Role } from "../types";
import type { Command } from "./actions";
import {
  getGlobalSettingValue,
  getSettingDef,
  validateSettingValue,
  type SettingValue,
} from "./settings-rules";
import { getEffectiveCommissionBase } from "./finance-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function toTypedValue(defDataType: string, raw: unknown): SettingValue {
  if (defDataType === "boolean") return raw === true || raw === "true";
  if (defDataType === "number") return Number(raw);
  return typeof raw === "string" ? raw : String(raw ?? "");
}

export function handleSettingsCommand(account: Account, role: Role, c: Command): { message: string } {
  if (role !== "super_admin") {
    if (!c.name || c.name.trim().length < 2) throw new Error("Enter your name.");
    updateAppData((d) => {
      const target = d.accounts.find((a) => a.id === account.id);
      if (target) target.name = c.name!.trim();
    });
    return { message: "Profile updated" };
  }

  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();
  let message = "Settings saved locally (demo)";

  updateAppData((d) => {
    const ps = d.platformSettings;
    const bumpHistory = (
      key: string,
      label: string,
      category: string,
      prev: SettingValue,
      next: SettingValue,
      reason: string,
      rollbackOfVersion?: number,
    ) => {
      const nextVersion = (ps.configVersion ?? 1) + 1;
      ps.configVersion = nextVersion;
      ps.configHistory = [
        {
          id: createId("cfg"),
          version: nextVersion,
          key,
          label,
          category,
          previousValue: prev,
          newValue: next,
          reason,
          actor: account.name,
          timestamp: now,
          ...(rollbackOfVersion !== undefined ? { rollbackOfVersion } : {}),
        },
        ...(ps.configHistory ?? []),
      ];
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: updated setting ${label} (v${nextVersion})`,
        resource: "settings",
        before: String(prev),
        after: String(next),
        date: now,
        demo: true,
      });
    };

    if (mode === "config_save") {
      const key = str(payload["key"] ?? c.id);
      const def = getSettingDef(key);
      if (!def) throw new Error(`Unknown setting key: ${key}`);
      const nextVal = toTypedValue(def.dataType, payload["val"]);
      const err = validateSettingValue(def, nextVal);
      if (err) throw new Error(err);
      const prevVal = getGlobalSettingValue(key, ps.configValues);
      if (prevVal === nextVal) {
        message = "No change detected";
        return;
      }
      ps.configValues = { ...(ps.configValues ?? {}), [key]: nextVal };
      if (key === "general.platformName") ps.name = String(nextVal);
      if (key === "general.supportEmail") ps.supportEmail = String(nextVal);
      if (key === "general.language") ps.language = String(nextVal);
      if (key === "general.timezone") ps.timezone = String(nextVal);
      if (key === "security.passwordPolicy") ps.passwordPolicy = String(nextVal);
      if (key === "security.requireMfa") ps.require2fa = Boolean(nextVal);
      if (key === "security.sessionHours") ps.sessionHours = Number(nextVal);
      bumpHistory(key, def.label, def.category, prevVal, nextVal, str(payload["reason"], "Updated via Platform Settings"));
      message = `${def.label} saved (v${ps.configVersion} · demo)`;
      return;
    }

    if (mode === "config_override_save") {
      const key = str(payload["key"]);
      const def = getSettingDef(key);
      if (!def) throw new Error("Select a valid setting.");
      if (!def.overridable) throw new Error(`${def.label} is global-only and cannot be overridden.`);
      const scope: "business" | "branch" = payload["scope"] === "branch" ? "branch" : "business";
      const targetId = str(payload["targetId"]);
      const targetLabel = str(payload["targetLabel"], targetId);
      if (!targetId) throw new Error("Select a target business or branch.");
      const nextVal = toTypedValue(def.dataType, payload["val"]);
      const err = validateSettingValue(def, nextVal);
      if (err) throw new Error(err);
      const overrides = [...(ps.configOverrides ?? [])].filter(
        (o) => !(o.key === key && o.scope === scope && o.targetId === targetId),
      );
      overrides.unshift({
        id: createId("ovr"),
        key,
        scope,
        targetId,
        targetLabel,
        value: nextVal,
        updatedBy: account.name,
        updatedAt: now,
      });
      ps.configOverrides = overrides;
      bumpHistory(key, `${def.label} (${scope}: ${targetLabel})`, def.category, getGlobalSettingValue(key, ps.configValues), nextVal, `Scoped ${scope} override`);
      message = `${scope} override saved for ${targetLabel} (demo)`;
      return;
    }

    if (mode === "config_override_remove") {
      const target = (ps.configOverrides ?? []).find((o) => o.id === c.id);
      if (!target) throw new Error("Override not found.");
      ps.configOverrides = (ps.configOverrides ?? []).filter((o) => o.id !== c.id);
      bumpHistory(target.key, `${target.key} (${target.scope}: ${target.targetLabel})`, "orders", target.value, "global default", "Removed scoped override");
      message = "Override removed; reverting to global default (demo)";
      return;
    }

    if (mode === "config_rollback") {
      const entry = (ps.configHistory ?? []).find((h) => h.id === c.id);
      if (!entry) throw new Error("History entry not found.");
      const def = getSettingDef(entry.key);
      if (!def) throw new Error("Cannot roll back an unknown or scoped entry automatically.");
      const currentVal = getGlobalSettingValue(entry.key, ps.configValues);
      ps.configValues = { ...(ps.configValues ?? {}), [entry.key]: entry.previousValue };
      bumpHistory(entry.key, def.label, def.category, currentVal, entry.previousValue, `Rolled back v${entry.version}`, entry.version);
      message = `Rolled back ${def.label} to ${String(entry.previousValue)} (v${ps.configVersion} · demo)`;
      return;
    }

    if (mode === "zone") {
      if (!c.name || c.amount === undefined || c.amount < 0 || c.amount > 500) {
        throw new Error("Enter a zone name and fee from 0 to 500 ETB.");
      }
      const z = d.zones.find((item) => item.id === c.id);
      if (z) {
        const prevFee = z.fee;
        z.name = c.name;
        z.fee = c.amount;
        bumpHistory(`zone.${z.id}`, `Zone fee: ${z.name}`, "delivery", prevFee, c.amount, "Updated delivery zone fee");
      } else {
        const id = createId("zone");
        d.zones.push({ id, name: c.name, fee: c.amount, minutes: 5, active: true });
        bumpHistory(`zone.${id}`, `New zone: ${c.name}`, "delivery", "none", c.amount, "Created delivery zone");
      }
      message = "Delivery zone saved (demo)";
      return;
    }

    if (mode === "zone_toggle") {
      const z = d.zones.find((item) => item.id === c.id);
      if (!z) throw new Error("Zone not found.");
      z.active = !z.active;
      bumpHistory(`zone.${z.id}.active`, `Zone active: ${z.name}`, "delivery", !z.active, z.active, "Toggled delivery zone");
      message = `Zone ${z.name} ${z.active ? "activated" : "paused"} (demo)`;
      return;
    }

    if (mode === "service_maintenance") {
      const serviceId = str(payload["serviceId"] ?? c.id);
      if (!serviceId) throw new Error("Select a service to toggle maintenance.");
      const cur = ps.serviceMaintenance?.[serviceId] === true;
      ps.serviceMaintenance = { ...(ps.serviceMaintenance ?? {}), [serviceId]: !cur };
      bumpHistory(`system.service.${serviceId}`, `Service maintenance: ${serviceId}`, "system", cur, !cur, str(payload["reason"], "Toggled individual service maintenance"));
      message = `Service "${serviceId}" maintenance ${!cur ? "enabled" : "disabled"} (demo)`;
      return;
    }

    if (mode === "maintenance") {
      const prev = ps.maintenance;
      ps.maintenance = !ps.maintenance;
      if (str(payload["message"])) ps.maintenanceMessage = str(payload["message"]);
      bumpHistory("system.maintenance", "Maintenance mode", "system", prev, ps.maintenance, str(payload["reason"], "Toggled maintenance flag"));
      message = `Maintenance mode ${ps.maintenance ? "enabled" : "disabled"} (demo only — live site unaffected)`;
      return;
    }

    if (mode === "branding") {
      if (!c.name?.trim() || !c.message?.trim()) throw new Error("Enter a brand name and tagline.");
      ps.brandName = c.name.trim();
      ps.brandTagline = c.message.trim();
      ps.brandColor = str(payload["color"], "#42104f");
      bumpHistory("general.branding", "Brand identity", "general", "previous", `${ps.brandName} · ${ps.brandColor}`, "Updated branding");
      return;
    }

    if (mode === "localisation") {
      const nextLang = c.name || "English";
      if (nextLang !== "English" && nextLang !== "Amharic") {
        throw new Error("Only English and Amharic are supported platform languages.");
      }
      ps.language = nextLang;
      ps.timezone = c.message || "Africa/Addis_Ababa";
      bumpHistory("general.language", "Language & timezone", "general", "previous", `${ps.language} · ${ps.timezone}`, "Updated localisation");
      return;
    }

    if (mode === "security") {
      ps.passwordPolicy = c.name || "10+ characters";
      ps.sessionHours = c.amount ?? 12;
      ps.require2fa = payload["require2fa"] === true;
      bumpHistory("security.policy", "Security policy", "security", "previous", `${ps.passwordPolicy}, ${ps.sessionHours}h`, "Updated security settings");
      return;
    }

    if (mode === "template-order" || mode === "template-support") {
      if (!c.message?.trim()) throw new Error("Write the demo template first.");
      if (mode === "template-order") ps.orderTemplate = c.message.trim();
      else ps.supportTemplate = c.message.trim();
      bumpHistory(`notifications.${mode}`, mode, "notifications", "previous", "updated", "Updated notification template");
      return;
    }

    if (!c.name || !c.message || !/^\S+@\S+\.\S+$/.test(c.message) || c.amount === undefined || c.amount < 0 || c.amount > 50) {
      throw new Error("Enter platform name, valid email and commission from 0 to 50.");
    }
    const prevRate = ps.commission;
    ps.name = c.name;
    ps.supportEmail = c.message;
    ps.commission = c.amount;
    if (prevRate !== c.amount) {
      const currentBase = getEffectiveCommissionBase(ps);
      ps.commissionHistory = [
        {
          id: createId("comm-cfg"),
          previousRate: prevRate,
          newRate: c.amount,
          previousBase: currentBase,
          newBase: currentBase,
          effectiveDate: now.slice(0, 10),
          actor: account.name,
          reason: "Updated via General Settings (historical snapshots preserved)",
          createdAt: now,
        },
        ...(ps.commissionHistory ?? []),
      ];
    }
    bumpHistory("general.core", "General & commission", "general", `${prevRate}%`, `${c.amount}%`, "Updated general settings");
  });

  return { message };
}
