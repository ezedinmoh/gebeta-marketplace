import { createId } from "../storage";
import { getAppData, updateAppData } from "../app-store";
import { gebetaApi } from "@/lib/gebeta-api";
import { authorized } from "./repository";
import type { Command } from "./actions";
import { handleReviewSubcommand } from "./review-actions";
import { handleRiderSubcommand } from "./rider-actions";
import { handleDisputeSubcommand, handlePayoutSubcommand } from "./finance-actions";
import { handleBannerSubcommand, handleCampaignSubcommand } from "./growth-actions";
import { handleRbacSubcommand } from "./rbac-actions";

const text = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

export async function executeSuperAdmin(c: Command) {
  const { account } = await authorized(c.resource, c.action);
  const data = getAppData();
  const state = data.superAdmin;
  if (!state) throw new Error("The super admin demo workspace is unavailable.");
  let syncedWithBackend = false;
  if (c.resource === "reviews" && c.id) {
    const targetReview = state.reviews.find((item) => item.id === c.id);
    const mode = c.value ?? "restore";
    const apiStatus =
      mode === "approve" || mode === "restore"
        ? "approved"
        : mode === "hide"
          ? "hidden"
          : mode === "remove" || mode === "reject"
            ? "removed"
            : null;
    if (targetReview && !targetReview.demo && apiStatus) {
      const reason = text(c.message ?? c.payload?.["reason"]).trim();
      if ((mode === "hide" || mode === "reject" || mode === "remove") && !reason) {
        throw new Error(`A reason is required to ${mode} a review.`);
      }
      await gebetaApi.admin.moderateReview({ reviewId: targetReview.id, status: apiStatus });
      syncedWithBackend = true;
    }
  } else if (c.resource === "campaigns" && c.action === "create" && c.name?.trim()) {
    const title = c.name.trim();
    const slug =
      text(c.payload?.["slug"]).trim() ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) ||
      `campaign-${Date.now().toString(36)}`;
    const statusRaw = text(c.payload?.["status"], "draft");
    const status =
      statusRaw === "active" || statusRaw === "paused" || statusRaw === "ended" ? statusRaw : "draft";
    await gebetaApi.campaigns.create({
      slug,
      title,
      subtitle: text(c.message ?? c.payload?.["description"]).trim() || null,
      status,
    });
    syncedWithBackend = true;
  } else if (c.resource === "banners" && c.action === "create" && c.name?.trim()) {
    const title = c.name.trim();
    const placementRaw = text(c.payload?.["placement"], "home_hero");
    const placement =
      placementRaw === "home_strip" || placementRaw === "deals" ? placementRaw : "home_hero";
    await gebetaApi.banners.create({
      title,
      subtitle: text(c.message ?? c.payload?.["subtitle"]).trim() || null,
      imageUrl: text(c.payload?.["imageUrl"] ?? c.payload?.["image"]).trim() || null,
      ctaLabel: text(c.payload?.["ctaLabel"]).trim() || null,
      ctaHref: text(c.payload?.["ctaHref"] ?? c.payload?.["destination"]).trim() || null,
      placement,
      active: c.payload?.["active"] !== false,
    });
    syncedWithBackend = true;
  }
  let message = "Demo changes saved locally";
  updateAppData((d) => {
    const s = d.superAdmin;
    if (c.resource === "categories") {
      if (c.action === "create") {
        const name = c.name?.trim();
        if (!name) throw new Error("Enter a category name.");
        s.categories.push({ id: createId("category"), name, icon: text(c.payload?.["icon"], "🍽️"), productCount: 0, active: true, order: s.categories.length, demo: true });
        message = "Demo category added";
      } else {
        const category = s.categories.find((item) => item.id === c.id);
        if (!category) throw new Error("Category not found.");
        if (c.action === "delete") category.active = false;
        else if (c.value === "edit") {
          if (!c.name?.trim()) throw new Error("Enter a category name.");
          category.name = c.name.trim();
          category.icon = text(c.payload?.["icon"], category.icon);
          message = "Demo category updated";
        } else if (c.value === "up" || c.value === "down") {
          const next = s.categories.toSorted((a, b) => a.order - b.order);
          const index = next.findIndex((item) => item.id === category.id);
          const swap = c.value === "up" ? index - 1 : index + 1;
          if (swap >= 0 && swap < next.length) {
            const other = next[swap]!;
            [category.order, other.order] = [other.order, category.order];
          }
        } else category.active = !category.active;
        message = "Demo category updated";
      }
    } else if (c.resource === "reviews") {
      message = handleReviewSubcommand(d, account, c);
      if (syncedWithBackend) {
        message = message.replace(/\s*\(demo\)$/i, "").replace(/\s+locally/i, "") + " · synced with backend";
      }
    } else if (c.resource === "riders") {
      message = handleRiderSubcommand(d, account, c);
    } else if (c.resource === "payouts") {
      message = handlePayoutSubcommand(d, account, c);
    } else if (c.resource === "disputes") {
      message = handleDisputeSubcommand(d, account, c);
    } else if (c.resource === "campaigns") {
      message = handleCampaignSubcommand(d, account, c);
      if (syncedWithBackend) {
        message = message.replace(/\s*\(demo\)$/i, "") + " · synced with backend";
      }
    } else if (c.resource === "banners") {
      message = handleBannerSubcommand(d, account, c);
      if (syncedWithBackend) {
        message = message.replace(/\s*\(demo\)$/i, "") + " · synced with backend";
      }
    } else if (c.resource === "integrations") {
      const integration = s.integrations.find((item) => item.id === c.id);
      if (!integration) throw new Error("Integration not found.");
      integration.status = c.value === "reset" ? "not_connected" : "demo_configured";
      message = "Demo configuration saved · no provider was connected";
    } else if (c.resource === "roles") {
      message = handleRbacSubcommand(d, account, c);
    } else {
      throw new Error("This super admin action is not available.");
    }
    d.activityLogs.unshift({ id: createId("log"), accountId: account.id, title: `${account.name}: ${c.action} ${c.resource}${c.name ? ` · ${c.name}` : ""}`, date: new Date().toISOString(), demo: false });
  });
  return { message };
}
