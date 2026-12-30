import type {
  BusinessAuditEntry,
  BusinessLegalDocType,
  BusinessOperationalStatus,
  Category,
  Product,
  Vendor,
} from "@/lib/catalog";
import { createId } from "../storage";
import type { Account, AppData } from "../types";
import { LEGAL_DOC_CATEGORIES, getEffectiveBranches, getEffectiveLegalDocuments } from "./business-rules";

function isDocType(v: string): v is BusinessLegalDocType {
  return LEGAL_DOC_CATEGORIES.some((c) => c.type === v);
}

function isDocStatus(v: string): v is "verified" | "pending" | "rejected" | "expired" | "missing" {
  return (
    v === "verified" ||
    v === "pending" ||
    v === "rejected" ||
    v === "expired" ||
    v === "missing"
  );
}

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

function isProductAvailability(
  v: string,
): v is "available" | "unavailable" | "temporarily_unavailable" | "out_of_stock" {
  return (
    v === "available" ||
    v === "unavailable" ||
    v === "temporarily_unavailable" ||
    v === "out_of_stock"
  );
}

function isCategory(v: string): v is Category {
  return (
    v === "Juices" ||
    v === "Coffee" ||
    v === "Burgers" ||
    v === "Pizza" ||
    v === "Ethiopian" ||
    v === "Fasting" ||
    v === "Bakery" ||
    v === "Desserts" ||
    v === "Groceries" ||
    v === "Drinks"
  );
}

