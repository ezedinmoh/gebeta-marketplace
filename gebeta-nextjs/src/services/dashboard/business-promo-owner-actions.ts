import { createId } from "../storage";
import { updateAppData } from "../app-store";
import type { Account, AppData } from "../types";
import type { Command } from "./actions";
import type { Promotion, PromotionFunding } from "./types";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : fallback;

function isFunding(v: string): v is PromotionFunding {
  return v === "business" || v === "platform" || v === "shared";
}

function isPromoType(v: string): v is NonNullable<Promotion["type"]> {
  return (
    v === "percentage" ||
    v === "fixed" ||
    v === "free_delivery" ||
    v === "buy_x_get_y" ||
    v === "product" ||
    v === "first_order" ||
    v === "minimum_order"
  );
}

function isPlacement(v: string): v is NonNullable<Promotion["placement"]> {
  return v === "offer" || v === "shop_banner" || v === "featured_product";
}

function findOwnedPromo(d: AppData, shopIds: Set<string>, id: string | undefined): Promotion {
  const found = [...d.promotions, ...d.superAdmin.promotions].find((p) => p.id === id);
  if (!found || !shopIds.has(found.vendorId)) {
    throw new Error("Promotion not found under your business.");
  }
  return found;
}

/**
 * Business Owner Promotions handler (Task 20).
 * Owners can create draft/pending requests (offers, shop page banners, featured products),
 * resubmit rejected requests, and pause/resume/cancel/duplicate their own promotions.
 * Owners CANNOT self-approve, allocate platform funding, promote other businesses, or edit global banners.
 */
