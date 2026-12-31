import { describe, expect, it } from "vitest";
import { GET as getHealth } from "../../app/api/v1/health/route";
import { GET as getMe } from "../../app/api/v1/auth/me/route";
import { GET as getVendors } from "../../app/api/v1/vendors/route";
import { GET as getProducts } from "../../app/api/v1/products/route";
import { GET as getCampaigns } from "../../app/api/v1/campaigns/route";
import { GET as getBanners } from "../../app/api/v1/banners/route";

describe("Shared /api/v1 contract (Next.js + Flutter)", () => {
  it("GET /health returns { data: { status: ok }, requestId }", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.status).toBe("ok");
    expect(body.data.database).toBe("connected");
    expect(body.data.apiVersion).toBe("v1");
    expect(typeof body.requestId).toBe("string");
  });

  it("GET /auth/me returns 401 standard error envelope when unauthenticated", async () => {
    const res = await getMe(new Request("http://localhost:3000/api/v1/auth/me"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe("UNAUTHENTICATED");
    expect(typeof body.message).toBe("string");
    expect(typeof body.requestId).toBe("string");
  });

  it("GET /vendors, /products, /campaigns, /banners return { data, requestId } envelopes", async () => {
    const vendorsRes = await getVendors();
    expect(vendorsRes.status).toBe(200);
    const vendorsBody = await vendorsRes.json();
    expect(Array.isArray(vendorsBody.data.vendors)).toBe(true);

    const productsRes = await getProducts(new Request("http://localhost:3000/api/v1/products"));
    expect(productsRes.status).toBe(200);
    const productsBody = await productsRes.json();
    expect(Array.isArray(productsBody.data.products)).toBe(true);

    const campaignsRes = await getCampaigns();
    expect(campaignsRes.status).toBe(200);
    const campaignsBody = await campaignsRes.json();
    expect(Array.isArray(campaignsBody.data.campaigns)).toBe(true);

    const bannersRes = await getBanners(new Request("http://localhost:3000/api/v1/banners?placement=home_hero"));
    expect(bannersRes.status).toBe(200);
    const bannersBody = await bannersRes.json();
    expect(Array.isArray(bannersBody.data.banners)).toBe(true);
  });
});
