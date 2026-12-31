import { prisma } from "../db/prisma";

export class CampaignError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "CampaignError";
  }
}

export async function listActiveCampaigns(now: Date = new Date()) {
  return prisma.campaign.findMany({
    where: {
      status: "active",
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    include: {
      banners: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function listActiveBanners(placement?: string) {
  return prisma.banner.findMany({
    where: {
      active: true,
      ...(placement ? { placement } : {}),
      OR: [{ campaignId: null }, { campaign: { status: "active" } }],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function createCampaign(input: {
  actorRoles: readonly string[];
  slug: string;
  title: string;
  subtitle?: string | null;
  audience?: string;
  status?: "draft" | "active" | "paused" | "ended";
  startsAt?: Date | null;
  endsAt?: Date | null;
  sortOrder?: number;
}) {
  if (!input.actorRoles.some((r) => r === "super_admin" || r === "manager")) {
    throw new CampaignError("FORBIDDEN", "Only admins can manage campaigns.", 403);
  }
  return prisma.campaign.create({
    data: {
      slug: input.slug.trim().toLowerCase(),
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() ?? null,
      audience: input.audience ?? "all",
      status: input.status ?? "draft",
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      sortOrder: input.sortOrder ?? 0,
    },
  });
}

export async function createBanner(input: {
  actorRoles: readonly string[];
  campaignId?: string | null;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
  placement?: string;
  active?: boolean;
  sortOrder?: number;
}) {
  if (!input.actorRoles.some((r) => r === "super_admin" || r === "manager")) {
    throw new CampaignError("FORBIDDEN", "Only admins can manage banners.", 403);
  }
  return prisma.banner.create({
    data: {
      campaignId: input.campaignId ?? null,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() ?? null,
      imageUrl: input.imageUrl?.trim() ?? null,
      ctaLabel: input.ctaLabel?.trim() ?? null,
      ctaHref: input.ctaHref?.trim() ?? null,
      placement: input.placement ?? "home_hero",
      active: input.active ?? true,
      sortOrder: input.sortOrder ?? 0,
    },
  });
}
