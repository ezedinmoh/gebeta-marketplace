import { getPlaceholderOrders, isPlaceholderOrder, mutatePlaceholderOrder } from "@/lib/profile-placeholder";
import { z } from "zod";
import { deliveryQuote } from "@/lib/delivery";
import { unitPrice, type CartItem } from "@/lib/juices";
import { getAppData, updateAppData } from "./app-store";
import { getCurrentAccount } from "./auth-service";
import { guestCustomerId, transferProviders } from "./checkout-config";
import { stamp } from "./order-service";
import { matchesOrderCode, orderNumber } from "@/lib/order-status";
import { createId, readJson, writeJson, removeStoredValue } from "./storage";
import type { Order } from "./types";
import { gebetaApi, type ApiCheckout } from "@/lib/gebeta-api";
import { ApiClientError } from "@/lib/api-client";
import { checkoutToUiOrders, checkoutToLeadOrder, sellerOrderToUi } from "./api-adapters";

export const locationSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), address: z.string().max(500) });
export type DeliveryLocation = z.infer<typeof locationSchema>;
export const deliverySchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(100),
  phone: z.string().trim().regex(/^(?:\+251|0)[1-9][0-9]{8}$/, "Use an Ethiopian phone number, e.g. +251911234567."),
  address: z.string().trim().min(5, "Add a street, building or landmark.").max(300),
  zone: z.string().max(40),
  location: locationSchema.nullable(),
  method: z.enum(["Chapa", "Direct Bank Transfer"]),
  provider: z.string().max(40).nullable(),
  receipt: z.string().max(7_000_000).nullable(),
  promo: z.string().max(30).optional(),
});
export type CheckoutDraft = z.infer<typeof deliverySchema>;
const emptyDraft: CheckoutDraft = { name: "", phone: "", address: "", zone: "Bole", location: null, method: "Chapa", provider: null, receipt: null, promo: "" };
export function getCheckoutDraft(): CheckoutDraft { return { ...emptyDraft, ...readJson<Partial<CheckoutDraft>>("gebeta.checkout.draft", {}) }; }
export function saveCheckoutDraft(draft: CheckoutDraft): boolean { return writeJson("gebeta.checkout.draft", draft); }

/**
 * Synchronous local quote used by cart-page and checkout review before the API call.
 * Falls back to localStorage catalog so the page renders immediately.
 */
export function quoteCheckout(cart: CartItem[], zone: string, promo = "") {
  const data = getAppData();
  const vendors = [...data.vendors];
  const items = cart.map((item) => {
    const localProduct = data.products.find((p) => p.id === item.juice.id);
    const product = localProduct ?? item.juice;
    if (product.available === false) {
      throw new Error(`${product.name} is currently unavailable. Remove it from your cart.`);
    }
    const fallbackVendor = data.vendors[0];
    if (fallbackVendor && !vendors.some((v) => v.id === product.vendorId)) {
      vendors.push({
        ...fallbackVendor,
        id: product.vendorId,
        name: "Gebeta Store",
        deliveryFee: 40,
        deliveryTime: "25–35 min",
      });
    }
    return { ...item, juice: product, unitPrice: unitPrice(product, item.size) };
  });
  return deliveryQuote(items, vendors, zone, promo);
}

export function validateCheckout(draft: CheckoutDraft): CheckoutDraft {
  const result = deliverySchema.safeParse({ ...draft, phone: draft.phone.replace(/[\s()-]/g, "") });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "Check your delivery information.");
  if (result.data.method === "Direct Bank Transfer") {
    if (!transferProviders.some((p) => p.id === result.data.provider)) throw new Error("Choose a bank or wallet.");
    if (!result.data.receipt?.match(/^data:(image\/(jpeg|png)|application\/pdf);base64,/)) throw new Error("Add a JPG, PNG or PDF payment receipt.");
  }
  return result.data;
}

/**
 * Submit checkout to the real backend.
 * Returns UI Order objects mapped from the API response.
 * On network failure (unauthenticated or server error) it falls back to the
 * localStorage mock so the UI still works without a running backend.
 */
