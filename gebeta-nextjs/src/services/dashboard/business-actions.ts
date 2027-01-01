import type {
  BusinessAccountStatus,
  BusinessAuditEntry,
  BusinessOperationalStatus,
  BusinessVerificationStatus,
  OwnerAccountStatus,
  Vendor,
} from "@/lib/catalog";
import { createId } from "../storage";
import { getAppData, updateAppData } from "../app-store";
import { gebetaApi } from "@/lib/gebeta-api";
import type { Account, AppData, Role } from "../types";
import type { Command } from "./actions";
import {
  LEGAL_DOC_CATEGORIES,
  canSetOperationalOpen,
} from "./business-rules";
import { handleBusinessCatalogSubcommand } from "./business-catalog-actions";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

function isAccountStatus(v: string): v is BusinessAccountStatus {
  return (
    v === "active" ||
    v === "pending" ||
    v === "incomplete" ||
    v === "rejected" ||
    v === "suspended" ||
    v === "closed"
  );
}

function isVerificationStatus(v: string): v is BusinessVerificationStatus {
  return v === "pending" || v === "approved" || v === "rejected" || v === "expired";
}

function isOperationalStatus(v: string): v is BusinessOperationalStatus {
  return v === "open" || v === "closed" || v === "unavailable";
}

function isOwnerStatus(v: string): v is OwnerAccountStatus {
  return (
    v === "active" ||
    v === "pending" ||
    v === "restricted" ||
    v === "suspended" ||
    v === "deactivated"
  );
}

function findVendor(d: AppData, id: string | undefined): Vendor | undefined {
  if (!id) return undefined;
  return [...d.vendors, ...d.superAdmin.vendors].find((v) => v.id === id);
}

function pushAudit(vendor: Vendor, entry: Omit<BusinessAuditEntry, "id" | "timestamp">) {
  const full: BusinessAuditEntry = {
    id: createId("biz-audit"),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  vendor.activityHistory = [full, ...(vendor.activityHistory ?? [])].slice(0, 120);
}

function pushGlobalLog(d: AppData, account: Account, title: string, resource: string, after?: string) {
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

function makeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "GB").slice(0, 2);
}

