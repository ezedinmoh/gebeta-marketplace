import { createId } from "../storage";
import { getAppData, updateAppData } from "../app-store";
import { gebetaApi } from "@/lib/gebeta-api";
import type { Account, AppData, Role } from "../types";
import type { Command } from "./actions";
import type {
  Banner,
  GrowthBroadcast,
  HomeSection,
  HomeSectionSource,
  HomeSectionType,
  Promotion,
  PromotionFunding,
  PromotionLifecycleStatus,
} from "./types";
import { generateCouponCodes, getEffectiveHomeSections } from "./growth-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);
const num = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) ? Number(v) : fallback;
const bool = (v: unknown, fallback = false) => (typeof v === "boolean" ? v : fallback);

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

function isFunding(v: string): v is PromotionFunding {
  return v === "platform" || v === "business" || v === "shared";
}

function isPromoStatus(v: string): v is PromotionLifecycleStatus {
  return v === "draft" || v === "scheduled" || v === "active" || v === "paused" || v === "expired" || v === "archived";
}

function isSectionType(v: string): v is HomeSectionType {
  return (
    v === "main_banners" ||
    v === "categories" ||
    v === "featured_businesses" ||
    v === "popular_products" ||
    v === "recommended" ||
    v === "new_arrivals" ||
    v === "special_offers" ||
    v === "nearby_businesses" ||
    v === "featured_menus" ||
    v === "seasonal"
  );
}

function isDestinationType(v: string): v is NonNullable<Banner["destinationType"]> {
  return v === "business" || v === "product" || v === "promotion" || v === "category" || v === "campaign" || v === "route";
}

function isChannel(v: string): v is "Push" | "Email" {
  return v === "Push" || v === "Email";
}

function pushGrowthLog(d: AppData, account: Account, title: string, resource: string, after?: string) {
  d.activityLogs.unshift({
    id: createId("log"),
    accountId: account.id,
    title: `${account.name}: ${title}`,
    resource,
    ...(after ? { after } : {}),
    date: new Date().toISOString(),
    demo: true,
  });
}

