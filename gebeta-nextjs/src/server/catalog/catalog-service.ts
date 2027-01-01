import { prisma } from "../db/prisma";
import { hasPermission } from "../auth/rbac";

export class CatalogError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "CatalogError";
  }
}

export async function listActiveBusinesses() {
  return prisma.business.findMany({
    where: { status: "active" },
    orderBy: { name: "asc" },
  });
}

export async function listAvailableProducts(filter?: { businessId?: string; categoryId?: string }) {
  return prisma.product.findMany({
    where: {
      available: true,
      business: { status: "active" },
      ...(filter?.businessId ? { businessId: filter.businessId } : {}),
      ...(filter?.categoryId ? { categoryId: filter.categoryId } : {}),
    },
    include: {
      business: { select: { id: true, slug: true, name: true, deliveryFee: true } },
      category: { select: { id: true, slug: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createProductForBusiness(input: {
  actorId: string;
  actorRoles: readonly string[];
  businessId: string;
  categoryId?: string | null;
  name: string;
  description?: string | null;
  price: number;
  image?: string | null;
  cloudinaryPublicId?: string | null;
  gallery?: string[] | null;
  featured?: boolean;
  available?: boolean;
}) {
  if (!hasPermission(input.actorRoles, "create", "products")) {
    throw new CatalogError("FORBIDDEN", "You do not have permission to create products.", 403);
  }
  if (!Number.isInteger(input.price) || input.price < 0) {
    throw new CatalogError("INVALID_PRICE", "Price must be a non-negative integer.", 400);
  }

  const business = await prisma.business.findUnique({ where: { id: input.businessId } });
  if (!business) {
    throw new CatalogError("BUSINESS_NOT_FOUND", "Business not found.", 404);
  }

  const isAdmin = input.actorRoles.includes("super_admin");
  if (!isAdmin && business.ownerId !== input.actorId) {
    throw new CatalogError("FORBIDDEN", "You can only manage products for your own business.", 403);
  }

  return prisma.product.create({
    data: {
      businessId: business.id,
      categoryId: input.categoryId ?? null,
      name: input.name.trim(),
      description: input.description?.trim() ?? null,
      price: input.price,
      image: input.image ?? null,
      cloudinaryPublicId: input.cloudinaryPublicId ?? null,
      gallery: input.gallery?.length ? JSON.stringify(input.gallery) : null,
      featured: input.featured ?? false,
      available: input.available ?? true,
    },
  });
}

export async function submitSellerApplication(input: {
  applicantId: string;
  businessName: string;
  description?: string | null;
}) {
  return prisma.sellerApplication.create({
    data: {
      applicantId: input.applicantId,
      businessName: input.businessName.trim(),
      description: input.description?.trim() ?? null,
      status: "pending",
    },
  });
}

export async function approveSellerApplication(input: {
  actorId: string;
  actorRoles: readonly string[];
  applicationId: string;
}) {
  if (!input.actorRoles.includes("super_admin")) {
    throw new CatalogError("FORBIDDEN", "Only Super Admin can approve seller applications.", 403);
  }

  return prisma.$transaction(async (tx) => {
    const app = await tx.sellerApplication.findUnique({ where: { id: input.applicationId } });
    if (!app) {
      throw new CatalogError("NOT_FOUND", "Application not found.", 404);
    }
    if (app.status !== "pending") {
      throw new CatalogError("INVALID_STATE", "Application has already been reviewed.", 409);
    }

    const updatedApp = await tx.sellerApplication.update({
      where: { id: app.id },
      data: { status: "approved", reviewedById: input.actorId },
    });

    const slugBase = app.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const business = await tx.business.create({
      data: {
        slug: `${slugBase || "shop"}-${Date.now().toString(36)}`,
        name: app.businessName,
        description: app.description,
        ownerId: app.applicantId,
        status: "active",
      },
    });

    const sellerRole = await tx.role.upsert({
      where: { name: "seller" },
      update: {},
      create: { name: "seller", label: "Business Owner" },
    });
    await tx.userRole.upsert({
      where: { userId_roleId: { userId: app.applicantId, roleId: sellerRole.id } },
      update: {},
      create: { userId: app.applicantId, roleId: sellerRole.id },
    });

    return { application: updatedApp, business };
  });
}
export async function listSellerProducts(input: { actorId: string; actorRoles: readonly string[] }) {
  const isAdmin = input.actorRoles.includes("super_admin");
  const businesses = await prisma.business.findMany({
    where: isAdmin ? {} : { ownerId: input.actorId },
    select: { id: true },
  });
  if (!isAdmin && !businesses.length) {
    throw new CatalogError("NO_BUSINESS", "No shop is linked to your account yet.", 404);
  }
  return prisma.product.findMany({
    where: { businessId: { in: businesses.map((business) => business.id) } },
    include: {
      business: { select: { id: true, slug: true, name: true, deliveryFee: true } },
      category: { select: { id: true, slug: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}
function assertSizePrices(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (!value || typeof value !== "object") {
    throw new CatalogError("INVALID_SIZE_PRICES", "Size prices must include S, M and L amounts.", 400);
  }
  const map = value as Record<string, unknown>;
  const sizes: ["S", "M", "L"] = ["S", "M", "L"];
  const parsed: Record<string, number> = {};
  for (const size of sizes) {
    const amount = map[size];
    if (!Number.isInteger(amount) || (amount as number) < 0) {
      throw new CatalogError("INVALID_SIZE_PRICES", "Size prices must include S, M and L amounts.", 400);
    }
    parsed[size] = amount as number;
  }
  return JSON.stringify(parsed);
}
export async function updateProductForBusiness(input: {
  actorId: string;
  actorRoles: readonly string[];
  productId: string;
  name?: string;
  description?: string | null;
  price?: number;
  originalPrice?: number | null;
  categoryId?: string | null;
  image?: string | null;
  amharicName?: string | null;
  family?: string | null;
  sizePrices?: Record<string, number> | null;
  stock?: number | null;
  available?: boolean;
}) {
  if (!hasPermission(input.actorRoles, "update", "products")) {
    throw new CatalogError("FORBIDDEN", "You do not have permission to update products.", 403);
  }
  const product = await prisma.product.findUnique({ where: { id: input.productId } });
  if (!product) throw new CatalogError("NOT_FOUND", "Product not found.", 404);
  const isAdmin = input.actorRoles.includes("super_admin");
  if (!isAdmin) {
    const business = await prisma.business.findUnique({ where: { id: product.businessId } });
    if (business?.ownerId !== input.actorId) {
      throw new CatalogError("FORBIDDEN", "You can only manage products for your own business.", 403);
    }
  }
  if (input.price !== undefined && (!Number.isInteger(input.price) || input.price < 0)) {
    throw new CatalogError("INVALID_PRICE", "Price must be a non-negative integer.", 400);
  }
  return prisma.product.update({
    where: { id: product.id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() ?? null } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
      ...(input.originalPrice !== undefined ? { originalPrice: input.originalPrice ?? null } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId ?? null } : {}),
      ...(input.image !== undefined ? { image: input.image ?? null } : {}),
      ...(input.amharicName !== undefined ? { amharicName: input.amharicName ?? null } : {}),
      ...(input.family !== undefined ? { family: input.family ?? null } : {}),
      ...(input.sizePrices !== undefined ? { sizePrices: assertSizePrices(input.sizePrices) } : {}),
      ...(input.stock !== undefined ? { stock: input.stock ?? null } : {}),
      ...(input.available !== undefined ? { available: input.available } : {}),
    },
  });
}
export async function deleteProductForBusiness(input: {
  actorId: string;
  actorRoles: readonly string[];
  productId: string;
}) {
  if (!hasPermission(input.actorRoles, "delete", "products")) {
    throw new CatalogError("FORBIDDEN", "You do not have permission to delete products.", 403);
  }
  const product = await prisma.product.findUnique({ where: { id: input.productId } });
  if (!product) throw new CatalogError("NOT_FOUND", "Product not found.", 404);
  const isAdmin = input.actorRoles.includes("super_admin");
  if (!isAdmin) {
    const business = await prisma.business.findUnique({ where: { id: product.businessId } });
    if (business?.ownerId !== input.actorId) {
      throw new CatalogError("FORBIDDEN", "You can only manage products for your own business.", 403);
    }
  }
  await prisma.product.delete({ where: { id: product.id } });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "product.deleted",
      resource: "product",
      resourceId: product.id,
      metadata: JSON.stringify({ businessId: product.businessId }),
    },
  });
  return { deleted: true };
}
export async function updateBusinessProfile(input: {
  actorId: string;
  actorRoles: readonly string[];
  businessId: string;
  name?: string;
  description?: string | null;
  deliveryFee?: number;
  deliveryMinutes?: number;
  cover?: string | null;
  address?: string | null;
  status?: "pending" | "active" | "suspended";
}) {
  const business = await prisma.business.findUnique({ where: { id: input.businessId } });
  if (!business) throw new CatalogError("NOT_FOUND", "Business not found.", 404);
  const isAdmin = input.actorRoles.includes("super_admin") || input.actorRoles.includes("manager");
  if (!isAdmin && business.ownerId !== input.actorId) {
    throw new CatalogError("FORBIDDEN", "You can only update your own business profile.", 403);
  }
  if (input.status !== undefined && !isAdmin) {
    throw new CatalogError("FORBIDDEN", "Only admins can change business status.", 403);
  }
  if (input.deliveryFee !== undefined && (!Number.isInteger(input.deliveryFee) || input.deliveryFee < 0)) {
    throw new CatalogError("INVALID_DELIVERY_FEE", "Delivery fee must be a non-negative integer.", 400);
  }
  if (input.deliveryMinutes !== undefined && (!Number.isInteger(input.deliveryMinutes) || input.deliveryMinutes < 1)) {
    throw new CatalogError("INVALID_DELIVERY_MINUTES", "Delivery minutes must be a positive integer.", 400);
  }
  return prisma.business.update({
    where: { id: business.id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() ?? null } : {}),
      ...(input.deliveryFee !== undefined ? { deliveryFee: input.deliveryFee } : {}),
      ...(input.deliveryMinutes !== undefined ? { deliveryMinutes: input.deliveryMinutes } : {}),
      ...(input.cover !== undefined ? { cover: input.cover ?? null } : {}),
      ...(input.address !== undefined ? { address: input.address?.trim() ?? null } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}