export async function handleBusinessCommand(account: Account, role: Role, c: Command): Promise<{ message: string }> {
  const isAdmin = role === "super_admin";
  const now = new Date().toISOString();
  const payload = c.payload ?? {};

  // 1. Application review (fixes previous "Business not found." bug)
  if (c.action === "review") {
    if (!isAdmin) throw new Error("Only Super Admins can review business applications.");
    const decision = c.value ?? "approve";
    const snapshot = getAppData();
    const targetApp = [...snapshot.sellerApplications, ...snapshot.superAdmin.sellerApplications].find(
      (item) => item.id === c.id,
    );
    const isDemoApp =
      !targetApp ||
      snapshot.superAdmin.sellerApplications.some((item) => item.id === targetApp.id) ||
      Boolean((targetApp as { demo?: boolean }).demo);
    let syncedWithBackend = false;
    if (decision === "approve" && targetApp && !isDemoApp) {
      await gebetaApi.admin.approveApplication(targetApp.id);
      syncedWithBackend = true;
    }
    let message = "Application updated (demo)";
    updateAppData((d) => {
      const app = [...d.sellerApplications, ...d.superAdmin.sellerApplications].find(
        (item) => item.id === c.id,
      );
      if (!app) throw new Error("Application not found.");
      const decision = c.value ?? "approve";
      const note = str(c.message ?? payload["note"]);
      if ((decision === "reject" || decision === "changes") && !note) {
        throw new Error("Please provide a review reason or requested changes.");
      }
      app.reviewedBy = account.name;
      app.reviewedAt = now;
      if (note) app.note = note;
      if (decision === "approve") {
        app.status = "approved";
        if (!app.vendorId) {
          const vendorId = createId("biz");
          const created: Vendor = {
            id: vendorId,
            name: app.business,
            initials: makeInitials(app.business),
            cover: "/assets/store-habesha.webp",
            category: app.type || "Ethiopian & fasting",
            rating: 5.0,
            reviews: 0,
            followers: "0",
            deliveryTime: "25–35 min",
            hours: "08:00–21:00",
            location: app.location || "Addis Ababa",
            city: "Addis Ababa",
            badge: "New store",
            tone: "green",
            description: `${app.business} registered via seller application approval (demo).`,
            status: "active",
            verificationStatus: "approved",
            operationalStatus: "open",
            storefrontVisible: true,
            isOpen: true,
            verified: true,
            commissionRate: d.platformSettings.commission,
            createdAt: now,
            lastReviewedAt: now,
            lastReviewedBy: account.name,
            ownerInfo: {
              name: app.contact,
              email: app.email || `${app.id}@example.demo`,
              phone: app.phone,
              accountStatus: "active",
              emailVerified: false,
              phoneVerified: true,
              identityVerified: true,
              identityDocStatus: "verified",
              createdAt: app.createdAt,
            },
          };
          pushAudit(created, {
            section: "Verification",
            action: "Created from approved application",
            actor: account.name,
            newValue: "Active · Verified",
            ...(note ? { reason: note } : {}),
            status: "ok",
          });
          d.superAdmin.vendors.unshift(created);
          app.vendorId = vendorId;
        }
        message = syncedWithBackend
          ? "Application approved and business added · synced with backend"
          : "Application approved and business added (demo)";
      } else if (decision === "changes") {
        app.status = "changes_requested";
        message = "Changes requested for application (demo)";
      } else {
        app.status = "rejected";
        message = "Application rejected (demo)";
      }
      pushGlobalLog(d, account, `${account.name}: reviewed application · ${app.business}`, app.id, app.status);
    });
    return { message };
  }

  // 2. Add new business wizard
  if (c.action === "create") {
    if (!isAdmin) throw new Error("Only Super Admins can register new businesses.");
    const name = str(c.name);
    if (name.length < 2) throw new Error("Enter a valid business name.");
    const category = str(payload["category"], "Ethiopian & fasting");
    const location = str(payload["location"], "Addis Ababa");
    const ownerName = str(payload["ownerName"]);
    const ownerEmail = str(payload["ownerEmail"]);
    const ownerPhone = str(payload["ownerPhone"]);
    const saveDraft = bool(payload["saveDraft"], false);
    if (!saveDraft && (!ownerName || !ownerPhone)) {
      throw new Error("Owner name and phone are required.");
    }
    const id = createId("biz");
    const branchName = str(payload["branchName"], `${name} — Main Branch`);
    const branchAddress = str(payload["branchAddress"], str(payload["address"], location));
    const branchZone = str(payload["zone"], "Bole");
    const branchPhone = str(payload["branchPhone"], str(payload["phone"], ownerPhone));
    const hours = str(payload["hours"], "08:00–21:00");
    const prepMinutes = Math.max(5, num(payload["prepMinutes"], 20));
    updateAppData((d) => {
      const globalRate = d.platformSettings.commission;
      // Direct registration never bypasses legal verification checks.
      const created: Vendor = {
        id,
        name,
        initials: makeInitials(name),
        cover: str(payload["cover"], "/assets/store-habesha.webp"),
        category,
        cuisineType: str(payload["cuisineType"]),
        registrationNumber: str(payload["registrationNumber"], `REG-${Math.floor(10000 + Math.random() * 89999)}`),
        rating: 0,
        reviews: 0,
        followers: "0",
        deliveryTime: str(payload["deliveryTime"], "25–35 min"),
        hours,
        operatingDays: str(payload["operatingDays"], "Mon,Tue,Wed,Thu,Fri,Sat,Sun")
          .split(",")
          .filter(Boolean),
        location,
        city: str(payload["city"], "Addis Ababa"),
        subCity: str(payload["subCity"]),
        address: str(payload["address"], location),
        zone: branchZone,
        phone: str(payload["phone"], ownerPhone),
        email: str(payload["email"], ownerEmail),
        minOrderAmount: Math.max(0, num(payload["minOrderAmount"], 100)),
        prepMinutes,
        autoAccept: bool(payload["autoAccept"], false),
        badge: "New store",
        tone: "plum",
        description: str(c.message, `${name} on Gebeta Marketplace (demo).`),
        status: saveDraft ? "incomplete" : "pending",
        verificationStatus: "pending",
        operationalStatus: "closed",
        storefrontVisible: false,
        isOpen: false,
        verified: false,
        commissionRate: globalRate,
        createdAt: now,
        branches: [
          {
            id: createId("br"),
            name: branchName,
            address: branchAddress,
            city: str(payload["city"], "Addis Ababa"),
            zone: branchZone,
            phone: branchPhone || "—",
            hours,
            prepMinutes,
            operationalStatus: "closed",
            accountStatus: "active",
            verificationStatus: "pending",
            createdAt: now,
          },
        ],
        ownerInfo: {
          name: ownerName || "Draft owner",
          email: ownerEmail || `${id}@example.demo`,
          phone: ownerPhone || "—",
          accountStatus: saveDraft ? "pending" : "active",
          emailVerified: false,
          phoneVerified: false,
          identityVerified: false,
          identityDocStatus: "pending",
          createdAt: now,
        },
        legalDocuments: LEGAL_DOC_CATEGORIES.map(({ type, label }) => ({
          id: createId("doc"),
          type,
          label,
          status: "pending",
          version: 1,
          history: [],
        })),
      };
      pushAudit(created, {
        section: "Directory",
        action: saveDraft ? "Business draft saved" : "Business registered (pending verification)",
        actor: account.name,
        newValue: `${created.status} · global ${globalRate}% commission · 1 branch`,
        status: "ok",
      });
      d.superAdmin.vendors.unshift(created);
      pushGlobalLog(d, account, `${account.name}: ${saveDraft ? "saved draft" : "registered business"} · ${name}`, id, created.status);
    });
    return {
      message: saveDraft
        ? `Draft "${name}" saved locally (incomplete)`
        : `Business "${name}" registered pending verification (demo)`,
    };
  }

  // 3. All remaining operations target an existing vendor.
  // For real PostgreSQL businesses (not in local demo array), persist via PATCH /api/v1/vendors/:id.
  const actionValue = c.value ?? "toggle_suspend";
  if (c.id && (actionValue === "edit_profile" || actionValue === "toggle_suspend" || actionValue === "suspend" || actionValue === "restore")) {
    try {
      const apiPayload: Parameters<typeof gebetaApi.catalog.updateVendor>[1] = {};
      if (actionValue === "edit_profile") {
        if (c.name?.trim()) apiPayload.name = c.name.trim();
        if (c.message !== undefined) apiPayload.description = c.message.trim() || null;
        if (typeof payload["cover"] === "string") apiPayload.cover = payload["cover"] || null;
        if (typeof payload["address"] === "string" || typeof payload["location"] === "string") {
          apiPayload.address = str(payload["address"]) || str(payload["location"]) || null;
        }
        if (typeof payload["prepMinutes"] === "number" && Number.isFinite(payload["prepMinutes"]) && payload["prepMinutes"] >= 1) {
          apiPayload.deliveryMinutes = Math.round(payload["prepMinutes"]);
        }
      } else if (actionValue === "suspend") {
        apiPayload.status = "suspended";
      } else if (actionValue === "restore") {
        apiPayload.status = "active";
      } else if (actionValue === "toggle_suspend") {
        const current = payload["status"];
        apiPayload.status = current === "suspended" ? "active" : "suspended";
      }

      if (Object.keys(apiPayload).length > 0) {
        const { business } = await gebetaApi.catalog.updateVendor(c.id, apiPayload);
        updateAppData((d) => {
          const v = findVendor(d, c.id);
          if (v) {
            if (business.name) v.name = business.name;
            if (business.description !== undefined) v.description = business.description ?? "";
            if (business.cover !== undefined && business.cover) v.cover = business.cover;
            if (business.address !== undefined && business.address) v.address = business.address;
            if (business.status === "suspended") v.status = "suspended";
            else if (business.status === "active") v.status = "active";
          }
        });
        return {
          message:
            actionValue === "edit_profile"
              ? `Saved changes for "${business.name}"`
              : `Business "${business.name}" status updated to ${business.status}`,
        };
      }
    } catch (apiErr) {
      // Fall through to local demo update only if it is a real demo vendor
      const errMsg = apiErr instanceof Error ? apiErr.message : "";
      if (!errMsg.toLowerCase().includes("not found")) {
        throw apiErr;
      }
    }
  }

  let message = "Business updated locally (demo)";
  updateAppData((d) => {
    const v = findVendor(d, c.id);
    if (!v) throw new Error("Business not found.");
    const value = c.value ?? "toggle_suspend";

    if (value === "open" || value === "operational") {
      const requestedOp = str(payload["operationalStatus"]);
      const target: BusinessOperationalStatus =
        value === "operational" && isOperationalStatus(requestedOp)
          ? requestedOp
          : v.isOpen === false || v.operationalStatus !== "open"
            ? "open"
            : "closed";
      if (target === "open") {
        const guard = canSetOperationalOpen(v);
        if (!guard.allowed) throw new Error(guard.reason);
      }
      const prev = v.operationalStatus ?? (v.isOpen === false ? "closed" : "open");
      v.operationalStatus = target;
      v.isOpen = target === "open";
      const closureReason = str(c.message ?? payload["reason"]);
      if (target === "closed" || target === "unavailable") {
        if (closureReason) v.temporaryClosureReason = closureReason;
      } else {
        delete v.temporaryClosureReason;
      }
      pushAudit(v, {
        section: "Operations",
        action: "Operational availability changed",
        actor: account.name,
        previousValue: prev,
        newValue: target,
        ...(closureReason ? { reason: closureReason } : {}),
        status: target === "open" ? "ok" : "warning",
      });
      message = `Operational status set to ${target} (demo)`;
    } else if (value === "commission") {
      // Confirmed architecture decision: single global platform commission rate.
      throw new Error(
        "Gebeta uses one global platform commission rate. Update it in Platform Settings instead of per business.",
      );
    } else if (value === "status" || value === "toggle_suspend") {
      if (!isAdmin) throw new Error("Only Super Admins can change business account status.");
      const requested = str(payload["status"]);
      const nextStatus: BusinessAccountStatus =
        value === "status" && isAccountStatus(requested)
          ? requested
          : v.status === "suspended"
            ? "active"
            : "suspended";
      const reason = str(c.message ?? payload["reason"]);
      if (
        (nextStatus === "suspended" || nextStatus === "closed" || nextStatus === "rejected") &&
        !reason &&
        value === "status"
      ) {
        throw new Error("A reason is required for suspending, closing, or rejecting a business.");
      }
      const prev = v.status ?? "active";
      v.status = nextStatus;
      if (nextStatus === "suspended" || nextStatus === "closed" || nextStatus === "rejected") {
        v.isOpen = false;
        v.operationalStatus = "closed";
        v.storefrontVisible = false;
      }
      pushAudit(v, {
        section: "Account",
        action: "Business account status changed",
        actor: account.name,
        previousValue: prev,
        newValue: nextStatus,
        ...(reason ? { reason } : {}),
        status: nextStatus === "active" ? "ok" : "danger",
      });
      message = `Business status set to ${nextStatus} (demo)`;
    } else if (value === "edit_profile") {
      if (c.name && c.name.trim().length >= 2) {
        v.name = c.name.trim();
        v.initials = makeInitials(v.name);
      }
      if (typeof payload["category"] === "string" && payload["category"].trim()) {
        v.category = payload["category"].trim();
      }
      if (typeof payload["cuisineType"] === "string") v.cuisineType = payload["cuisineType"].trim();
      if (typeof payload["registrationNumber"] === "string") {
        v.registrationNumber = payload["registrationNumber"].trim();
      }
      if (typeof c.message === "string" && c.message.trim()) v.description = c.message.trim();
      if (typeof payload["cover"] === "string" && payload["cover"].trim()) v.cover = payload["cover"].trim();
      if (typeof payload["location"] === "string" && payload["location"].trim()) v.location = payload["location"].trim();
      if (typeof payload["city"] === "string") v.city = payload["city"].trim();
      if (typeof payload["subCity"] === "string") v.subCity = payload["subCity"].trim();
      if (typeof payload["address"] === "string") v.address = payload["address"].trim();
      if (typeof payload["zone"] === "string") v.zone = payload["zone"].trim();
      if (typeof payload["phone"] === "string") v.phone = payload["phone"].trim();
      if (typeof payload["email"] === "string") v.email = payload["email"].trim();
      if (typeof payload["hours"] === "string" && payload["hours"].trim()) v.hours = payload["hours"].trim();
      if (typeof payload["holidayNote"] === "string") v.holidayNote = payload["holidayNote"].trim();
      if (typeof payload["operatingDays"] === "string") {
        v.operatingDays = payload["operatingDays"].split(",").filter(Boolean);
      }
      if (typeof payload["minOrderAmount"] === "number") v.minOrderAmount = Math.max(0, payload["minOrderAmount"]);
      if (typeof payload["prepMinutes"] === "number") v.prepMinutes = Math.max(5, payload["prepMinutes"]);
      if (typeof payload["autoAccept"] === "boolean") v.autoAccept = payload["autoAccept"];
      if (typeof payload["storefrontVisible"] === "boolean") v.storefrontVisible = payload["storefrontVisible"];
      if (typeof payload["featured"] === "boolean") v.featured = payload["featured"];
      pushAudit(v, {
        section: "Information",
        action: "Business profile updated",
        actor: account.name,
        newValue: v.name,
        status: "ok",
      });
      message = "Business information saved (demo)";
    } else if (value === "owner_update") {
      if (!isAdmin) throw new Error("Only Super Admins can manage owner accounts.");
      const prevOwner = v.ownerInfo ?? {
        name: str(payload["name"], "Owner"),
        email: str(payload["email"], ""),
        phone: str(payload["phone"], ""),
        accountStatus: "active",
        emailVerified: false,
        phoneVerified: false,
        identityVerified: false,
        identityDocStatus: "pending",
        createdAt: now,
      };
      const subAction = str(payload["subAction"], "save");
      if (subAction === "reset_password") {
        prevOwner.securityEvents = [
          { id: createId("sec"), label: `Password reset requested by ${account.name} (demo — no email sent)`, timestamp: now },
          ...(prevOwner.securityEvents ?? []),
        ].slice(0, 20);
        message = "Password reset recorded locally (demo — no email sent)";
      } else if (subAction === "revoke_sessions") {
        prevOwner.activeSessions = 0;
        prevOwner.securityEvents = [
          { id: createId("sec"), label: `Active sessions revoked by ${account.name} (demo)`, timestamp: now },
          ...(prevOwner.securityEvents ?? []),
        ].slice(0, 20);
        message = "Owner active sessions revoked locally (demo)";
      } else if (subAction === "note") {
        const noteText = str(c.message);
        if (!noteText) throw new Error("Enter an internal note.");
        prevOwner.notes = [
          { id: createId("onote"), author: account.name, text: noteText, createdAt: now },
          ...(prevOwner.notes ?? []),
        ];
        message = "Owner internal note added (demo)";
      } else {
        if (str(payload["name"])) prevOwner.name = str(payload["name"]);
        if (str(payload["email"])) prevOwner.email = str(payload["email"]);
        if (str(payload["phone"])) prevOwner.phone = str(payload["phone"]);
        if (typeof payload["altContact"] === "string") prevOwner.altContact = payload["altContact"].trim();
        if (typeof payload["address"] === "string") prevOwner.address = payload["address"].trim();
        if (typeof payload["idReference"] === "string") prevOwner.idReference = payload["idReference"].trim();
        if (typeof payload["emailVerified"] === "boolean") prevOwner.emailVerified = payload["emailVerified"];
        if (typeof payload["phoneVerified"] === "boolean") prevOwner.phoneVerified = payload["phoneVerified"];
        if (typeof payload["identityVerified"] === "boolean") prevOwner.identityVerified = payload["identityVerified"];
        const requestedStatus = str(payload["accountStatus"]);
        if (isOwnerStatus(requestedStatus)) prevOwner.accountStatus = requestedStatus;
        message = "Owner profile & account updated independently (demo)";
      }
      v.ownerInfo = prevOwner;
      pushAudit(v, {
        section: "Owner",
        action: subAction === "save" ? "Owner profile updated" : `Owner action: ${subAction}`,
        actor: account.name,
        newValue: `${prevOwner.name} · ${prevOwner.accountStatus}`,
        ...(str(c.message) ? { reason: str(c.message) } : {}),
        status: "ok",
      });
    } else if (value === "verification_decision") {
      if (!isAdmin) throw new Error("Only Super Admins can make verification decisions.");
      const decision = str(payload["decision"]);
      if (!isVerificationStatus(decision)) throw new Error("Invalid verification decision.");
      const reason = str(c.message ?? payload["reason"]);
      if (decision === "rejected" && !reason) {
        throw new Error("A reason is required when rejecting verification.");
      }
      const prev = v.verificationStatus ?? (v.verified ? "approved" : "pending");
      v.verificationStatus = decision;
      v.verified = decision === "approved";
      v.lastReviewedAt = now;
      v.lastReviewedBy = account.name;
      if (str(payload["nextReviewDate"])) v.nextReviewDate = str(payload["nextReviewDate"]);
      const event: BusinessAuditEntry = {
        id: createId("ver"),
        section: "Verification",
        action: `Verification set to ${decision}`,
        actor: account.name,
        previousValue: prev,
        newValue: decision,
        ...(reason ? { reason } : {}),
        status: decision === "approved" ? "ok" : decision === "rejected" ? "danger" : "warning",
        timestamp: now,
      };
      v.verificationEvents = [event, ...(v.verificationEvents ?? [])];
      pushAudit(v, event);
      message = `Verification updated to ${decision} (demo)`;
    } else if (value === "doc_add" || value === "doc_review") {
      if (!isAdmin) throw new Error("Only Super Admins can manage legal documents.");
      const docMsg = handleBusinessCatalogSubcommand(
        d,
        v,
        account,
        value,
        c.name,
        c.amount,
        c.message,
        payload,
        now,
        pushAudit,
      );
      if (docMsg !== null) message = docMsg;
    } else if (value === "note") {
      const noteText = str(c.message);
      if (!noteText) throw new Error("Enter a note before saving.");
      v.internalNotes = [
        { id: createId("bnote"), author: account.name, text: noteText, createdAt: now },
        ...(v.internalNotes ?? []),
      ];
      pushAudit(v, { section: "Notes", action: "Internal note added", actor: account.name, newValue: noteText.slice(0, 80), status: "ok" });
      message = "Internal note added (demo)";
    } else if (value === "payout_review") {
      if (!isAdmin) throw new Error("Only Super Admins can review payouts.");
      const settlement = [...d.settlements, ...d.superAdmin.settlements].find(
        (s) => s.id === str(payload["settlementId"]) && s.shopId === v.id,
      );
      if (!settlement) throw new Error("Settlement not found.");
      const decision = str(payload["decision"]);
      const reason = str(c.message ?? payload["reason"]);
      if (decision === "reject" && !reason) throw new Error("Enter a rejection reason.");
      settlement.status = decision === "approve" ? "paid" : "review";
      pushAudit(v, {
        section: "Finance",
        action: decision === "approve" ? "Payout approved (demo ledger only)" : "Payout flagged for review",
        actor: account.name,
        newValue: `${settlement.amount} ETB`,
        ...(reason ? { reason } : {}),
        status: decision === "approve" ? "ok" : "warning",
      });
      message =
        decision === "approve"
          ? "Payout marked approved in demo ledger · no bank transfer sent"
          : "Payout returned to review (demo)";
    } else {
      const catalogMsg = handleBusinessCatalogSubcommand(
        d,
        v,
        account,
        value,
        c.name,
        c.amount,
        c.message,
        payload,
        now,
        pushAudit,
      );
      if (catalogMsg !== null) {
        message = catalogMsg;
      } else {
        throw new Error("Unsupported business action.");
      }
    }

    pushGlobalLog(d, account, `${account.name}: ${value} · ${v.name}`, v.id, message);
  });

  return { message };
}