export async function handlePromotionCommand(account: Account, role: Role, c: Command): Promise<{ message: string }> {
  if (role !== "super_admin") {
    throw new Error("Only Gebeta Admin can manage marketplace promotions (confirmed policy).");
  }
  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();
  let message = "Promotion saved locally (demo)";

  if (mode === "coupon_generate") {
    const promotionId = str(payload["promotionId"]);
    const prefix = str(payload["prefix"], promotionId || "GEBETA");
    const count = Math.max(1, Math.min(20, Math.round(num(payload["count"], 5))));
    const usageLimit = Math.max(1, Math.round(num(payload["usageLimit"], 1)));
    const scope: "public" | "unique" = payload["scope"] === "public" ? "public" : "unique";
    const targetSegment = str(payload["targetSegment"], "All customers");
    const expiresAt = str(payload["expiresAt"], new Date(Date.now() + 30 * 86400000).toISOString());
    updateAppData((d) => {
      const s = d.superAdmin;
      const existing = s.coupons ?? [];
      const codes = scope === "public"
        ? [prefix.toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "GEBETA"]
        : generateCouponCodes(prefix, count, 100 + existing.length);
      const added = codes
        .filter((code) => !existing.some((item) => item.code === code))
        .map((code) => ({
          id: createId("cpn"),
          code,
          promotionId,
          scope,
          targetSegment,
          usageLimit,
          used: 0,
          expiresAt,
          active: true,
          demo: true,
        }));
      s.coupons = [...added, ...existing];
      pushGrowthLog(d, account, `generated ${added.length} coupon code(s)`, promotionId || "coupons", codes[0]);
      message = `Generated ${added.length} demo coupon code(s)`;
    });
    return { message };
  }

  if (mode === "coupon_toggle") {
    updateAppData((d) => {
      const target = (d.superAdmin.coupons ?? []).find((item) => item.id === c.id);
      if (!target) throw new Error("Coupon not found.");
      target.active = !target.active;
      pushGrowthLog(d, account, `${target.active ? "enabled" : "disabled"} coupon ${target.code}`, target.id);
      message = `Coupon ${target.code} ${target.active ? "enabled" : "disabled"} (demo)`;
    });
    return { message };
  }

  if (c.action === "create") {
    const code = str(c.name).toUpperCase();
    const amount = Math.max(0, num(c.amount, 0));
    const typeRaw = str(payload["type"], "percentage");
    const type = isPromoType(typeRaw) ? typeRaw : "percentage";
    if (code.length < 3) throw new Error("Enter a coupon/promotion code (min 3 characters).");
    if (type !== "free_delivery" && amount <= 0) throw new Error("Enter a positive discount value.");
    if (type === "percentage" && amount > 100) throw new Error("Percentage discount cannot exceed 100%.");
    const fundingRaw = str(payload["funding"], "platform");
    const funding = isFunding(fundingRaw) ? fundingRaw : "platform";
    const statusRaw = str(payload["status"], "active");
    const status = isPromoStatus(statusRaw) ? statusRaw : "active";
    let syncedWithBackend = false;
    if (type === "percentage" || type === "fixed") {
      await gebetaApi.promotions.create({
        code,
        title: str(payload["title"], code),
        discountType: type === "percentage" ? "percent" : "fixed",
        discountValue: amount,
        businessId: str(c.shopId) && str(c.shopId) !== "platform" ? str(c.shopId) : null,
        minSubtotal: Math.max(0, num(payload["minimum"], 0)),
        maxUses: Math.max(1, Math.round(num(payload["limit"], 100))),
        expiresAt: str(payload["endsAt"]) || null,
      });
      syncedWithBackend = true;
    }

    updateAppData((d) => {
      if ([...d.promotions, ...d.superAdmin.promotions].some((p) => p.id.toUpperCase() === code)) {
        throw new Error(`Promotion code ${code} already exists.`);
      }
      const promo: Promotion = {
        id: code,
        vendorId: str(c.shopId, "platform") || "platform",
        amount: type === "free_delivery" ? 1 : amount,
        minimum: Math.max(0, num(payload["minimum"], 0)),
        startsAt: str(payload["startsAt"], now),
        endsAt: str(payload["endsAt"], new Date(Date.now() + 30 * 86400000).toISOString()),
        limit: Math.max(1, Math.round(num(payload["limit"], 100))),
        used: 0,
        active: status === "active" || status === "scheduled",
        type,
        target: str(payload["target"], "All customers"),
        name: str(payload["name"], code),
        title: str(payload["title"], code),
        ...(str(payload["description"]) ? { description: str(payload["description"]) } : {}),
        ...(str(payload["terms"]) ? { terms: str(payload["terms"]) } : {}),
        funding,
        ...(funding === "shared" ? { platformSharePct: Math.max(0, Math.min(100, Math.round(num(payload["platformSharePct"], 50)))) } : {}),
        ...(num(payload["maxDiscount"]) > 0 ? { maxDiscount: num(payload["maxDiscount"]) } : {}),
        perCustomerLimit: Math.max(1, Math.round(num(payload["perCustomerLimit"], 1))),
        ...(num(payload["budget"]) > 0 ? { budget: num(payload["budget"]) } : {}),
        couponRequired: bool(payload["couponRequired"], true),
        status,
        demo: !syncedWithBackend,
      };
      d.superAdmin.promotions.unshift(promo);
      pushGrowthLog(d, account, `created promotion ${code}`, code, `${type} · ${funding}-funded · ${status}`);
      message = syncedWithBackend
        ? `Promotion ${code} saved (${status} · synced with backend)`
        : `Promotion ${code} saved (${status} · single-offer policy · demo)`;
    });
    return { message };
  }

  const snapshot = getAppData();
  const targetPromo = [...snapshot.promotions, ...snapshot.superAdmin.promotions].find((item) => item.id === c.id);
  let syncedWithBackend = false;
  if (targetPromo && !targetPromo.demo) {
    if (mode === "archive") {
      await gebetaApi.promotions.update({ promotionId: targetPromo.id, active: false });
      syncedWithBackend = true;
    } else if (mode === "edit") {
      await gebetaApi.promotions.update({
        promotionId: targetPromo.id,
        ...(str(payload["title"]) ? { title: str(payload["title"]) } : {}),
        ...(c.amount !== undefined && c.amount > 0 ? { discountValue: c.amount } : {}),
        ...(payload["minimum"] !== undefined ? { minSubtotal: Math.max(0, num(payload["minimum"])) } : {}),
        ...(payload["limit"] !== undefined ? { maxUses: Math.max(1, Math.round(num(payload["limit"]))) } : {}),
        ...(str(payload["endsAt"]) ? { expiresAt: str(payload["endsAt"]) } : {}),
      });
      syncedWithBackend = true;
    } else {
      await gebetaApi.promotions.update({ promotionId: targetPromo.id, active: !targetPromo.active });
      syncedWithBackend = true;
    }
  }

  updateAppData((d) => {
    const p = [...d.promotions, ...d.superAdmin.promotions].find((item) => item.id === c.id);
    if (!p) throw new Error("Promotion not found.");
    if (mode === "archive") {
      p.archived = true;
      p.active = false;
      p.status = "archived";
      pushGrowthLog(d, account, `archived promotion ${p.id}`, p.id);
      message = syncedWithBackend ? `Promotion ${p.id} archived · synced with backend` : `Promotion ${p.id} archived (demo)`;
    } else if (mode === "edit") {
      if (str(payload["name"])) p.name = str(payload["name"]);
      if (str(payload["title"])) p.title = str(payload["title"]);
      if (c.amount !== undefined && c.amount > 0) p.amount = c.amount;
      if (payload["minimum"] !== undefined) p.minimum = Math.max(0, num(payload["minimum"]));
      if (payload["limit"] !== undefined) p.limit = Math.max(1, Math.round(num(payload["limit"])));
      if (payload["startsAt"]) p.startsAt = str(payload["startsAt"]);
      if (payload["endsAt"]) p.endsAt = str(payload["endsAt"]);
      if (payload["target"]) p.target = str(payload["target"]);
      if (payload["type"]) {
        const nextType = str(payload["type"]);
        if (isPromoType(nextType)) p.type = nextType;
      }
      if (payload["funding"]) {
        const nextFund = str(payload["funding"]);
        if (isFunding(nextFund)) p.funding = nextFund;
      }
      if (payload["platformSharePct"] !== undefined) {
        p.platformSharePct = Math.max(0, Math.min(100, Math.round(num(payload["platformSharePct"], 50))));
      }
      if (payload["budget"] !== undefined && num(payload["budget"]) >= 0) p.budget = num(payload["budget"]);
      if (payload["perCustomerLimit"] !== undefined) p.perCustomerLimit = Math.max(1, Math.round(num(payload["perCustomerLimit"])));
      pushGrowthLog(d, account, `updated promotion ${p.id}`, p.id);
      message = `Promotion ${p.id} updated (demo)`;
    } else {
      p.active = !p.active;
      p.status = p.active ? "active" : "paused";
      pushGrowthLog(d, account, `${p.active ? "resumed" : "paused"} promotion ${p.id}`, p.id);
      message = `Promotion ${p.id} ${p.active ? "resumed" : "paused"} (demo)`;
    }
  });
  return { message };
}