export function handleBusinessPromoOwnerCommand(
  account: Account,
  shopIds: Set<string>,
  c: Command,
): { message: string } {
  const mode = c.value ?? "";
  const payload = c.payload ?? {};
  const now = new Date().toISOString();

  if (["owner_approve", "owner_reject", "owner_approve_funding", "approve", "reject"].includes(mode)) {
    throw new Error("Only Gebeta administrators can approve promotions or allocate platform funding.");
  }

  let message = "Promotion request saved locally (demo)";

  updateAppData((d) => {
    if (mode === "owner_create") {
      const vendorId = str(c.shopId ?? payload["vendorId"], [...shopIds][0] ?? "");
      if (!vendorId || !shopIds.has(vendorId)) {
        throw new Error("You can only create promotions for your own business.");
      }
      const title = str(payload["name"] ?? c.name);
      if (title.length < 3) throw new Error("Enter a promotion name (min 3 characters).");
      const rawCode = str(payload["code"], `REQ-${title.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}-${Date.now().toString(36).slice(-3).toUpperCase()}`);
      const typeRaw = str(payload["type"], "percentage");
      const type = isPromoType(typeRaw) ? typeRaw : "percentage";
      const placementRaw = str(payload["placement"], "offer");
      const placement = isPlacement(placementRaw) ? placementRaw : "offer";
      const amount = placement === "offer" && type !== "free_delivery" ? num(payload["amount"] ?? c.amount, 0) : Math.max(0, num(payload["amount"] ?? c.amount, 0));
      if (placement === "offer" && type !== "free_delivery" && amount <= 0) {
        throw new Error("Enter a positive discount value.");
      }
      if (type === "percentage" && amount > 100) {
        throw new Error("Percentage discount cannot exceed 100%.");
      }
      const startsAt = str(payload["startsAt"], now);
      const endsAt = str(payload["endsAt"], new Date(Date.now() + 14 * 86400000).toISOString());
      if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
        throw new Error("End date must be after start date.");
      }
      const reqFundingRaw = str(payload["funding"], "business");
      const requestedFunding = isFunding(reqFundingRaw) ? reqFundingRaw : "business";
      const submitNow = payload["submit"] !== false;
      const branchIds = str(payload["branchIds"]).split(",").map((x) => x.trim()).filter(Boolean);
      const eligibleProductIds = str(payload["productIds"]).split(",").map((x) => x.trim()).filter(Boolean);

      const promo: Promotion = {
        id: rawCode,
        vendorId,
        name: title,
        title,
        description: str(payload["description"]),
        terms: str(payload["terms"]),
        amount,
        minimum: Math.max(0, num(payload["minimum"], 0)),
        ...(num(payload["maxDiscount"]) > 0 ? { maxDiscount: num(payload["maxDiscount"]) } : {}),
        startsAt,
        endsAt,
        limit: Math.max(1, Math.round(num(payload["limit"], 100))),
        used: 0,
        active: false, // Owner cannot self-activate before Gebeta approval!
        type,
        placement,
        ...(str(payload["image"]) ? { image: str(payload["image"]) } : {}),
        ...(str(payload["ctaAction"]) ? { ctaAction: str(payload["ctaAction"]) } : {}),
        ...(num(payload["displayOrder"]) > 0 ? { displayOrder: Math.round(num(payload["displayOrder"])) } : {}),
        funding: "business", // Actual funding stays conservative until Gebeta approves requestedFunding.
        requestedFunding,
        approvalStatus: submitNow ? "pending_approval" : "draft",
        status: "draft",
        ...(branchIds.length ? { branchIds } : {}),
        ...(eligibleProductIds.length ? { eligibleProductIds } : {}),
        demo: true,
      };
      d.promotions.unshift(promo);
      d.activityLogs.unshift({
        id: createId("log"),
        accountId: account.id,
        title: `${account.name}: ${submitNow ? "submitted" : "drafted"} ${placement.replaceAll("_", " ")} "${title}"`,
        resource: "promotions",
        after: `${requestedFunding} funding requested`,
        date: now,
        demo: true,
      });
      message = submitNow
        ? `Promotion "${title}" submitted for Gebeta approval (demo)`
        : `Promotion "${title}" saved as draft (demo)`;
      return;
    }

    const promo = findOwnedPromo(d, shopIds, c.id);

    if (mode === "owner_submit") {
      if (promo.approvalStatus !== "draft" && promo.status !== "draft") {
        throw new Error("Only draft promotions can be submitted for approval.");
      }
      promo.approvalStatus = "pending_approval";
      promo.active = false;
      message = "Promotion submitted for Gebeta approval (demo)";
      return;
    }

    if (mode === "owner_resubmit") {
      if (promo.approvalStatus !== "rejected") {
        throw new Error("Only rejected promotions can be resubmitted.");
      }
      if (str(payload["name"])) promo.name = str(payload["name"]);
      if (str(payload["description"])) promo.description = str(payload["description"]);
      if (payload["amount"] !== undefined && num(payload["amount"]) > 0) promo.amount = num(payload["amount"]);
      promo.approvalStatus = "pending_approval";
      promo.active = false;
      delete promo.adminFeedback;
      message = "Rejected promotion updated and resubmitted for Gebeta review (demo)";
      return;
    }

    if (mode === "owner_pause") {
      if (!promo.active) throw new Error("Only active promotions can be paused.");
      promo.active = false;
      promo.status = "paused";
      message = "Promotion paused (demo)";
      return;
    }

    if (mode === "owner_resume") {
      if (promo.approvalStatus === "pending_approval" || promo.approvalStatus === "rejected" || promo.approvalStatus === "cancelled" || promo.approvalStatus === "draft") {
        throw new Error("Only Gebeta-approved promotions can be resumed.");
      }
      promo.active = true;
      promo.status = "active";
      message = "Promotion resumed (demo)";
      return;
    }

    if (mode === "owner_cancel") {
      promo.active = false;
      promo.approvalStatus = "cancelled";
      promo.archived = true;
      message = "Promotion cancelled (demo)";
      return;
    }

    if (mode === "owner_duplicate") {
      const copy: Promotion = {
        ...promo,
        id: `${promo.id.slice(0, 10)}-CPY-${Date.now().toString(36).slice(-3).toUpperCase()}`,
        name: `${promo.name ?? promo.id} (Copy)`,
        title: `${promo.title ?? promo.name ?? promo.id} (Copy)`,
        used: 0,
        active: false,
        approvalStatus: "draft",
        status: "draft",
        archived: false,
      };
      delete copy.adminFeedback;
      d.promotions.unshift(copy);
      message = "Promotion duplicated as draft (demo)";
      return;
    }

    throw new Error("Unsupported promotion action.");
  });

  return { message };
}
