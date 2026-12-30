import type {
  BusinessAuditEntry,
  BusinessBranch,
  BusinessLegalDocType,
  BusinessLegalDocument,
  Vendor,
} from "@/lib/catalog";
import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, AppData } from "../types";
import type { Command } from "./actions";
import { LEGAL_DOC_CATEGORIES, getEffectiveBranches, getVerificationStatus } from "./business-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : fallback;

function isDocType(v: string): v is BusinessLegalDocType {
  return LEGAL_DOC_CATEGORIES.some((c) => c.type === v);
}

function isBranchAvailability(v: string): v is "available" | "unavailable" | "out_of_stock" {
  return v === "available" || v === "unavailable" || v === "out_of_stock";
}

function pushAudit(vendor: Vendor, entry: Omit<BusinessAuditEntry, "id" | "timestamp">) {
  const full: BusinessAuditEntry = {
    id: createId("biz-audit"),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  vendor.activityHistory = [full, ...(vendor.activityHistory ?? [])].slice(0, 120);
}

function ensureBranches(vendor: Vendor): BusinessBranch[] {
  if (vendor.branches && vendor.branches.length > 0) return vendor.branches;
  const derived = getEffectiveBranches(vendor);
  vendor.branches = derived;
  return derived;
}

function findOwnedVendor(d: AppData, shopIds: Set<string>, id: string | undefined): Vendor {
  if (!id || !shopIds.has(id)) {
    throw new Error("You can only manage your own business.");
  }
  const vendor = [...d.vendors, ...d.superAdmin.vendors].find((v) => v.id === id);
  if (!vendor) throw new Error("Business not found.");
  return vendor;
}

function makeBranchCode(vendor: Vendor, count: number): string {
  const prefix = vendor.initials.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 3) || "GB";
  return `${prefix}-${String(count + 1).padStart(2, "0")}`;
}

const RESTRICTED_OWNER_ACTIONS = new Set([
  "status",
  "toggle_suspend",
  "commission",
  "verify",
  "approve",
  "reject",
  "doc_review",
  "owner_status",
]);

/**
 * Handles Business Owner (single-owner multi-branch) mutations on their own business only.
 * Enforces confirmed Task 16 rules:
 *  - Both direct creation (when eligible) and approval requests for branches.
 *  - Unapproved/pending/rejected branches cannot become open/operational.
 *  - Restricted legal identity & location changes require Gebeta admin approval.
 *  - Owners cannot self-approve verification, change global commission, or alter global catalog.
 */