export function handleCampaignSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();

  if (mode === "broadcast_create" || mode === "broadcast_send" || mode === "broadcast_retry" || mode === "broadcast_cancel") {
    if (mode === "broadcast_create") {
      const title = str(c.name ?? payload["title"]);
      const body = str(c.message ?? payload["body"]);
      if (title.length < 3 || body.length < 5) {
        throw new Error("Enter a broadcast title and message content.");
      }
      const chRaw = str(payload["channel"], "Push");
      if (!isChannel(chRaw)) {
        throw new Error("Only Push or Email channels are supported for broadcasts.");
      }
      const channel = chRaw;
      const status: GrowthBroadcast["status"] = payload["sendNow"] === true ? "sent_demo" : payload["scheduledFor"] ? "scheduled" : "draft";
      const record: GrowthBroadcast = {
        id: createId("bcast"),
        title,
        body,
        channel,
        segment: str(payload["segment"], "All customers"),
        ...(str(payload["excludeRedeemedPromoId"]) ? { excludeRedeemedPromoId: str(payload["excludeRedeemedPromoId"]) } : {}),
        ...(str(payload["deepLink"]) ? { deepLink: str(payload["deepLink"]) } : {}),
        ...(str(payload["promotionId"]) ? { promotionId: str(payload["promotionId"]) } : {}),
        audienceCount: Math.max(0, Math.round(num(payload["audienceCount"], 0))),
        optOutExcluded: Math.max(0, Math.round(num(payload["optOutExcluded"], 0))),
        status,
        ...(str(payload["scheduledFor"]) ? { scheduledFor: str(payload["scheduledFor"]) } : {}),
        ...(status === "sent_demo" ? { sentAt: now } : {}),
        createdBy: account.name,
        createdAt: now,
        demo: true,
      };
      s.broadcasts = [record, ...(s.broadcasts ?? [])];
      pushGrowthLog(d, account, `created ${channel} broadcast "${title}"`, record.id, status);
      return status === "sent_demo"
        ? `Demo ${channel} broadcast recorded locally · no external message sent`
        : `Broadcast saved as ${status} (demo)`;
    }
    const target = (s.broadcasts ?? []).find((b) => b.id === c.id);
    if (!target) throw new Error("Broadcast not found.");
    if (mode === "broadcast_cancel") {
      if (target.status === "sent_demo") {
        throw new Error("An already sent broadcast cannot be cancelled.");
      }
      target.status = "cancelled";
      pushGrowthLog(d, account, `cancelled broadcast "${target.title}"`, target.id);
      return "Demo broadcast cancelled";
    }
    target.status = "sent_demo";
    target.sentAt = now;
    pushGrowthLog(d, account, `marked broadcast "${target.title}" sent (demo)`, target.id);
    return "Demo broadcast marked sent locally · no external message sent";
  }

  if (c.action === "create") {
    const name = str(c.name);
    const body = str(c.message);
    if (name.length < 3 || body.length < 5) throw new Error("Add a campaign name and message.");
    const chRaw = str(payload["channel"], "Push");
    if (!isChannel(chRaw)) {
      throw new Error("Only Push or Email channels are supported for campaigns.");
    }
    s.campaigns.unshift({
      id: createId("campaign"),
      name,
      channel: chRaw,
      segment: str(payload["segment"], "All customers"),
      subject: str(payload["subject"], name),
      body,
      status: str(payload["status"], "draft"),
      audience: Math.max(1, Math.round(num(payload["audience"], 250))),
      ...(str(payload["objective"]) ? { objective: str(payload["objective"]) } : {}),
      ...(str(payload["startsAt"]) ? { startsAt: str(payload["startsAt"]) } : {}),
      ...(str(payload["endsAt"]) ? { endsAt: str(payload["endsAt"]) } : {}),
      ...(str(payload["promotionId"]) ? { promotionId: str(payload["promotionId"]) } : {}),
      ...(num(payload["budget"]) > 0 ? { budget: num(payload["budget"]) } : {}),
      demo: true,
    });
    pushGrowthLog(d, account, `created campaign "${name}"`, name);
    return "Demo campaign saved locally · nothing sent";
  }

  const campaign = s.campaigns.find((item) => item.id === c.id);
  if (!campaign) throw new Error("Campaign not found.");
  if (mode === "edit") {
    if (str(c.name)) campaign.name = str(c.name);
    if (str(c.message)) campaign.body = str(c.message);
    if (payload["subject"]) campaign.subject = str(payload["subject"]);
    if (payload["channel"]) {
      const nextCh = str(payload["channel"]);
      if (!isChannel(nextCh)) {
        throw new Error("Only Push or Email channels are supported for campaigns.");
      }
      campaign.channel = nextCh;
    }
    if (payload["segment"]) campaign.segment = str(payload["segment"]);
    if (payload["objective"]) campaign.objective = str(payload["objective"]);
    if (payload["audience"] !== undefined) campaign.audience = Math.max(1, Math.round(num(payload["audience"])));
    pushGrowthLog(d, account, `updated campaign "${campaign.name}"`, campaign.id);
    return "Demo campaign updated · nothing sent";
  }
  const allowed = ["draft", "scheduled", "active", "paused", "completed", "cancelled"];
  campaign.status = allowed.includes(mode) ? mode : mode === "schedule" ? "scheduled" : "paused";
  pushGrowthLog(d, account, `campaign "${campaign.name}" → ${campaign.status}`, campaign.id);
  return `Demo campaign marked ${campaign.status} · nothing sent`;
}

