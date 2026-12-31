import type { Category, Product } from "@/lib/catalog";
import { gebetaApi } from "@/lib/gebeta-api";
import { createId } from "../storage";
import { getAppData, updateAppData } from "../app-store";
import type { Account, AppData, Role } from "../types";
import type { Command } from "./actions";
import {
  CATALOG_CATEGORIES,
  canPermanentlyDeleteProduct,
  getEffectiveCollections,
  getEffectiveMenus,
} from "./catalog-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

function isCategory(v: string): v is Category {
  return CATALOG_CATEGORIES.some((c) => c === v);
}

function isPubStatus(v: string): v is "draft" | "published" | "hidden" | "archived" {
  return v === "draft" || v === "published" || v === "hidden" || v === "archived";
}

function isAvailState(
  v: string,
): v is "available" | "unavailable" | "temporarily_unavailable" | "out_of_stock" {
  return (
    v === "available" ||
    v === "unavailable" ||
    v === "temporarily_unavailable" ||
    v === "out_of_stock"
  );
}

function findProduct(d: AppData, id: string | undefined): Product | undefined {
  if (!id) return undefined;
  return [...d.products, ...d.superAdmin.products].find((p) => p.id === id);
}

function pushLog(d: AppData, account: Account, title: string, resource: string, after?: string) {
  d.activityLogs.unshift({
    id: createId("log"),
    accountId: account.id,
    title,
    resource,
    ...(after ? { after } : {}),
    date: new Date().toISOString(),
    demo: true,
  });
}

function makeProductRecord(
  id: string,
  name: string,
  vendorId: string,
  category: Category,
  price: number,
  description: string,
  image: string,
  now: string,
  actorName: string,
  extras?: Partial<Product>,
): Product {
  return {
    id,
    name,
    amharic: extras?.amharic ?? name,
    short: name.toUpperCase().slice(0, 10),
    ingredient: extras?.ingredient ?? "Freshly prepared",
    description: description || `${name} (demo catalog item)`,
    price,
    image: image || "/assets/food-cheeseburger.webp",
    vendorId,
    category,
    family: "Ethiopian & fasting",
    rating: 0,
    reviews: 0,
    sold: 0,
    deliveryTime: extras?.prepMinutes ?? 20,
    freeDelivery: false,
    fasting: Boolean(extras?.dietaryTags?.some((t) => t.toLowerCase() === "fasting")),
    isNew: true,
    available: (extras?.availabilityState ?? "available") === "available",
    availabilityState: extras?.availabilityState ?? "available",
    publicationStatus: extras?.publicationStatus ?? "published",
    published: (extras?.publicationStatus ?? "published") === "published",
    tone: "avocado",
    tint: "#dcebc8",
    tintEnd: "#f3f7df",
    accent: "#6d9c45",
    ink: "dark",
    nutrition: { calories: 350, protein: 12, carbs: 40, fibre: 5 },
    sprites: [],
    sized: false,
    updatedAt: now,
    editHistory: [{ id: createId("ph"), actor: actorName, summary: `Created (${price} ETB)`, timestamp: now }],
    ...extras,
  };
}