export function handleBusinessCatalogSubcommand(
  d: AppData,
  v: Vendor,
  account: Account,
  value: string,
  nameArg: string | undefined,
  amountArg: number | undefined,
  messageArg: string | undefined,
  payload: Record<string, string | number | boolean>,
  now: string,
  pushAudit: (vendor: Vendor, entry: Omit<BusinessAuditEntry, "id" | "timestamp">) => void,
): string | null {
  if (value === "product_save") {
    const prodId = str(payload["productId"]);
    const name = str(nameArg);
    const price = num(amountArg, 0);
    if (name.length < 2 || price < 1) throw new Error("Enter a product name and positive price.");
    const existing = prodId
      ? [...d.products, ...d.superAdmin.products].find((p) => p.id === prodId && p.vendorId === v.id)
      : undefined;
    const availStr = str(payload["availabilityState"], "available");
    const availabilityState = isProductAvailability(availStr) ? availStr : "available";
    const catStr = str(payload["category"], existing?.category ?? "Ethiopian");
    const category: Category = isCategory(catStr) ? catStr : "Ethiopian";
    const stock = num(payload["stock"], 0);
    const trackStock = bool(payload["trackStock"], false);
    const published = bool(payload["published"], true);
    const featured = bool(payload["featured"], false);
    const prepMinutes = num(payload["prepMinutes"], 20);
    const originalPrice = num(payload["originalPrice"], 0);
    const dietaryTags = str(payload["dietaryTags"])
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const historyEntry = {
      id: createId("ph"),
      actor: account.name,
      summary: existing ? `Updated (${price} ETB, ${availabilityState})` : `Created (${price} ETB)`,
      timestamp: now,
    };
    const variantsRaw = str(payload["variants"]);
    const addonsRaw = str(payload["addons"]);
    const parseOptions = (raw: string) =>
      raw
        .split(",")
        .map((chunk) => chunk.trim())
        .filter(Boolean)
        .map((chunk) => {
          const [optName, optPrice] = chunk.split(":");
          return { name: (optName ?? "").trim(), price: Math.max(0, Number(optPrice) || 0) };
        })
        .filter((o) => o.name.length > 0);
    const variants = variantsRaw ? parseOptions(variantsRaw) : undefined;
    const addons = addonsRaw ? parseOptions(addonsRaw) : undefined;
    if (existing) {
      existing.name = name;
      existing.price = price;
      if (str(payload["amharic"])) existing.amharic = str(payload["amharic"]);
      if (str(messageArg)) existing.description = str(messageArg);
      if (str(payload["image"])) existing.image = str(payload["image"]);
      existing.category = category;
      if (str(payload["menuCategory"])) existing.menuCategory = str(payload["menuCategory"]);
      existing.availabilityState = availabilityState;
      existing.available = availabilityState === "available";
      existing.trackStock = trackStock;
      existing.stock = stock;
      existing.published = published;
      existing.featured = featured;
      existing.prepMinutes = prepMinutes;
      if (originalPrice > price) existing.originalPrice = originalPrice;
      existing.dietaryTags = dietaryTags;
      if (variants) existing.variants = variants;
      if (addons) existing.addons = addons;
      existing.updatedAt = now;
      existing.editHistory = [historyEntry, ...(existing.editHistory ?? [])].slice(0, 25);
      pushAudit(v, { section: "Products", action: `Product edited: ${name}`, actor: account.name, newValue: `${price} ETB · ${availabilityState}`, status: "ok" });
      return `Product "${name}" updated (demo)`;
    }
    const created: Product = {
      id: createId("prod"),
      name,
      amharic: str(payload["amharic"], name),
      short: name.toUpperCase().slice(0, 10),
      ingredient: str(payload["ingredient"], "Freshly prepared"),
      description: str(messageArg, `${name} from ${v.name}.`),
      price,
      ...(originalPrice > price ? { originalPrice } : {}),
      image: str(payload["image"], v.cover ?? "/assets/food-cheeseburger.webp"),
      vendorId: v.id,
      category,
      ...(str(payload["menuCategory"]) ? { menuCategory: str(payload["menuCategory"]) } : {}),
      family: "Ethiopian & fasting",
      rating: 0,
      reviews: 0,
      sold: 0,
      deliveryTime: prepMinutes,
      freeDelivery: false,
      fasting: dietaryTags.some((t) => t.toLowerCase() === "fasting"),
      isNew: true,
      available: availabilityState === "available",
      availabilityState,
      trackStock,
      stock,
      published,
      featured,
      prepMinutes,
      dietaryTags,
      tone: "avocado",
      tint: "#dcebc8",
      tintEnd: "#f3f7df",
      accent: "#6d9c45",
      ink: "dark",
      nutrition: { calories: 350, protein: 12, carbs: 40, fibre: 5 },
      sprites: [],
      sized: false,
      ...(variants ? { variants } : {}),
      ...(addons ? { addons } : {}),
      updatedAt: now,
      editHistory: [historyEntry],
    };
    d.superAdmin.products.unshift(created);
    pushAudit(v, { section: "Products", action: `Product added: ${name}`, actor: account.name, newValue: `${price} ETB · ${availabilityState}`, status: "ok" });
    return `Product "${name}" added (demo)`;
  }

  if (value === "product_availability") {
    const prod = [...d.products, ...d.superAdmin.products].find(
      (p) => p.id === str(payload["productId"]) && p.vendorId === v.id,
    );
    if (!prod) throw new Error("Product not found.");
    const next = str(payload["availabilityState"]);
    if (!isProductAvailability(next)) throw new Error("Invalid availability state.");
    prod.availabilityState = next;
    prod.available = next === "available";
    prod.updatedAt = now;
    prod.editHistory = [
      { id: createId("ph"), actor: account.name, summary: `Availability → ${next}`, timestamp: now },
      ...(prod.editHistory ?? []),
    ].slice(0, 25);
    pushAudit(v, { section: "Products", action: `Availability changed: ${prod.name}`, actor: account.name, newValue: next, status: "ok" });
    return `"${prod.name}" marked ${next.replaceAll("_", " ")} (demo)`;
  }

  if (value === "product_delete") {
    const prodId = str(payload["productId"]);
    d.products = d.products.filter((p) => p.id !== prodId);
    d.superAdmin.products = d.superAdmin.products.filter((p) => p.id !== prodId);
    pushAudit(v, { section: "Products", action: "Product deleted", actor: account.name, target: prodId, status: "danger" });
    return "Product removed locally (demo)";
  }

  if (value === "product_bulk") {
    const ids = str(payload["ids"]).split(",").filter(Boolean);
    const mode = str(payload["mode"]);
    const targets = [...d.products, ...d.superAdmin.products].filter(
      (p) => p.vendorId === v.id && ids.includes(p.id),
    );
    if (!targets.length) throw new Error("No products selected.");
    if (mode === "delete") {
      d.products = d.products.filter((p) => !(p.vendorId === v.id && ids.includes(p.id)));
      d.superAdmin.products = d.superAdmin.products.filter(
        (p) => !(p.vendorId === v.id && ids.includes(p.id)),
      );
      pushAudit(v, { section: "Products", action: "Bulk delete", actor: account.name, newValue: `${targets.length} products`, status: "danger" });
      return `Deleted ${targets.length} product(s) locally (demo)`;
    }
    targets.forEach((p) => {
      if (mode === "availability") {
        const next = str(payload["availabilityState"]);
        if (isProductAvailability(next)) {
          p.availabilityState = next;
          p.available = next === "available";
        }
      } else if (mode === "publish") {
        p.published = bool(payload["published"], true);
      } else if (mode === "category") {
        const cat = str(payload["category"]);
        if (isCategory(cat)) p.category = cat;
      } else if (mode === "price_pct") {
        const pct = num(payload["percent"], 0);
        p.price = Math.max(1, Math.round(p.price * (1 + pct / 100)));
      } else if (mode === "branch") {
        const branchId = str(payload["branchId"]);
        const state = str(payload["branchState"], "available");
        if (branchId && (state === "available" || state === "unavailable" || state === "out_of_stock")) {
          p.branchAvailability = { ...(p.branchAvailability ?? {}), [branchId]: state };
          const prevSet = p.branchSettings?.[branchId];
          p.branchSettings = { ...(p.branchSettings ?? {}), [branchId]: { ...prevSet, availability: state } };
        }
      }
      p.updatedAt = now;
      p.editHistory = [
        { id: createId("ph"), actor: account.name, summary: `Bulk ${mode} update`, timestamp: now },
        ...(p.editHistory ?? []),
      ].slice(0, 25);
    });
    pushAudit(v, { section: "Products", action: `Bulk update (${mode})`, actor: account.name, newValue: `${targets.length} products`, status: "ok" });
    return `Updated ${targets.length} product(s) locally (demo)`;
  }

  if (value === "menu_category") {
    const existing = v.menuCategories ?? [];
    const mode = str(payload["mode"], "add");
    const name = str(payload["name"]);
    if (mode === "add" && name) {
      if (!existing.includes(name)) v.menuCategories = [...existing, name];
      return `Menu category "${name}" added (demo)`;
    }
    if (mode === "remove" && name) {
      v.menuCategories = existing.filter((item) => item !== name);
      return `Menu category "${name}" removed (demo)`;
    }
    if ((mode === "up" || mode === "down") && name) {
      const idx = existing.indexOf(name);
      const swap = mode === "up" ? idx - 1 : idx + 1;
      if (idx >= 0 && swap >= 0 && swap < existing.length) {
        const copy = [...existing];
        const tmp = copy[idx]!;
        copy[idx] = copy[swap]!;
        copy[swap] = tmp;
        v.menuCategories = copy;
      }
      return "Menu category order updated (demo)";
    }
  }

  if (value === "doc_add") {
    const docType = str(payload["docType"]);
    if (!isDocType(docType)) throw new Error("Select a valid document category.");
    const label = LEGAL_DOC_CATEGORIES.find((item) => item.type === docType)?.label ?? docType;
    const docs = getEffectiveLegalDocuments(v);
    v.legalDocuments = docs.map((doc) => {
      if (doc.type !== docType) return doc;
      const version = (doc.version ?? 1) + 1;
      const fileName = str(payload["fileName"], `${docType}-v${version}.pdf`);
      return {
        ...doc,
        reference: str(payload["reference"], doc.reference ?? ""),
        fileName,
        ...(str(payload["issueDate"]) ? { issueDate: str(payload["issueDate"]) } : {}),
        ...(str(payload["expiryDate"]) ? { expiryDate: str(payload["expiryDate"]) } : {}),
        status: "pending",
        version,
        history: [
          {
            version,
            status: "pending",
            fileName,
            note: str(messageArg, "New version uploaded (demo)"),
            actor: account.name,
            timestamp: now,
          },
          ...(doc.history ?? []),
        ],
      };
    });
    pushAudit(v, { section: "Verification", action: `Document uploaded: ${label}`, actor: account.name, newValue: str(payload["fileName"], "demo-file"), status: "ok" });
    return `${label} version recorded locally (demo)`;
  }

  if (value === "doc_review") {
    const docType = str(payload["docType"]);
    const nextStatus = str(payload["status"]);
    if (!isDocType(docType) || !isDocStatus(nextStatus)) throw new Error("Invalid document review input.");
    const reason = str(messageArg ?? payload["reason"]);
    if (nextStatus === "rejected" && !reason) throw new Error("Enter a rejection reason.");
    const docs = getEffectiveLegalDocuments(v);
    let label: string = docType;
    v.legalDocuments = docs.map((doc) => {
      if (doc.type !== docType) return doc;
      label = doc.label;
      return {
        ...doc,
        status: nextStatus,
        ...(nextStatus === "rejected" ? { rejectionReason: reason } : {}),
        reviewer: account.name,
        reviewedAt: now,
        history: [
          {
            version: doc.version,
            status: nextStatus,
            ...(doc.fileName ? { fileName: doc.fileName } : {}),
            ...(reason ? { note: reason } : {}),
            actor: account.name,
            timestamp: now,
          },
          ...(doc.history ?? []),
        ],
      };
    });
    pushAudit(v, {
      section: "Verification",
      action: `Document ${nextStatus}: ${label}`,
      actor: account.name,
      newValue: nextStatus,
      ...(reason ? { reason } : {}),
      status: nextStatus === "verified" ? "ok" : nextStatus === "rejected" ? "danger" : "warning",
    });
    return `${label} marked ${nextStatus} (demo)`;
  }

  if (value === "branch_save") {
    const branchId = str(payload["branchId"]);
    const name = str(nameArg);
    if (name.length < 2) throw new Error("Enter a branch name.");
    const current = getEffectiveBranches(v);
    const exists = branchId ? current.find((b) => b.id === branchId) : undefined;
    const opStr = str(payload["operationalStatus"], exists?.operationalStatus ?? "closed");
    const operationalStatus: BusinessOperationalStatus =
      opStr === "open" || opStr === "closed" || opStr === "unavailable" ? opStr : "closed";
    if (exists) {
      v.branches = current.map((b) =>
        b.id !== branchId
          ? b
          : {
              ...b,
              name,
              address: str(payload["address"], b.address),
              city: str(payload["city"], b.city),
              zone: str(payload["zone"], b.zone),
              phone: str(payload["phone"], b.phone),
              ...(str(payload["managerName"]) ? { managerName: str(payload["managerName"]) } : {}),
              hours: str(payload["hours"], b.hours),
              prepMinutes: num(payload["prepMinutes"], b.prepMinutes ?? 20),
              operationalStatus,
            },
      );
      pushAudit(v, { section: "Branches", action: `Branch updated: ${name}`, actor: account.name, newValue: operationalStatus, status: "ok" });
      return `Branch "${name}" updated (demo)`;
    }
    const created = {
      id: createId("br"),
      name,
      address: str(payload["address"], v.location),
      city: str(payload["city"], v.city ?? "Addis Ababa"),
      zone: str(payload["zone"], v.zone ?? "Bole"),
      phone: str(payload["phone"], v.phone ?? "—"),
      ...(str(payload["managerName"]) ? { managerName: str(payload["managerName"]) } : {}),
      hours: str(payload["hours"], v.hours),
      prepMinutes: num(payload["prepMinutes"], v.prepMinutes ?? 20),
      operationalStatus,
      accountStatus: "active" as const,
      verificationStatus: v.verificationStatus ?? "pending",
      createdAt: now,
    };
    v.branches = [...current, created];
    pushAudit(v, { section: "Branches", action: `Branch added: ${name}`, actor: account.name, newValue: `${created.zone} · ${operationalStatus}`, status: "ok" });
    return `Branch "${name}" added (demo)`;
  }

  if (value === "branch_status") {
    const branchId = str(payload["branchId"]);
    const current = getEffectiveBranches(v);
    const target = current.find((b) => b.id === branchId);
    if (!target) throw new Error("Branch not found.");
    const mode = str(payload["mode"], "toggle_account");
    if (mode === "operational") {
      const nextOp = str(payload["operationalStatus"], "closed");
      const op: BusinessOperationalStatus =
        nextOp === "open" || nextOp === "closed" || nextOp === "unavailable" ? nextOp : "closed";
      v.branches = current.map((b) => (b.id === branchId ? { ...b, operationalStatus: op } : b));
      pushAudit(v, { section: "Branches", action: `Branch availability: ${target.name}`, actor: account.name, newValue: op, status: op === "open" ? "ok" : "warning" });
      return `Branch "${target.name}" set to ${op} (demo)`;
    }
    const nextAcc = target.accountStatus === "active" ? "inactive" : "active";
    v.branches = current.map((b) =>
      b.id === branchId
        ? { ...b, accountStatus: nextAcc, ...(nextAcc === "inactive" ? { operationalStatus: "closed" as const } : {}) }
        : b,
    );
    pushAudit(v, { section: "Branches", action: `Branch ${nextAcc}: ${target.name}`, actor: account.name, newValue: nextAcc, status: nextAcc === "active" ? "ok" : "warning" });
    return `Branch "${target.name}" marked ${nextAcc} (demo)`;
  }

  if (value === "product_branch_availability") {
    const prod = [...d.products, ...d.superAdmin.products].find(
      (p) => p.id === str(payload["productId"]) && p.vendorId === v.id,
    );
    const branchId = str(payload["branchId"]);
    const state = str(payload["state"]);
    if (!prod || !branchId) throw new Error("Product and branch are required.");
    if (state !== "available" && state !== "unavailable" && state !== "out_of_stock") {
      throw new Error("Invalid branch availability state.");
    }
    // Only updates the specified branch — never forces other branches unavailable.
    const branchPrice = typeof payload["price"] === "number" ? payload["price"] : undefined;
    const branchStock = typeof payload["stock"] === "number" ? payload["stock"] : undefined;
    prod.branchAvailability = { ...(prod.branchAvailability ?? {}), [branchId]: state };
    prod.branchSettings = {
      ...(prod.branchSettings ?? {}),
      [branchId]: {
        availability: state,
        ...(branchPrice !== undefined ? { price: Math.max(1, branchPrice) } : {}),
        ...(branchStock !== undefined ? { stock: Math.max(0, branchStock) } : {}),
      },
    };
    prod.updatedAt = now;
    prod.editHistory = [
      { id: createId("ph"), actor: account.name, summary: `Branch ${branchId} → ${state}`, timestamp: now },
      ...(prod.editHistory ?? []),
    ].slice(0, 25);
    pushAudit(v, { section: "Branches", action: `Branch stock updated: ${prod.name}`, actor: account.name, target: branchId, newValue: state, status: "ok" });
    return `"${prod.name}" updated for selected branch only (demo)`;
  }

  return null;
}