export function handleBannerSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const payload = c.payload ?? {};
  const mode = c.value ?? "";
  const now = new Date().toISOString();

  if (mode.startsWith("section_")) {
    const sections: HomeSection[] = [...getEffectiveHomeSections(s.homeSections)];
    if (mode === "section_save") {
      const title = str(c.name ?? payload["title"]);
      if (title.length < 2) throw new Error("Enter a home section title.");
      const typeRaw = str(payload["type"], "featured_businesses");
      const type = isSectionType(typeRaw) ? typeRaw : "featured_businesses";
      const source: HomeSectionSource = payload["source"] === "manual" ? "manual" : "automatic";
      const existing = sections.find((sec) => sec.id === c.id);
      const selectedIds = str(payload["selectedIds"]).split(",").map((x) => x.trim()).filter(Boolean);
      if (existing) {
        existing.title = title;
        if (str(payload["subtitle"])) existing.subtitle = str(payload["subtitle"]);
        existing.type = type;
        existing.source = source;
        existing.maxItems = Math.max(1, Math.min(20, Math.round(num(payload["maxItems"], existing.maxItems))));
        existing.audience = str(payload["audience"], existing.audience);
        existing.selectedIds = selectedIds;
      } else {
        sections.push({
          id: createId("sec"),
          title,
          ...(str(payload["subtitle"]) ? { subtitle: str(payload["subtitle"]) } : {}),
          type,
          source,
          selectedIds,
          order: sections.length,
          maxItems: Math.max(1, Math.min(20, Math.round(num(payload["maxItems"], 6)))),
          visible: true,
          audience: str(payload["audience"], "All customers"),
          demo: true,
        });
      }
      s.homeSections = sections;
      pushGrowthLog(d, account, `saved home section "${title}"`, c.id ?? title);
      return `Home section "${title}" saved (Flutter preview updated · demo)`;
    }
    const target = sections.find((sec) => sec.id === c.id);
    if (!target) throw new Error("Home section not found.");
    if (mode === "section_toggle") target.visible = !target.visible;
    else if (mode === "section_archive") { target.archived = true; target.visible = false; }
    else if (mode === "section_up" || mode === "section_down") {
      const sorted = sections.toSorted((a, b) => a.order - b.order);
      const idx = sorted.findIndex((sec) => sec.id === target.id);
      const swap = mode === "section_up" ? idx - 1 : idx + 1;
      if (swap >= 0 && swap < sorted.length) {
        const other = sorted[swap]!;
        [target.order, other.order] = [other.order, target.order];
      }
    }
    s.homeSections = sections;
    pushGrowthLog(d, account, `updated home section "${target.title}"`, target.id, mode);
    return "Home section order/visibility saved (demo)";
  }

  if (c.action === "create") {
    const title = str(c.name);
    if (title.length < 3) throw new Error("Add a banner title.");
    const destRaw = str(payload["destinationType"], "promotion");
    s.banners.unshift({
      id: createId("banner"),
      title,
      subtitle: str(c.message, "Demo home content"),
      image: str(payload["image"], "/assets/hero-market.webp"),
      slot: str(payload["slot"], "Marketplace hero"),
      status: str(payload["status"], "draft"),
      startsAt: str(payload["startsAt"], now),
      endsAt: str(payload["endsAt"], new Date(Date.now() + 30 * 86400000).toISOString()),
      ctaLabel: str(payload["ctaLabel"], "Explore"),
      destinationType: isDestinationType(destRaw) ? destRaw : "promotion",
      ...(str(payload["destinationId"]) ? { destinationId: str(payload["destinationId"]) } : {}),
      audience: str(payload["audience"], "All customers"),
      priority: Math.max(1, Math.round(num(payload["priority"], 1))),
      demo: true,
    });
    pushGrowthLog(d, account, `created banner "${title}"`, title);
    return "Demo banner saved locally · preview only";
  }

  const banner = s.banners.find((item) => item.id === c.id);
  if (!banner) throw new Error("Banner not found.");
  if (mode === "duplicate") {
    const copyId = createId("banner");
    s.banners.unshift({
      ...banner,
      id: copyId,
      title: `${banner.title} (Copy)`,
      status: "draft",
      archived: false,
    });
    pushGrowthLog(d, account, `duplicated banner "${banner.title}"`, copyId);
    return "Banner duplicated as draft (demo)";
  }
  if (mode === "archive") {
    banner.archived = true;
    banner.status = "archived";
    pushGrowthLog(d, account, `archived banner "${banner.title}"`, banner.id);
    return "Demo banner archived";
  }
  if (mode === "edit") {
    if (str(c.name)) banner.title = str(c.name);
    if (str(c.message)) banner.subtitle = str(c.message);
    if (payload["slot"]) banner.slot = str(payload["slot"]);
    if (payload["image"]) banner.image = str(payload["image"]);
    if (payload["ctaLabel"]) banner.ctaLabel = str(payload["ctaLabel"]);
    if (payload["startsAt"]) banner.startsAt = str(payload["startsAt"]);
    if (payload["endsAt"]) banner.endsAt = str(payload["endsAt"]);
    if (payload["audience"]) banner.audience = str(payload["audience"]);
    if (payload["priority"] !== undefined) banner.priority = Math.max(1, Math.round(num(payload["priority"])));
    if (payload["destinationType"]) {
      const nextDest = str(payload["destinationType"]);
      if (isDestinationType(nextDest)) banner.destinationType = nextDest;
    }
    pushGrowthLog(d, account, `updated banner "${banner.title}"`, banner.id);
    return "Demo banner updated";
  }
  banner.status = mode === "publish" ? "published" : mode === "schedule" ? "scheduled" : mode === "pause" ? "paused" : "draft";
  pushGrowthLog(d, account, `banner "${banner.title}" → ${banner.status}`, banner.id);
  return `Demo banner ${banner.status} · marketplace preview only`;
}