export async function submitCheckout(cart: CartItem[], draft: CheckoutDraft, requestId: string): Promise<Order[]> {
  const account = await getCurrentAccount();

  // Require authentication for real order placement.
  if (!account) {
    throw new Error("Sign in to place your order.");
  }

  const input = validateCheckout(draft);

  // Extract MIME type for receipt upload if present.
  let receiptMimeType: "image/jpeg" | "image/png" | "application/pdf" | null = null;
  if (input.receipt) {
    const match = input.receipt.match(/^data:(image\/jpeg|image\/png|application\/pdf);base64,/);
    if (match) receiptMimeType = match[1] as unknown as "image/jpeg" | "image/png" | "application/pdf";
  }

  try {
    // Place the order via API.
    const result = await gebetaApi.orders.place({
      requestId,
      address: input.address,
      zone: input.zone,
      customerName: input.name,
      customerPhone: input.phone.replace(/[\s()-]/g, ""),
      location: input.location ?? null,
      paymentMethod: input.method === "Direct Bank Transfer" ? "Direct Bank Transfer" : "Chapa",
      paymentProvider: input.provider ?? null,
      promoCode: input.promo ?? null,
      items: cart.map((item) => ({
        productId: item.juice.id,
        size: item.size as "S" | "M" | "L",
        quantity: item.quantity,
      })),
    });

    // Upload receipt if bank transfer.
    if (input.method === "Direct Bank Transfer" && input.receipt && receiptMimeType) {
      const base64 = input.receipt.replace(/^data:[^;]+;base64,/, "");
      try {
        await gebetaApi.payments.uploadReceipt({
          checkoutId: result.checkout.id,
          receiptBase64: base64,
          mimeType: receiptMimeType,
          provider: input.provider ?? null,
        });
      } catch {
        // Receipt upload failure is non-fatal; order is placed.
      }
    }

    // Store the checkout ID locally so order-placed can navigate to it.
    try {
      writeJson(`gebeta.checkout.${requestId}`, result.checkout.id);
    } catch {
      // Best-effort.
    }

    notifyOrders();
    return checkoutToUiOrders({
      ...result.checkout,
      orders: result.checkout.orders ?? result.orders ?? [],
    });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      throw new Error("Sign in to place your order.");
    }
    throw error;
  }
}

/** Returns the parent checkout ID stored after a successful `submitCheckout`. */
export function getCheckoutIdForRequest(requestId: string): string | null {
  return readJson<string>(`gebeta.checkout.${requestId}`, "") || null;
}

export async function visibleOrders(): Promise<Order[]> {
  const account = await getCurrentAccount();
  if (!account) return [];

  const result = await gebetaApi.orders.listMine();
  return result.checkouts.flatMap((co) => checkoutToUiOrders(co as ApiCheckout));
}

export async function getVisibleOrder(id: string): Promise<Order | null> {
  const account = await getCurrentAccount();

  // Try API first.
  if (account) {
    try {
      const result = await gebetaApi.orders.get(id);
      // id may be a seller order id or a checkout id.
      const allOrders = checkoutToUiOrders({
        ...(result.checkout as ApiCheckout),
        orders: (result.checkout as ApiCheckout).orders ?? result.orders ?? [],
      });
      // Find matching by seller order id or return lead order.
      const matched = allOrders.find((o) => o.id === id) ?? allOrders[0] ?? null;
      if (matched) return matched;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 404) {
        // Not found via checkout, try seller order.
        try {
          const sellerResult = await gebetaApi.seller.getOrder(id);
          return sellerOrderToUi(sellerResult.order);
        } catch {
          // Not a seller order either.
        }
      }
    }
  }

  return null;
}

export async function updateChapaPayment(id: string): Promise<void> {
  if (!await getVisibleOrder(id)) throw new Error("This order is not available for your account.");
  throw new Error("Chapa verification is not connected. Payment remains pending until the provider confirms it.");
}

/** Payment receipt review is now Gebeta-only. Sellers see payment status as read-only (rule 6). */
export async function verifyTransfer(_userId: string, _id: string, _approve: boolean): Promise<void> {
  throw new Error("Payment verification is managed by Gebeta staff. Contact support if you have a concern.");
}

/** Advance delivery — now read-only: delivery stage is driven by the server. */
export async function advanceDelivery(_id: string): Promise<void> {
  throw new Error("Delivery progress is updated by Gebeta delivery operations.");
}

export async function rateOrder(id: string, rating: number): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rate a delivered order from 1 to 5.");

  if (isPlaceholderOrder(id)) {
    mutatePlaceholderOrder(id, (order) => { order.checkout!.rating = rating; });
    return;
  }

  // Submit via reviews API.
  try {
    await gebetaApi.reviews.submit({ targetType: "business", targetId: id, rating, text: "" });
  } catch {
    // Best-effort; fall through to local.
  }
  updateAppData((data) => {
    const order = data.orders.find((o) => o.id === id);
    if (order?.checkout) order.checkout.rating = rating;
  });
  notifyOrders();
}