export function handleBusinessOwnerCommand(
  account: Account,
  shopIds: Set<string>,
  c: Command,
): { message: string } {
  const mode = c.value ?? "open";
  if (RESTRICTED_OWNER_ACTIONS.has(mode)) {
    throw new Error("Only Gebeta administrators can perform this restricted action.");
  }

  const payload = c.payload ?? {};
  const now = new Date().toISOString();
  let message = "Business updated locally (demo)";

  updateAppData((d) => {
    const v = findOwnedVendor(d, shopIds, c.id);

    // 1. Simple storefront open/close toggle (existing behavior preserved)
    if (mode === "open") {
      if (v.status === "suspended" || v.status === "closed" || v.status === "rejected") {
        throw new Error("Suspended or closed businesses cannot reopen without Gebeta approval.");
      }
      if (v.isOpen === false && getVerificationStatus(v) !== "approved") {
        throw new Error("Business must be verified by Gebeta before accepting orders.");
      }
      const nextOpen = v.isOpen === false;
      v.isOpen = nextOpen;
      v.operationalStatus = nextOpen ? "open" : "closed";
      pushAudit(v, {
        section: "Operations",
        action: nextOpen ? "Storefront reopened" : "Storefront temporarily closed",
        actor: account.name,
        previousValue: nextOpen ? "closed" : "open",
        newValue: nextOpen ? "open" : "closed",
        status: nextOpen ? "ok" : "warning",
      });
      message = nextOpen ? "Business is now open for orders (demo)" : "Business temporarily closed (demo)";
      return;
    }

    // 2. Permitted business profile edits (restricted legal fields rejected here!)
    if (mode === "owner_profile") {
      if (payload["name"] !== undefined || payload["registrationNumber"] !== undefined || payload["category"] !== undefined) {
        throw new Error("Legal name, category, and registration changes require a Gebeta approval request.");
      }
      const description = str(payload["description"]);
      const phone = str(payload["phone"]);
      const email = str(payload["email"]);
      const hours = str(payload["hours"]);
      const holidayNote = str(payload["holidayNote"]);
      if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        throw new Error("Enter a valid business email address.");
      }
      if (description) v.description = description;
      if (phone) v.phone = phone;
      if (email) v.email = email;
      if (hours) v.hours = hours;
      v.holidayNote = holidayNote;
      pushAudit(v, {
        section: "Profile",
        action: "Updated permitted business profile details",
        actor: account.name,
        newValue: `${hours || v.hours} · ${phone || v.phone || "—"}`,
        status: "ok",
      });
      message = "Business profile saved locally (demo)";
      return;
    }

    // 3. Submit restricted change request (legal identity, category, or branch location)
    if (mode === "owner_change_request") {
      const field = str(payload["field"]);
      const requestedValue = str(payload["requestedValue"]);
      const reason = str(payload["reason"] ?? c.message);
      if (!field || requestedValue.length < 2 || reason.length < 4) {
        throw new Error("Select the field, enter the requested change, and provide a reason.");
      }
      const branchId = str(payload["branchId"]);
      const entry: BusinessAuditEntry = {
        id: createId("chg-req"),
        section: "Approval request",
        action: `Requested ${field} change (pending Gebeta review)`,
        actor: account.name,
        ...(branchId ? { target: branchId } : {}),
        newValue: requestedValue,
        reason,
        status: "warning",
        timestamp: now,
      };
      v.verificationEvents = [entry, ...(v.verificationEvents ?? [])];
      v.activityHistory = [entry, ...(v.activityHistory ?? [])].slice(0, 120);
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${v.name}: change request for ${field} (awaiting Gebeta review)`,
        resource: "businesses",
        after: requestedValue,
        date: now,
        demo: true,
      });
      message = `Change request for ${field} submitted for Gebeta review (demo)`;
      return;
    }

    // 4. Add New Branch — supports BOTH direct creation and approval requests
    if (mode === "owner_branch_create") {
      if (v.status === "suspended" || v.status === "closed") {
        throw new Error("Cannot add branches while the business account is suspended or closed.");
      }
      const name = str(payload["name"] ?? c.name);
      const address = str(payload["address"]);
      const city = str(payload["city"], v.city ?? "Addis Ababa");
      const zone = str(payload["zone"]);
      const phone = str(payload["phone"]);
      const email = str(payload["email"]);
      const hours = str(payload["hours"], v.hours || "08:00–21:00");
      const managerName = str(payload["managerName"]);
      const creationMode: "direct" | "request" = payload["creationMode"] === "direct" ? "direct" : "request";
      const docRef = str(payload["documentRef"]);
      const lat = num(payload["lat"], Number.NaN);
      const lng = num(payload["lng"], Number.NaN);

      if (name.length < 2 || address.length < 3 || !zone || phone.length < 6) {
        throw new Error("Enter branch name, address, zone, and a valid phone number.");
      }
      if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        throw new Error("Enter a valid branch email address.");
      }

      const branches = ensureBranches(v);
      const branchId = createId("br");
      const code = makeBranchCode(v, branches.length);
      const businessVerified = getVerificationStatus(v) === "approved";
      // Confirmed rule: direct creation is allowed only when eligible; branches needing verification remain inactive until Gebeta approves.
      const requiresReview = creationMode === "request" || !businessVerified || payload["requiresVerification"] === true;

      const newBranch: BusinessBranch = {
        id: branchId,
        code,
        name,
        address,
        city,
        zone,
        phone,
        ...(email ? { email } : {}),
        ...(managerName ? { managerName } : {}),
        hours,
        prepMinutes: Math.max(5, Math.min(180, Math.round(num(payload["prepMinutes"], v.prepMinutes ?? 20)))),
        accountStatus: requiresReview ? "inactive" : "active",
        operationalStatus: requiresReview ? "closed" : "open",
        verificationStatus: requiresReview ? "pending" : "approved",
        creationMode,
        ...(Number.isFinite(lat) && Number.isFinite(lng) ? { coordinates: { lat, lng } } : {}),
        ...(docRef
          ? {
              documents: [
                {
                  id: createId("bdoc"),
                  type: "trade_license" as const,
                  label: "Branch permit / license",
                  scope: "branch" as const,
                  branchId,
                  status: "pending" as const,
                  fileName: docRef,
                  version: 1,
                  history: [
                    { version: 1, status: "pending" as const, fileName: docRef, actor: account.name, timestamp: now },
                  ],
                },
              ],
            }
          : {}),
        createdAt: now,
      };
      branches.push(newBranch);
      pushAudit(v, {
        section: "Branches",
        action: creationMode === "direct" && !requiresReview ? "Created active branch directly" : "Submitted new branch for Gebeta verification",
        actor: account.name,
        target: name,
        newValue: `${code} · ${zone} (${requiresReview ? "pending verification" : "approved"})`,
        status: requiresReview ? "warning" : "ok",
      });
      message = requiresReview
        ? `Branch "${name}" (${code}) submitted — inactive until Gebeta approves (demo)`
        : `Branch "${name}" (${code}) created and active (demo)`;
      return;
    }

    // 5. Branch operations (update info, toggle open/close, resubmit rejected, product availability/price override)
    if (mode === "owner_branch_update" || mode === "owner_branch_toggle" || mode === "owner_branch_resubmit") {
      const branchId = str(payload["branchId"]);
      const branches = ensureBranches(v);
      const branch = branches.find((b) => b.id === branchId);
      if (!branch) throw new Error("Branch not found under your business.");

      if (mode === "owner_branch_update") {
        if (payload["address"] !== undefined || payload["zone"] !== undefined) {
          throw new Error("Branch address and zone changes require a Gebeta location approval request.");
        }
        const phone = str(payload["phone"]);
        const email = str(payload["email"]);
        const hours = str(payload["hours"]);
        const managerName = str(payload["managerName"]);
        const holidaySchedule = str(payload["holidaySchedule"]);
        if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid branch email address.");
        if (phone) branch.phone = phone;
        if (payload["email"] !== undefined) branch.email = email;
        if (hours) branch.hours = hours;
        if (payload["managerName"] !== undefined) branch.managerName = managerName;
        if (payload["holidaySchedule"] !== undefined) branch.holidaySchedule = holidaySchedule;
        if (payload["prepMinutes"] !== undefined) {
          branch.prepMinutes = Math.max(5, Math.min(180, Math.round(num(payload["prepMinutes"], branch.prepMinutes ?? 20))));
        }
        pushAudit(v, {
          section: "Branches",
          action: "Updated branch details & hours",
          actor: account.name,
          target: branch.name,
          newValue: `${branch.hours} · ${branch.phone}`,
          status: "ok",
        });
        message = `Branch "${branch.name}" updated locally (demo)`;
        return;
      }

      if (mode === "owner_branch_toggle") {
        const opening = branch.operationalStatus !== "open";
        if (opening) {
          if (v.status === "suspended" || v.status === "closed") {
            throw new Error("Cannot open a branch while the business account is suspended or closed.");
          }
          if (branch.verificationStatus !== "approved" && branch.verificationStatus !== undefined) {
            throw new Error("Unapproved or pending branches cannot open until Gebeta completes verification.");
          }
          if (branch.accountStatus !== "active") {
            throw new Error("Inactive branches require Gebeta activation before opening.");
          }
        }
        const reason = str(payload["reason"] ?? c.message);
        const prev = branch.operationalStatus;
        branch.operationalStatus = opening ? "open" : "closed";
        if (!opening && reason) branch.temporaryClosureReason = reason;
        else delete branch.temporaryClosureReason;
        pushAudit(v, {
          section: "Branches",
          action: opening ? "Branch reopened" : "Branch temporarily closed",
          actor: account.name,
          target: branch.name,
          previousValue: prev,
          newValue: branch.operationalStatus,
          ...(reason ? { reason } : {}),
          status: opening ? "ok" : "warning",
        });
        message = `Branch "${branch.name}" is now ${branch.operationalStatus} (demo)`;
        return;
      }

      // Resubmit rejected branch
      if (branch.verificationStatus !== "rejected") {
        throw new Error("Only rejected branches can be resubmitted for review.");
      }
      const note = str(payload["note"] ?? c.message);
      if (note.length < 3) throw new Error("Explain what you updated before resubmitting.");
      branch.verificationStatus = "pending";
      branch.accountStatus = "inactive";
      branch.operationalStatus = "closed";
      delete branch.rejectionReason;
      pushAudit(v, {
        section: "Branches",
        action: "Resubmitted rejected branch for verification",
        actor: account.name,
        target: branch.name,
        reason: note,
        status: "warning",
      });
      message = `Branch "${branch.name}" resubmitted for Gebeta review (demo)`;
      return;
    }

    // 6. Branch-specific product availability & permitted price override (no global catalog mutation!)
    if (mode === "owner_branch_product") {
      const branchId = str(payload["branchId"]);
      const productId = str(payload["productId"]);
      const branch = ensureBranches(v).find((b) => b.id === branchId);
      if (!branch) throw new Error("Branch not found under your business.");
      const product = [...d.products, ...d.superAdmin.products].find((p) => p.id === productId && p.vendorId === v.id);
      if (!product) throw new Error("Product is not assigned to your business.");
      const rawAvail = str(payload["availability"], "available");
      if (!isBranchAvailability(rawAvail)) throw new Error("Select a valid availability status.");
      const nextSettings = { ...(product.branchSettings ?? {}) };
      const existing = nextSettings[branchId] ?? { availability: "available" as const };
      const clearPrice = payload["clearPrice"] === true;
      const priceInput = payload["price"];
      const hasNewPrice = priceInput !== undefined && priceInput !== "" && Number.isFinite(Number(priceInput));
      if (hasNewPrice && Number(priceInput) <= 0) {
        throw new Error("Branch override price must be greater than 0 ETB.");
      }
      const updated = {
        ...existing,
        availability: rawAvail,
        ...(hasNewPrice ? { price: Math.round(Number(priceInput) * 100) / 100 } : {}),
      };
      if (clearPrice) delete updated.price;
      nextSettings[branchId] = updated;
      product.branchSettings = nextSettings;
      product.branchAvailability = { ...(product.branchAvailability ?? {}), [branchId]: rawAvail };
      pushAudit(v, {
        section: "Menu",
        action: `Updated branch product availability (${product.name})`,
        actor: account.name,
        target: branch.name,
        newValue: `${rawAvail}${updated.price !== undefined ? ` · ${updated.price} ETB override` : ""}`,
        status: "ok",
      });
      message = `${product.name} updated for ${branch.name} (global catalog unchanged · demo)`;
      return;
    }

    // 7. Submit / resubmit business document (always enters pending review — never self-approved!)
    if (mode === "owner_doc_submit") {
      const docTypeRaw = str(payload["docType"]);
      if (!isDocType(docTypeRaw)) throw new Error("Select a valid document category.");
      const fileName = str(payload["fileName"]);
      if (fileName.length < 3) throw new Error("Provide a document file name or reference.");
      const expiresAt = str(payload["expiresAt"]);
      const note = str(payload["note"]);
      const label = LEGAL_DOC_CATEGORIES.find((cat) => cat.type === docTypeRaw)?.label ?? docTypeRaw;
      const docs: BusinessLegalDocument[] = [...(v.legalDocuments ?? [])];
      const existing = docs.find((doc) => doc.type === docTypeRaw);
      if (existing) {
        const nextVersion = (existing.version ?? 1) + 1;
        existing.version = nextVersion;
        existing.fileName = fileName;
        existing.status = "pending";
        if (expiresAt) existing.expiryDate = expiresAt;
        delete existing.rejectionReason;
        existing.history = [
          { version: nextVersion, status: "pending", fileName, ...(note ? { note } : {}), actor: account.name, timestamp: now },
          ...(existing.history ?? []),
        ];
      } else {
        docs.push({
          id: createId("doc"),
          type: docTypeRaw,
          label,
          scope: "business",
          status: "pending",
          fileName,
          ...(expiresAt ? { expiryDate: expiresAt } : {}),
          version: 1,
          history: [{ version: 1, status: "pending", fileName, ...(note ? { note } : {}), actor: account.name, timestamp: now }],
        });
      }
      v.legalDocuments = docs;
      pushAudit(v, {
        section: "Documents",
        action: `Submitted ${label} for Gebeta verification`,
        actor: account.name,
        newValue: `${fileName} (pending review)`,
        status: "warning",
      });
      message = `${label} submitted for Gebeta review (demo — no file uploaded to server)`;
      return;
    }

    throw new Error("Unsupported business action.");
  });

  return { message };
}