export async function handleCatalogCommand(account: Account, role: Role, c: Command): Promise<{ message: string }> {
  const isAdmin = role === "super_admin";
  const now = new Date().toISOString();
  const payload = c.payload ?? {};
  const mode = c.value ?? "toggle_available";
  const snapshot = getAppData();
  const isDemoProduct = (p: Product | undefined) =>
    !p || snapshot.superAdmin.products.some((item) => item.id === p.id) || Boolean(p.description?.includes("(demo"));
  let syncedWithBackend = false;
  let serverProductId: string | undefined;

  if (mode === "toggle_available" && c.id) {
    const target = findProduct(snapshot, c.id);
    if (target && !isDemoProduct(target)) {
      await gebetaApi.catalog.updateProduct(target.id, { available: target.available === false });
      syncedWithBackend = true;
    }
  } else if (mode === "save" || c.action === "create") {
    const name = str(c.name);
    const price = num(c.amount, 0);
    if (name.length >= 2 && price > 0) {
      const existing = findProduct(snapshot, c.id);
      const availRaw = str(payload["availabilityState"], existing?.availabilityState ?? "available");
      const availabilityState = isAvailState(availRaw) ? availRaw : "available";
      const origPrice = num(payload["originalPrice"], 0);
      if (existing && !isDemoProduct(existing)) {
        await gebetaApi.catalog.updateProduct(existing.id, {
          name,
          price,
          description: str(c.message, existing.description),
          available: availabilityState === "available",
          ...(origPrice > price ? { originalPrice: origPrice } : {}),
        });
        syncedWithBackend = true;
      } else if (!existing) {
        const vendorId = str(c.shopId ?? payload["vendorId"], snapshot.vendors[0]?.id ?? "");
        const isDemoVendor = !vendorId || snapshot.superAdmin.vendors.some((v) => v.id === vendorId);
        if (!isDemoVendor) {
          const res = await gebetaApi.catalog.createProduct({
            businessId: vendorId,
            name,
            price,
            description: str(c.message) || null,
            available: availabilityState === "available",
          });
          serverProductId = res.product.id;
          syncedWithBackend = true;
        }
      }
    }
  } else if ((mode === "archive" || mode === "restore" || mode === "publish") && c.id) {
    const target = findProduct(snapshot, c.id);
    if (target && !isDemoProduct(target)) {
      const nextAvailable = mode === "archive" ? false : true;
      await gebetaApi.catalog.updateProduct(target.id, { available: nextAvailable });
      syncedWithBackend = true;
    }
  } else if ((mode === "delete" || c.action === "delete") && c.id) {
    const target = findProduct(snapshot, c.id);
    if (target && !isDemoProduct(target)) {
      await gebetaApi.catalog.deleteProduct(target.id);
      syncedWithBackend = true;
    }
  }

  let message = "Catalog updated locally (demo)";

  updateAppData((d) => {
    const s = d.superAdmin;
    const allVendors = [...d.vendors, ...s.vendors];
    const allProducts = [...d.products, ...s.products];
    const allOrders = [...d.orders, ...d.demoOrders, ...s.orders];

    if (mode === "toggle_available") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      p.available = p.available === false;
      p.availabilityState = p.available ? "available" : "unavailable";
      p.updatedAt = now;
      p.editHistory = [{ id: createId("ph"), actor: account.name, summary: `Availability → ${p.availabilityState}`, timestamp: now }, ...(p.editHistory ?? [])].slice(0, 25);
      pushLog(d, account, `${account.name}: toggled product availability · ${p.name}`, p.id, p.availabilityState);
      message = syncedWithBackend
        ? `"${p.name}" marked ${p.availabilityState} · synced with backend`
        : `"${p.name}" marked ${p.availabilityState} (demo)`;
    } else if (mode === "save" || c.action === "create") {
      const name = str(c.name);
      const price = num(c.amount, 0);
      if (name.length < 2 || price <= 0) throw new Error("Enter a product name and positive price.");
      const existing = findProduct(d, c.id);
      const vendorId = existing?.vendorId ?? str(c.shopId ?? payload["vendorId"], allVendors[0]?.id ?? "");
      if (!allVendors.some((v) => v.id === vendorId)) throw new Error("Select a valid business.");
      const catRaw = str(payload["category"], existing?.category ?? "Ethiopian");
      const category: Category = isCategory(catRaw) ? catRaw : "Ethiopian";
      const pubRaw = str(payload["publicationStatus"], existing?.publicationStatus ?? "published");
      const publicationStatus = isPubStatus(pubRaw) ? pubRaw : "published";
      const availRaw = str(payload["availabilityState"], existing?.availabilityState ?? "available");
      const availabilityState = isAvailState(availRaw) ? availRaw : "available";
      const origPrice = num(payload["originalPrice"], 0);
      const parseVariants = (raw: string) =>
        raw.split(",").map((chunk) => chunk.trim()).filter(Boolean).map((chunk, idx) => {
          const [vName = "", vAdj = "0", vSku = ""] = chunk.split(":");
          return { id: `var-${idx}-${vName.trim()}`, name: vName.trim(), priceAdjustment: Number(vAdj) || 0, ...(vSku.trim() ? { sku: vSku.trim() } : {}), available: true };
        }).filter((v) => v.name.length > 0);

      if (existing) {
        if (existing.price !== price) {
          existing.priceHistory = [
            { id: createId("prh"), previousPrice: existing.price, newPrice: price, actor: account.name, timestamp: now },
            ...(existing.priceHistory ?? []),
          ].slice(0, 25);
        }
        existing.name = name;
        existing.price = price;
        existing.category = category;
        existing.description = str(c.message, existing.description);
        if (str(payload["shortDescription"])) existing.shortDescription = str(payload["shortDescription"]);
        if (str(payload["sku"])) existing.sku = str(payload["sku"]);
        if (str(payload["image"])) existing.image = str(payload["image"]);
        if (origPrice > price) existing.originalPrice = origPrice;
        else delete existing.originalPrice;
        if (str(payload["discountStart"])) existing.discountStart = str(payload["discountStart"]);
        if (str(payload["discountEnd"])) existing.discountEnd = str(payload["discountEnd"]);
        existing.publicationStatus = publicationStatus;
        existing.published = publicationStatus === "published";
        existing.availabilityState = availabilityState;
        existing.available = availabilityState === "available";
        existing.featured = bool(payload["featured"], Boolean(existing.featured));
        existing.prepMinutes = num(payload["prepMinutes"], existing.prepMinutes ?? 20);
        existing.servingSize = str(payload["servingSize"], existing.servingSize ?? "");
        existing.tags = str(payload["tags"]).split(",").map((t) => t.trim()).filter(Boolean);
        existing.allergens = str(payload["allergens"]).split(",").map((t) => t.trim()).filter(Boolean);
        if (str(payload["gallery"])) existing.gallery = str(payload["gallery"]).split(",").map((t) => t.trim()).filter(Boolean);
        if (typeof payload["variants"] === "string") existing.variantItems = parseVariants(payload["variants"]);
        existing.updatedAt = now;
        existing.editHistory = [{ id: createId("ph"), actor: account.name, summary: `Edited (${price} ETB, ${publicationStatus})`, timestamp: now }, ...(existing.editHistory ?? [])].slice(0, 25);
        pushLog(d, account, `${account.name}: edited product · ${name}`, existing.id, `${price} ETB · ${publicationStatus}`);
        message = syncedWithBackend
          ? `Product "${name}" updated · synced with backend`
          : `Product "${name}" updated (demo)`;
      } else {
        const id = serverProductId ?? createId("prod");
        const created = makeProductRecord(id, name, vendorId, category, price, str(c.message), str(payload["image"]), now, account.name, {
          ...(str(payload["sku"]) ? { sku: str(payload["sku"]) } : {}),
          ...(str(payload["shortDescription"]) ? { shortDescription: str(payload["shortDescription"]) } : {}),
          ...(origPrice > price ? { originalPrice: origPrice } : {}),
          publicationStatus,
          availabilityState,
          featured: bool(payload["featured"], false),
          prepMinutes: num(payload["prepMinutes"], 20),
          tags: str(payload["tags"]).split(",").map((t) => t.trim()).filter(Boolean),
          allergens: str(payload["allergens"]).split(",").map((t) => t.trim()).filter(Boolean),
          ...(typeof payload["variants"] === "string" && payload["variants"].trim() ? { variantItems: parseVariants(payload["variants"]) } : {}),
        });
        s.products.unshift(created);
        pushLog(d, account, `${account.name}: created product · ${name}`, id, `${price} ETB`);
        message = syncedWithBackend
          ? `Product "${name}" created · synced with backend`
          : `Product "${name}" created locally (demo)`;
      }
    } else if (mode === "duplicate") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      const id = createId("prod");
      const copy: Product = {
        ...p,
        id,
        name: `${p.name} (Copy)`,
        publicationStatus: "draft",
        published: false,
        sold: 0,
        updatedAt: now,
        editHistory: [{ id: createId("ph"), actor: account.name, summary: `Duplicated from ${p.id}`, timestamp: now }],
      };
      s.products.unshift(copy);
      pushLog(d, account, `${account.name}: duplicated product · ${p.name}`, id);
      message = `Duplicated "${p.name}" as draft (demo)`;
    } else if (mode === "archive" || mode === "restore") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      if (mode === "archive") {
        p.publicationStatus = "archived";
        p.published = false;
        p.available = false;
        p.archivedAt = now;
        message = `"${p.name}" archived (historical orders preserved)`;
      } else {
        p.publicationStatus = "draft";
        p.published = false;
        delete p.archivedAt;
        message = `"${p.name}" restored as draft (demo)`;
      }
      p.updatedAt = now;
      p.editHistory = [{ id: createId("ph"), actor: account.name, summary: mode === "archive" ? "Archived product" : "Restored product", timestamp: now }, ...(p.editHistory ?? [])].slice(0, 25);
      pushLog(d, account, `${account.name}: ${mode} product · ${p.name}`, p.id);
    } else if (mode === "delete" || c.action === "delete") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      const check = canPermanentlyDeleteProduct(p, allOrders);
      if (!check.allowed) throw new Error(check.reason);
      d.products = d.products.filter((item) => item.id !== p.id);
      s.products = s.products.filter((item) => item.id !== p.id);
      pushLog(d, account, `${account.name}: permanently deleted product · ${p.name}`, p.id);
      message = `"${p.name}" permanently deleted (demo)`;
    } else if (mode === "publish") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      const next = str(payload["publicationStatus"], p.publicationStatus === "published" ? "hidden" : "published");
      if (!isPubStatus(next)) throw new Error("Invalid publication status.");
      p.publicationStatus = next;
      p.published = next === "published";
      p.updatedAt = now;
      p.editHistory = [{ id: createId("ph"), actor: account.name, summary: `Publication → ${next}`, timestamp: now }, ...(p.editHistory ?? [])].slice(0, 25);
      pushLog(d, account, `${account.name}: ${next} · ${p.name}`, p.id);
      message = `"${p.name}" set to ${next} (demo)`;
    } else if (mode === "feature") {
      const p = findProduct(d, c.id);
      if (!p) throw new Error("Product not found.");
      p.featured = !p.featured;
      p.updatedAt = now;
      message = p.featured ? `"${p.name}" featured (demo)` : `"${p.name}" unfeatured (demo)`;
    } else if (mode === "branch_config") {
      const p = findProduct(d, c.id);
      const branchId = str(payload["branchId"]);
      const avail = str(payload["availability"], "available");
      if (!p || !branchId) throw new Error("Product and branch required.");
      if (avail !== "available" && avail !== "unavailable" && avail !== "out_of_stock") throw new Error("Invalid branch state.");
      const priceVal = typeof payload["price"] === "number" && payload["price"] > 0 ? payload["price"] : undefined;
      const prepVal = typeof payload["prepMinutes"] === "number" && payload["prepMinutes"] > 0 ? payload["prepMinutes"] : undefined;
      p.branchAvailability = { ...(p.branchAvailability ?? {}), [branchId]: avail };
      p.branchSettings = {
        ...(p.branchSettings ?? {}),
        [branchId]: {
          availability: avail,
          ...(priceVal !== undefined ? { price: priceVal } : {}),
          ...(prepVal !== undefined ? { prepMinutes: prepVal } : {}),
        },
      };
      p.updatedAt = now;
      p.editHistory = [{ id: createId("ph"), actor: account.name, summary: `Branch ${branchId} → ${avail}`, timestamp: now }, ...(p.editHistory ?? [])].slice(0, 25);
      pushLog(d, account, `${account.name}: branch config updated · ${p.name}`, p.id, `${branchId}: ${avail}`);
      message = `Branch settings saved for "${p.name}" (demo)`;
    } else if (mode === "bulk_update") {
      const ids = str(payload["ids"]).split(",").filter(Boolean);
      const op = str(payload["op"]);
      const targets = allProducts.filter((p) => ids.includes(p.id));
      if (!targets.length) throw new Error("Select at least one product.");
      targets.forEach((p) => {
        if (op === "availability") {
          const st = str(payload["availabilityState"]);
          if (isAvailState(st)) { p.availabilityState = st; p.available = st === "available"; }
        } else if (op === "publish") {
          const st = str(payload["publicationStatus"], "published");
          if (isPubStatus(st)) { p.publicationStatus = st; p.published = st === "published"; }
        } else if (op === "category") {
          const cat = str(payload["category"]);
          if (isCategory(cat)) p.category = cat;
        } else if (op === "price_pct") {
          const pct = num(payload["value"], 0);
          const next = Math.max(1, Math.round(p.price * (1 + pct / 100)));
          p.priceHistory = [{ id: createId("prh"), previousPrice: p.price, newPrice: next, actor: account.name, timestamp: now }, ...(p.priceHistory ?? [])].slice(0, 25);
          p.price = next;
        } else if (op === "price_fixed") {
          const delta = num(payload["value"], 0);
          const next = Math.max(1, Math.round(p.price + delta));
          p.priceHistory = [{ id: createId("prh"), previousPrice: p.price, newPrice: next, actor: account.name, timestamp: now }, ...(p.priceHistory ?? [])].slice(0, 25);
          p.price = next;
        } else if (op === "feature") {
          p.featured = bool(payload["featured"], true);
        } else if (op === "archive") {
          p.publicationStatus = "archived"; p.published = false; p.available = false; p.archivedAt = now;
        } else if (op === "branch") {
          const branchId = str(payload["branchId"]);
          const avail = str(payload["availabilityState"], "available");
          if (branchId && (avail === "available" || avail === "unavailable" || avail === "out_of_stock")) {
            p.branchAvailability = { ...(p.branchAvailability ?? {}), [branchId]: avail };
            p.branchSettings = { ...(p.branchSettings ?? {}), [branchId]: { ...(p.branchSettings?.[branchId]), availability: avail } };
          }
        }
        p.updatedAt = now;
      });
      pushLog(d, account, `${account.name}: bulk ${op} (${targets.length} products)`, "catalog");
      message = `Updated ${targets.length} product(s) locally (demo)`;
    } else if (mode === "bulk_import") {
      const rowsJson = str(payload["rows"]);
      const parsed: unknown = JSON.parse(rowsJson || "[]");
      if (!Array.isArray(parsed) || !parsed.length) throw new Error("No valid rows to import.");
      let count = 0;
      for (const raw of parsed) {
        if (typeof raw !== "object" || raw === null) continue;
        const r = raw;
        const name = "name" in r ? str(r.name) : "";
        const businessId = "businessId" in r ? str(r.businessId) : "";
        const cat = "category" in r ? str(r.category) : "Ethiopian";
        const price = "price" in r ? Number(r.price) : 0;
        const sku = "sku" in r ? str(r.sku) : "";
        const description = "description" in r ? str(r.description) : "";
        if (name.length < 2 || !allVendors.some((v) => v.id === businessId) || !Number.isFinite(price) || price <= 0) continue;
        s.products.unshift(makeProductRecord(createId("prod"), name, businessId, isCategory(cat) ? cat : "Ethiopian", price, description, "", now, account.name, { ...(sku ? { sku } : {}), publicationStatus: "draft" }));
        count++;
      }
      pushLog(d, account, `${account.name}: bulk imported ${count} product(s)`, "catalog");
      message = `Imported ${count} draft product(s) locally (demo)`;
    } else if (mode === "menu_save") {
      if (!isAdmin) throw new Error("Only Super Admins can manage menus.");
      const menus = [...getEffectiveMenus(s.menus, allVendors, allProducts)];
      const id = str(payload["menuId"]) || createId("menu");
      const name = str(c.name);
      const scope: "global" | "business" = str(payload["scope"]) === "business" ? "business" : "global";
      const businessId = scope === "business" ? str(payload["businessId"], allVendors[0]?.id ?? "") : "";
      if (name.length < 2) throw new Error("Menu name is required.");
      const statusRaw = str(payload["status"], "published");
      const status: "draft" | "published" | "hidden" =
        statusRaw === "draft" || statusRaw === "published" || statusRaw === "hidden" ? statusRaw : "published";
      const existing = menus.find((m) => m.id === id);
      const branchIds = str(payload["branchIds"]).split(",").filter(Boolean);
      const assignedIds = str(payload["productIds"]).split(",").filter(Boolean);
      const categories =
        assignedIds.length > 0
          ? [{ id: createId("gmc"), name: "Featured Items", order: 0, productIds: assignedIds }]
          : existing?.categories ?? [];
      const updated = existing
        ? { ...existing, name, scope, ...(businessId ? { businessId } : {}), status, schedule: str(payload["schedule"], existing.schedule ?? ""), branchIds: branchIds.length ? branchIds : existing.branchIds, categories, updatedAt: now }
        : { id, name, scope, ...(businessId ? { businessId } : {}), status, schedule: str(payload["schedule"]), branchIds, categories, updatedAt: now, demo: true };
      s.menus = existing ? menus.map((m) => (m.id === id ? updated : m)) : [updated, ...menus];
      pushLog(d, account, `${account.name}: saved ${scope} menu · ${name}`, id);
      message = `${scope === "global" ? "Global" : "Business"} menu "${name}" saved (demo)`;
    } else if (mode === "menu_delete") {
      const menus = getEffectiveMenus(s.menus, allVendors, allProducts);
      s.menus = menus.filter((m) => m.id !== c.id);
      message = "Menu removed locally (demo)";
    } else if (mode === "menu_duplicate") {
      const menus = getEffectiveMenus(s.menus, allVendors, allProducts);
      const target = menus.find((m) => m.id === c.id);
      if (!target) throw new Error("Menu not found.");
      s.menus = [{ ...target, id: createId("menu"), name: `${target.name} (Copy)`, status: "draft", updatedAt: now }, ...menus];
      message = `Duplicated "${target.name}" as draft (demo)`;
    } else if (mode === "collection_save") {
      const cols = [...getEffectiveCollections(s.collections, allProducts)];
      const id = str(payload["collectionId"]) || createId("col");
      const name = str(c.name);
      if (name.length < 2) throw new Error("Collection name is required.");
      const scope = str(payload["scope"]) === "business" ? "business" : "global";
      const existing = cols.find((col) => col.id === id);
      const productIds = str(payload["productIds"]).split(",").filter(Boolean);
      const colScope: "global" | "business" = scope;
      const colStatus: "active" | "hidden" = str(payload["status"]) === "hidden" ? "hidden" : "active";
      const next = {
        id,
        name,
        scope: colScope,
        description: str(c.message),
        productIds: productIds.length ? productIds : existing?.productIds ?? [],
        status: colStatus,
        updatedAt: now,
        demo: true,
      };
      s.collections = existing ? cols.map((col) => (col.id === id ? next : col)) : [next, ...cols];
      message = `Collection "${name}" saved (demo)`;
    } else if (mode === "health_dismiss") {
      const issueId = str(c.id);
      const prev = s.dismissedHealthIssues ?? [];
      if (issueId && !prev.includes(issueId)) s.dismissedHealthIssues = [...prev, issueId];
      message = "Warning dismissed locally (demo)";
    } else {
      throw new Error("Unsupported catalog action.");
    }
  });

  return { message };
}
