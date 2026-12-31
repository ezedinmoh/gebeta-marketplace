import { getAppData, updateAppData } from "./app-store";
import { createId } from "./storage";
import type { ProductInput, SellerApplication } from "./types";
import type { Product, Vendor } from "@/lib/catalog";
import { gebetaApi, type ApiProduct, type ApiBusiness } from "@/lib/gebeta-api";
import { ApiClientError } from "@/lib/api-client";

export async function getMarketplace(): Promise<{ products: Product[]; vendors: Vendor[] }> {
  try {
    const [vendorsRes, productsRes] = await Promise.all([
      gebetaApi.catalog.listVendors(),
      gebetaApi.catalog.listProducts(),
    ]);
    const vendors = vendorsRes.vendors.map(apiBusinessToVendor);
    const products = productsRes.products
      .map((p) => apiProductToUi(p, p.businessId))
      .filter((product) => product.available !== false);
    if (vendors.length > 0 || products.length > 0) {
      return { products, vendors };
    }
  } catch {
    // Fall back to local cache only when the backend API is unreachable.
  }
  const data = getAppData();
  return {
    products: data.products.filter((product) => product.available !== false),
    vendors: data.vendors,
  };
}

/** Map an API business to the UI Vendor type (minimal fields needed by operations-page). */
export function apiBusinessToVendor(b: ApiBusiness): Vendor {
  return {
    id: b.id,
    name: b.name,
    initials: b.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase(),
    category: "Independent kitchen",
    rating: 0,
    reviews: 0,
    followers: "0",
    deliveryTime: b.deliveryMinutes !== undefined ? `${b.deliveryMinutes}–${b.deliveryMinutes + 10} min` : "25–35 min",
    deliveryFee: b.deliveryFee,
    hours: "09:00–21:00",
    location: "",
    badge: "New store",
    tone: "violet",
    description: b.description ?? "An independent food business on Gebeta.",
    cover: b.cover ?? undefined,
    ownerId: b.ownerId ?? undefined,
  };
}

/** Map an API product to the UI Product type. */
export function apiProductToUi(p: ApiProduct, businessId: string): Product {
  let sizePrices: Product["sizePrices"] | undefined;
  if (p.sizePrices) {
    try { sizePrices = JSON.parse(p.sizePrices) as Product["sizePrices"]; } catch { /* ignore */ }
  }
  const family: Product["family"] =
    p.family === "Burgers & fries" ? "Burgers & fries" :
      p.family === "Pizza" ? "Pizza" :
        p.family === "Coffee" ? "Coffee" :
          p.family === "Desserts & bakery" ? "Desserts & bakery" :
            p.family === "Juices & smoothies" ? "Juices & smoothies" :
              "Ethiopian & fasting";
  return {
    id: p.id,
    name: p.name,
    amharic: p.amharicName ?? "",
    short: p.name.split(" ")[0] ?? p.name,
    ingredient: p.description ?? "Prepared to order",
    description: p.description ?? "Prepared fresh to order.",
    price: p.price,
    detailPrice: p.originalPrice ?? p.price,
    originalPrice: p.originalPrice ?? undefined,
    image: p.image ?? "/assets/food-placeholder.webp",
    vendorId: businessId,
    category: (p.category?.name ?? "Burgers") as Product["category"],
    family,
    rating: p.rating ?? 0,
    reviews: p.reviewCount ?? 0,
    sold: p.sold ?? 0,
    deliveryTime: p.business?.deliveryFee !== undefined ? 25 : 25,
    freeDelivery: (p.business?.deliveryFee ?? 0) === 0,
    fasting: false,
    isNew: false,
    available: p.available,
    stock: p.stock ?? undefined,
    sized: Boolean(sizePrices),
    sizePrices,
    tone: "orange",
    tint: "#f1e5f3",
    tintEnd: "#fff9f0",
    accent: "#42104f",
    ink: "dark",
    nutrition: { calories: 300, protein: 10, carbs: 35, fibre: 5 },
    sprites: [],
  };
}