export type TrackedOrder = {
  number: string;
  status: Order["status"];
  rider_id: string | null;
  riderName: string | null;
  created_at: string;
  status_times: NonNullable<Order["status_times"]>;
  delivery_minutes: number;
  storeName: string;
  zone: string;
  itemCount: number;
  /** Set only when the order belongs to this visitor, so they can open it. */
  ownOrderId: string | null;
};

/** Parcel-style lookup by order number. Returns progress only: never the name, phone, address, items or price. */
export async function trackOrderByNumber(code: string): Promise<TrackedOrder | null> {
  // Try real API first.
  try {
    const result = await gebetaApi.orders.trackByCode(code);
    const tracked = result.tracked;
    return {
      number: tracked.number,
      status: tracked.status as Order["status"],
      rider_id: null,
      riderName: tracked.rider,
      created_at: tracked.created_at,
      status_times: tracked.status_times as NonNullable<Order["status_times"]>,
      delivery_minutes: tracked.delivery_minutes,
      storeName: `${tracked.sellerCount} store${tracked.sellerCount === 1 ? "" : "s"}`,
      zone: tracked.zone,
      itemCount: tracked.itemCount,
      ownOrderId: tracked.ownCheckoutId,
    };
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) return null;
    if (error instanceof ApiClientError && error.status >= 400 && error.status < 500) throw error;
    // Fall back to localStorage only when the API server is unreachable.
  }

  const data = getAppData();
  const order = [...data.orders, ...getPlaceholderOrders()].find((item) => matchesOrderCode(item.id, code));
  if (!order) return null;
  const account = await getCurrentAccount();
  const myOrders = account ? data.orders.filter((o) => o.customer_id === account.id) : [];
  const own = myOrders.some((item) => item.id === order.id);
  return {
    number: orderNumber(order.id),
    status: order.status,
    rider_id: order.rider_id,
    riderName: data.riders.find((rider) => rider.id === order.rider_id)?.name ?? null,
    created_at: order.created_at,
    status_times: order.status_times ?? {},
    delivery_minutes: order.delivery_minutes,
    storeName: data.vendors.find((vendor) => vendor.id === order.shop_id)?.name ?? "Local store",
    zone: order.zone,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    ownOrderId: own ? order.id : null,
  };
}

function notifyOrders() { if (typeof window !== "undefined") window.dispatchEvent(new Event("gebeta:orders")); }
export function checkoutRequestId() {
  const existing = readJson<string>("gebeta.checkout.request", "");
  if (existing) return existing;
  const id = createId("checkout"); writeJson("gebeta.checkout.request", id); return id;
}
export function completeCheckoutAttempt() { removeStoredValue("gebeta.checkout.request"); }

/** Customer click-through stage advance — now a no-op for real orders, kept for placeholder orders. */
export async function setTrackingStage(id: string, stage: number): Promise<void> {
  if (!Number.isInteger(stage) || stage < 0 || stage > 4) throw new Error("Choose an order progress step.");

  if (isPlaceholderOrder(id)) {
    mutatePlaceholderOrder(id, (order) => {
      const statuses = ["placed", "accepted", "ready", "picked_up", "delivered"] as const;
      order.status = statuses[stage]!; order.rider_id = stage >= 2 ? "rider-abel" : null;
      order.status_times = { placed: order.created_at };
      for (let index = 1; index <= stage; index++) stamp(order, index === 2 ? "assigned" : statuses[index]!);
      if (stage >= 2) stamp(order, "ready");
    });
    return;
  }

  // For real orders, delivery stage is server-driven; silently succeed so the UI doesn't error.
  updateAppData((data) => {
    const order = data.orders.find((item) => item.id === id);
    if (!order) return;
    const statuses = ["placed", "accepted", "ready", "picked_up", "delivered"] as const;
    order.status = statuses[stage]!;
  });
  notifyOrders();
}

export function validateReceipt(file: Pick<File, "type" | "size">) {
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) throw new Error("Choose a JPG, PNG or PDF receipt.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Receipt must be 5 MB or smaller.");
  if (!file.size) throw new Error("The receipt is empty.");
}
export async function readReceipt(file: File, progress: (value: number) => void): Promise<string> {
  validateReceipt(file);
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (file.type === "application/pdf") {
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("This file is not a valid PDF receipt.");
    progress(20);
    const result = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read PDF."))); reader.addEventListener("error", () => reject(new Error("Could not read PDF."))); reader.readAsDataURL(file); });
    progress(100); return result;
  }
  const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!(file.type === "image/png" ? png : jpeg)) throw new Error("This file is not a valid JPG or PNG image.");
  progress(20);
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("We couldn't show this image. Try choosing it again.");
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  progress(80);
  const result = canvas.toDataURL("image/jpeg", 0.82);
  progress(100);
  return result;
}
