import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, AppData } from "../types";
import type { Command } from "./actions";
import { getEffectiveBranches } from "./business-rules";
import {
  OWNER_MAX_OVERRIDE_PRICE,
  OWNER_MIN_OVERRIDE_PRICE,
  isGloballyLockedProduct,
} from "./business-catalog-owner-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function isAvail(v: string): v is "available" | "unavailable" | "out_of_stock" {
  return v === "available" || v === "unavailable" || v === "out_of_stock";
}

function ownedBranchIds(d: AppData, shopIds: Set<string>): Map<string, string> {
  const map = new Map<string, string>();
  for (const v of [...d.vendors, ...d.superAdmin.vendors]) {
    if (!shopIds.has(v.id)) continue;
    for (const b of getEffectiveBranches(v)) {
      map.set(b.id, v.id);
    }
  }
  return map;
}

/**
 * Security-hardened catalog mutations for Business Owners (Task 18).
 * Gebeta Admin owns global product creation, editing, publishing, archiving, and deletion.
 * Owners manage branch availability, permitted price overrides, branch menu toggles, and change requests.
 */
export function handleBusinessCatalogOwnerCommand(
  account: Account,
  shopIds: Set<string>,
  c: Command,
): { message: string } {
  const mode = c.value ?? "owner_avail_single";
  const payload = c.payload ?? {};
  const now = new Date().toISOString();

  // Strictly block global catalog CRUD for Business Owners
  if (c.action === "create" || c.action === "delete" || ["publish", "archive", "global_price", "edit_global"].includes(mode)) {
    throw new Error("Global product creation, editing, publishing, and deletion are controlled by Gebeta administrators. Submit a Product Change Request instead.");
  }

  let message = "Catalog updated locally (demo)";

  updateAppData((d) => {
    const branches = ownedBranchIds(d, shopIds);

    // 1. Formal Product / Menu Change Request (stored as scoped support ticket)
    if (mode === "owner_catalog_request") {
      const requestType = str(payload["requestType"], "new_product");
      const title = str(c.name ?? payload["title"]);
      const detail = str(c.message ?? payload["detail"]);
      if (title.length < 3 || detail.length < 6) {
        throw new Error("Enter a request title and short explanation (min 6 characters).");
      }
      d.supportTickets.unshift({
        id: createId("catreq"),
        accountId: account.id,
        shopId: [...shopIds][0] ?? "",
        subject: `[Catalog Request] ${title}`,
        status: "open",
        priority: "normal",
        tags: ["catalog-request", requestType],
        date: now,
        demo: true,
        messages: [{ id: createId("msg"), sender: account.name, body: `Type: ${requestType}\n${detail}`, date: now }],
      });
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: submitted catalog request "${title}"`,
        resource: "products",
        after: requestType,
        date: now,
        demo: true,
      });
      message = `Catalog request "${title}" submitted for Gebeta review (demo)`;
      return;
    }

    // 2. Branch-level menu visibility toggle (never modifies global menu definition)
    if (mode === "owner_menu_branch_toggle") {
      const menuId = str(payload["menuId"] ?? c.id);
      const branchId = str(payload["branchId"]);
      if (!branches.has(branchId)) throw new Error("Branch not found under your business.");
      const menus = d.superAdmin.menus ?? [];
      const menu = menus.find((m) => m.id === menuId);
      if (!menu) throw new Error("Menu record not found.");
      const set = new Set(menu.branchIds);
      const enabling = !set.has(branchId);
      if (enabling) set.add(branchId);
      else set.delete(branchId);
      menu.branchIds = [...set];
      menu.updatedAt = now;
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: ${enabling ? "enabled" : "disabled"} menu "${menu.name}" at branch`,
        resource: "products",
        after: branchId,
        date: now,
        demo: true,
      });
      message = `Menu "${menu.name}" ${enabling ? "enabled" : "disabled"} for selected branch (demo)`;
      return;
    }

    // 3. Bulk availability / price overrides across multiple products × branches
    if (mode === "owner_bulk_apply") {
      const prodIds = str(payload["productIds"]).split(",").map((x) => x.trim()).filter(Boolean);
      const brIds = str(payload["branchIds"]).split(",").map((x) => x.trim()).filter(Boolean);
      const operation = str(payload["operation"]);
      const priceVal = payload["price"] !== undefined && payload["price"] !== "" ? Number(payload["price"]) : Number.NaN;
      if (!prodIds.length || !brIds.length) throw new Error("Select at least one product and one branch.");
      if (!["enable", "disable", "set_price", "reset_price"].includes(operation)) {
        throw new Error("Select a valid bulk operation.");
      }
      if (operation === "set_price" && (!Number.isFinite(priceVal) || priceVal < OWNER_MIN_OVERRIDE_PRICE || priceVal > OWNER_MAX_OVERRIDE_PRICE)) {
        throw new Error(`Override price must be between ${OWNER_MIN_OVERRIDE_PRICE} and ${OWNER_MAX_OVERRIDE_PRICE} ETB.`);
      }

      let applied = 0;
      let skipped = 0;
      const allProducts = [...d.products, ...d.superAdmin.products];
      for (const pid of prodIds) {
        const p = allProducts.find((item) => item.id === pid && shopIds.has(item.vendorId));
        if (!p) { skipped += brIds.length; continue; }
        const locked = isGloballyLockedProduct(p);
        for (const bid of brIds) {
          if (branches.get(bid) !== p.vendorId) { skipped += 1; continue; }
          if (operation === "enable" && locked) { skipped += 1; continue; }
          const settings = { ...(p.branchSettings ?? {}) };
          const cur = settings[bid] ?? { availability: p.available === false ? ("unavailable" as const) : ("available" as const) };
          if (operation === "enable") cur.availability = "available";
          else if (operation === "disable") cur.availability = "unavailable";
          else if (operation === "set_price") cur.price = Math.round(priceVal * 100) / 100;
          else delete cur.price;
          settings[bid] = cur;
          p.branchSettings = settings;
          p.branchAvailability = { ...(p.branchAvailability ?? {}), [bid]: cur.availability };
          applied += 1;
        }
        p.updatedAt = now;
        p.editHistory = [{ id: createId("ph"), actor: `${account.name} (Owner)`, summary: `Bulk ${operation} across ${brIds.length} branch(es)`, timestamp: now }, ...(p.editHistory ?? [])].slice(0, 40);
      }
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: bulk ${operation} (${applied} applied, ${skipped} skipped)`,
        resource: "products",
        date: now,
        demo: true,
      });
      message = `Bulk ${operation}: ${applied} applied, ${skipped} skipped (global locks respected · demo)`;
      return;
    }

    // 4. Single product operations (availability or price override)
    const product = [...d.products, ...d.superAdmin.products].find((p) => p.id === c.id);
    if (!product || !shopIds.has(product.vendorId)) {
      throw new Error("Product is not assigned to your business.");
    }
    const targetBranchIds =
      mode === "owner_avail_all"
        ? [...branches.entries()].filter(([, vid]) => vid === product.vendorId).map(([bid]) => bid)
        : [str(payload["branchId"])];
    if (!targetBranchIds.length || targetBranchIds.some((bid) => branches.get(bid) !== product.vendorId)) {
      throw new Error("Select a valid branch under your business.");
    }

    if (mode === "owner_avail_single" || mode === "owner_avail_all") {
      const nextRaw = str(payload["availability"], product.available === false ? "available" : "unavailable");
      if (!isAvail(nextRaw)) throw new Error("Select a valid availability state.");
      if (nextRaw === "available" && isGloballyLockedProduct(product)) {
        throw new Error("This product is archived or hidden globally by Gebeta and cannot be reactivated.");
      }
      const nextSettings = { ...(product.branchSettings ?? {}) };
      const nextMap = { ...(product.branchAvailability ?? {}) };
      for (const bid of targetBranchIds) {
        const cur = nextSettings[bid] ?? { availability: "available" as const };
        nextSettings[bid] = { ...cur, availability: nextRaw };
        nextMap[bid] = nextRaw;
      }
      product.branchSettings = nextSettings;
      product.branchAvailability = nextMap;
      product.updatedAt = now;
      product.editHistory = [{ id: createId("ph"), actor: `${account.name} (Owner)`, summary: `Availability → ${nextRaw} (${targetBranchIds.length} branch)`, timestamp: now }, ...(product.editHistory ?? [])].slice(0, 40);
      message = `${product.name} marked ${nextRaw} in ${targetBranchIds.length} branch(es) (demo)`;
      return;
    }

    if (mode === "owner_price_set" || mode === "owner_price_reset") {
      const bid = targetBranchIds[0]!;
      const nextSettings = { ...(product.branchSettings ?? {}) };
      const cur = { ...(nextSettings[bid] ?? { availability: product.available === false ? ("unavailable" as const) : ("available" as const) }) };
      if (mode === "owner_price_reset") {
        delete cur.price;
        product.editHistory = [{ id: createId("ph"), actor: `${account.name} (Owner)`, summary: `Reset branch price to global ${product.price} ETB`, timestamp: now }, ...(product.editHistory ?? [])].slice(0, 40);
        message = `${product.name} reset to global default price ${product.price} ETB (demo)`;
      } else {
        const priceVal = Number(payload["price"] ?? c.amount);
        if (!Number.isFinite(priceVal) || priceVal < OWNER_MIN_OVERRIDE_PRICE || priceVal > OWNER_MAX_OVERRIDE_PRICE) {
          throw new Error(`Branch price must be between ${OWNER_MIN_OVERRIDE_PRICE} and ${OWNER_MAX_OVERRIDE_PRICE} ETB.`);
        }
        cur.price = Math.round(priceVal * 100) / 100;
        product.editHistory = [{ id: createId("ph"), actor: `${account.name} (Owner)`, summary: `Branch price override → ${cur.price} ETB`, timestamp: now }, ...(product.editHistory ?? [])].slice(0, 40);
        message = `${product.name} branch price set to ${cur.price} ETB (global price unchanged · demo)`;
      }
      nextSettings[bid] = cur;
      product.branchSettings = nextSettings;
      product.updatedAt = now;
      return;
    }

    throw new Error("Unsupported product action.");
  });

  return { message };
}