export async function getSellerShop(userId: string): Promise<Vendor | null> {
  // Real API is authoritative — return null if the user has no active owned shop.
  try {
    const result = await gebetaApi.catalog.listVendors();
    const ownedBusiness = result.vendors.find((v) => v.ownerId === userId);
    return ownedBusiness ? apiBusinessToVendor(ownedBusiness) : null;
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }
  return getAppData().vendors.find((vendor) => vendor.ownerId === userId) ?? null;
}

export async function getSellerProducts(shopId: string): Promise<Product[]> {
  // Real API is authoritative.
  try {
    const result = await gebetaApi.catalog.listProducts({ businessId: shopId });
    return result.products.map((p) => apiProductToUi(p, shopId));
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }
  return getAppData().products.filter((product) => product.vendorId === shopId);
}

export async function openShop(userId: string, name: string, _location: string): Promise<Vendor> {
  // Try API seller application.
  try {
    await gebetaApi.catalog.applySeller({ businessName: name.trim(), description: null });
    // Application submitted; shop not yet active. Fall through to localStorage pending approval.
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  const shop: Vendor = {
    id: createId("shop"),
    name: name.trim(),
    initials: name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
    category: "Independent kitchen",
    rating: 0,
    reviews: 0,
    followers: "0",
    deliveryTime: "25–35 min",
    deliveryFee: 40,
    hours: "09:00–21:00",
    location: _location.trim(),
    badge: "New store",
    tone: "violet",
    description: "A new independent food business on Gebeta.",
    ownerId: userId,
  };
  updateAppData((data) => {
    if (data.vendors.some((vendor) => vendor.ownerId === userId)) throw new Error("This account already has a shop.");
    data.vendors.push(shop);
    const account = data.accounts.find((item) => item.id === userId);
    if (account && !account.roles.includes("seller")) account.roles.push("seller");
  });
  return shop;
}

function validateProduct(input: ProductInput): void {
  if (input.name.trim().length < 2) throw new Error("Enter a product name with at least 2 characters.");
  if (!Number.isFinite(input.price) || input.price < 1 || input.price > 100000) throw new Error("Enter a price between 1 and 100,000 ETB.");
  if (!input.image.startsWith("https://") && !input.image.startsWith("/assets/")) {
    throw new Error("Enter an HTTPS photo URL or a local /assets/ image path.");
  }
}

export async function saveProduct(userId: string, shopId: string, input: ProductInput, editingId?: string): Promise<Product> {
  validateProduct(input);

  // Try API.
  try {
    if (editingId) {
      const result = await gebetaApi.catalog.updateProduct(editingId, {
        name: input.name.trim(),
        price: input.price,
        image: input.image.trim(),
        available: true,
      });
      return apiProductToUi(result.product, shopId);
    } else {
      const result = await gebetaApi.catalog.createProduct({
        businessId: shopId,
        name: input.name.trim(),
        price: input.price,
        available: true,
      });
      return apiProductToUi(result.product, shopId);
    }
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  const data = getAppData();
  const shop = data.vendors.find((vendor) => vendor.id === shopId && vendor.ownerId === userId);
  if (!shop) throw new Error("You can only manage products in your own shop.");
  let saved: Product | undefined;
  updateAppData((d) => {
    if (editingId) {
      const product = d.products.find((item) => item.id === editingId && item.vendorId === shopId);
      if (!product) throw new Error("The product could not be found in your shop.");
      Object.assign(product, {
        name: input.name.trim(),
        short: input.name.trim().split(" ")[0],
        price: input.price,
        detailPrice: input.price,
        image: input.image.trim(),
        category: input.category,
        family: input.category === "Burgers" ? "Burgers & fries" : input.category === "Pizza" ? "Pizza" : input.category === "Coffee" ? "Coffee" : input.category === "Desserts" || input.category === "Bakery" ? "Desserts & bakery" : input.category === "Juices" || input.category === "Drinks" ? "Juices & smoothies" : "Ethiopian & fasting",
      });
      saved = { ...product };
      return;
    }
    const product: Product = {
      id: createId("product"),
      name: input.name.trim(),
      amharic: "",
      short: input.name.trim().split(" ")[0] ?? "Food",
      ingredient: "Prepared to order",
      description: "Prepared fresh to order by this independent Gebeta seller.",
      price: input.price,
      detailPrice: input.price,
      image: input.image.trim(),
      vendorId: shopId,
      category: input.category,
      family: input.category === "Burgers" ? "Burgers & fries" : input.category === "Pizza" ? "Pizza" : input.category === "Coffee" ? "Coffee" : input.category === "Desserts" || input.category === "Bakery" ? "Desserts & bakery" : input.category === "Juices" || input.category === "Drinks" ? "Juices & smoothies" : "Ethiopian & fasting",
      tint: "#f1e5f3",
      tintEnd: "#fff9f0",
      accent: "#42104f",
      ink: "dark",
      nutrition: { calories: 250, protein: 8, carbs: 30, fibre: 4 },
      sprites: [],
      sized: ["Juices", "Drinks", "Coffee"].includes(input.category),
      rating: 0,
      reviews: 0,
      sold: 0,
      deliveryTime: Number.parseInt(shop.deliveryTime, 10) || 25,
      freeDelivery: shop.deliveryFee === 0,
      fasting: false,
      isNew: true,
      available: true,
      tone: shop.tone === "green" ? "avocado" : shop.tone === "orange" ? "orange" : "violet",
    };
    d.products.push(product);
    saved = product;
  });
  if (!saved) throw new Error("The product could not be saved.");
  return saved;
}

export async function toggleProduct(userId: string, shopId: string, productId: string): Promise<void> {
  // Try API first.
  try {
    const productsResult = await gebetaApi.catalog.listProducts({ businessId: shopId });
    const existing = productsResult.products.find((p) => p.id === productId);
    if (existing) {
      await gebetaApi.catalog.updateProduct(productId, { available: !existing.available });
      return;
    }
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  const shop = await getSellerShop(userId);
  if (!shop || shop.id !== shopId) throw new Error("You can only manage products in your own shop.");
  updateAppData((data) => {
    const product = data.products.find((item) => item.id === productId && item.vendorId === shopId);
    if (!product) throw new Error("The product could not be found in your shop.");
    product.available = product.available === false;
  });
}

export async function deleteProduct(userId: string, shopId: string, productId: string): Promise<void> {
  // Try API first.
  try {
    await gebetaApi.catalog.deleteProduct(productId);
    return;
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  const shop = await getSellerShop(userId);
  if (!shop || shop.id !== shopId) throw new Error("You can only manage products in your own shop.");
  updateAppData((data) => {
    const exists = data.products.some((item) => item.id === productId && item.vendorId === shopId);
    if (!exists) throw new Error("The product could not be found in your shop.");
    data.products = data.products.filter((item) => item.id !== productId);
    Object.values(data.shoppingByUser).forEach((state) => {
      state.cart = state.cart.filter((item) => item.juice.id !== productId);
      state.favorites = state.favorites.filter((id) => id !== productId);
    });
  });
}

export async function updateShopDelivery(userId: string, shopId: string, fee: number, minutes: number): Promise<void> {
  if (!Number.isFinite(fee) || fee < 0 || fee > 500 || !Number.isFinite(minutes) || minutes < 5 || minutes > 120) {
    throw new Error("Enter a delivery fee from 0–500 ETB and an estimate from 5–120 minutes.");
  }

  // Try API first.
  try {
    await gebetaApi.catalog.updateBusiness(shopId, { deliveryFee: fee, deliveryMinutes: minutes });
    return;
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  updateAppData((data) => {
    const shop = data.vendors.find((vendor) => vendor.id === shopId && vendor.ownerId === userId);
    if (!shop) throw new Error("You can only update your own shop.");
    shop.deliveryFee = fee;
    shop.deliveryTime = `${minutes}–${minutes + 10} min`;
    data.products.filter((product) => product.vendorId === shopId).forEach((product) => {
      product.deliveryTime = minutes;
      product.freeDelivery = fee === 0;
    });
  });
}

export async function submitSellerApplication(input: Omit<SellerApplication, "id" | "createdAt">): Promise<SellerApplication> {
  const application: SellerApplication = { ...input, id: createId("application"), createdAt: new Date().toISOString() };
  updateAppData((data) => { data.sellerApplications.push(application); });
  return application;
}
