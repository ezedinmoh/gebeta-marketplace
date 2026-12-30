import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  approveSellerApplication,
  createProductForBusiness,
  listAvailableProducts,
  submitSellerApplication,
} from "../catalog-service";

const businessIds: string[] = [];
const applicationIds: string[] = [];

afterEach(async () => {
  if (businessIds.length) {
    await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
    businessIds.length = 0;
  }
  if (applicationIds.length) {
    await prisma.sellerApplication.deleteMany({ where: { id: { in: applicationIds } } });
    applicationIds.length = 0;
  }
});

describe("CatalogService (SQLite integration)", () => {
  it("enforces seller application approval, ownership checks, and public catalog listing", async () => {
    const applicant = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
    const otherSeller = await prisma.user.findUniqueOrThrow({ where: { email: "seller@gebeta.com" } });
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@gebeta.com" } });

    const app = await submitSellerApplication({
      applicantId: applicant.id,
      businessName: "Phase 2 Test Cafe",
      description: "Test coffee & snacks",
    });
    applicationIds.push(app.id);
    expect(app.status).toBe("pending");

    // Non-admin cannot approve
    await expect(
      approveSellerApplication({
        actorId: otherSeller.id,
        actorRoles: ["seller"],
        applicationId: app.id,
      }),
    ).rejects.toThrow(/Only Super Admin/i);

    // Super Admin approves -> creates active Business & grants seller role
    const approved = await approveSellerApplication({
      actorId: admin.id,
      actorRoles: ["super_admin"],
      applicationId: app.id,
    });
    businessIds.push(approved.business.id);
    expect(approved.application.status).toBe("approved");
    expect(approved.business.ownerId).toBe(applicant.id);

    // Different seller cannot create product for someone else's business
    await expect(
      createProductForBusiness({
        actorId: otherSeller.id,
        actorRoles: ["seller"],
        businessId: approved.business.id,
        name: "Unauthorized Item",
        price: 100,
      }),
    ).rejects.toThrow(/own business/i);

    // Owning seller creates product
    const product = await createProductForBusiness({
      actorId: applicant.id,
      actorRoles: ["seller"],
      businessId: approved.business.id,
      name: "Macchiato",
      price: 85,
    });
    expect(product.businessId).toBe(approved.business.id);

    // Appears in public catalog
    const catalog = await listAvailableProducts({ businessId: approved.business.id });
    expect(catalog.some((item) => item.id === product.id)).toBe(true);
  });
});
