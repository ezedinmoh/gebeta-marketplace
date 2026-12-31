import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  createBanner,
  createCampaign,
  listActiveBanners,
  listActiveCampaigns,
} from "../campaign-service";

const campaignIds: string[] = [];
const bannerIds: string[] = [];

afterEach(async () => {
  if (bannerIds.length) {
    await prisma.banner.deleteMany({ where: { id: { in: bannerIds } } });
    bannerIds.length = 0;
  }
  if (campaignIds.length) {
    await prisma.campaign.deleteMany({ where: { id: { in: campaignIds } } });
    campaignIds.length = 0;
  }
});

describe("Campaign & Banner Service (SQLite integration)", () => {
  it("enforces admin RBAC and exposes only active scheduled campaigns and banners", async () => {
    const suffix = Date.now().toString(36);

    // Non-admin blocked
    await expect(
      createCampaign({
        actorRoles: ["customer"],
        slug: `blocked-${suffix}`,
        title: "Blocked",
      }),
    ).rejects.toThrow(/Only admins/i);

    const draft = await createCampaign({
      actorRoles: ["super_admin"],
      slug: `draft-${suffix}`,
      title: "Draft Campaign",
      status: "draft",
    });
    campaignIds.push(draft.id);

    const active = await createCampaign({
      actorRoles: ["manager"],
      slug: `active-${suffix}`,
      title: "Weekend Deals",
      status: "active",
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 60_000),
    });
    campaignIds.push(active.id);

    const activeBanner = await createBanner({
      actorRoles: ["super_admin"],
      campaignId: active.id,
      title: "Save 20%",
      placement: "home_hero",
      active: true,
    });
    bannerIds.push(activeBanner.id);

    const draftBanner = await createBanner({
      actorRoles: ["super_admin"],
      campaignId: draft.id,
      title: "Hidden Draft Banner",
      placement: "home_hero",
      active: true,
    });
    bannerIds.push(draftBanner.id);

    const campaigns = await listActiveCampaigns();
    expect(campaigns.some((c) => c.id === active.id)).toBe(true);
    expect(campaigns.some((c) => c.id === draft.id)).toBe(false);

    const banners = await listActiveBanners("home_hero");
    expect(banners.some((b) => b.id === activeBanner.id)).toBe(true);
    expect(banners.some((b) => b.id === draftBanner.id)).toBe(false);
  });
});
