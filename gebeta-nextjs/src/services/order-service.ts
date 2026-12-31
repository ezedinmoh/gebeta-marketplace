import { deliveryQuote, paymentMethods } from "@/lib/delivery";
import { unitPrice, type CartItem } from "@/lib/juices";
import { guestCustomerId } from "./checkout-config";
import { getAppData, updateAppData } from "./app-store";
import { createId } from "./storage";
import type { Order, OrderStatus, PlaceOrderInput, Rider } from "./types";
import { gebetaApi } from "@/lib/gebeta-api";
import { ApiClientError } from "@/lib/api-client";
import { sellerOrderToUi } from "./api-adapters";

/** Records when an order reached a stage, so tracking can show real times. */
export function stamp(order: Order, stage: OrderStatus | "assigned") {
  order.status_times = { ...order.status_times, [stage]: new Date().toISOString() };
}

function newestFirst(orders: Order[]): Order[] {
  return orders.toSorted((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
}

function requireRole(data: ReturnType<typeof getAppData>, userId: string, role: "seller" | "delivery") {
  const account = data.accounts.find((item) => item.id === userId);
  if (!account?.roles.includes(role)) throw new Error(`This workflow requires a ${role} account.`);
  return account;
}

export async function listCustomerOrders(userId: string): Promise<Order[]> {
  // Real API is authoritative — return its result directly (even when empty).
  try {
    const result = await gebetaApi.orders.listMine();
    return newestFirst(
      result.checkouts.flatMap((co) =>
        co.orders.map((o) => sellerOrderToUi(o, co)),
      ),
    );
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }
  return newestFirst(getAppData().orders.filter((order) => order.customer_id === userId));
}

export async function listSellerOrders(userId: string): Promise<Order[]> {
  // Try real API seller queue.
  try {
    const result = await gebetaApi.seller.listOrders();
    return newestFirst(result.orders.map((o) => sellerOrderToUi(o)));
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  const data = getAppData();
  requireRole(data, userId, "seller");
  const shops = new Set(data.vendors.filter((vendor) => vendor.ownerId === userId).map((vendor) => vendor.id));
  return newestFirst(data.orders.filter((order) => shops.has(order.shop_id)));
}

export async function listDeliveryOrders(userId: string): Promise<Order[]> {
  const data = getAppData();
  requireRole(data, userId, "delivery");
  return data.orders.filter((order) => ["accepted", "ready", "picked_up"].includes(order.status)).toSorted((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

export async function listRiders(userId: string): Promise<Rider[]> {
  const data = getAppData();
  requireRole(data, userId, "delivery");
  return data.riders.filter((rider) => rider.active).toSorted((a, b) => a.name.localeCompare(b.name));
}

export async function addRider(userId: string, name: string, email: string): Promise<Rider> {
  const data = getAppData();
  requireRole(data, userId, "delivery");
  if (name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter the rider's name and a valid email address.");
  if (data.riders.some((rider) => rider.email.toLowerCase() === email.trim().toLowerCase())) throw new Error("A rider already uses this email.");
  const rider: Rider = { id: createId("rider"), name: name.trim(), email: email.trim().toLowerCase(), active: true };
  updateAppData((data) => { data.riders.push(rider); });
  return rider;
}

export async function placeOrder(input: PlaceOrderInput, checkout?: Order["checkout"]): Promise<Order[]> {
  const data = getAppData();
  if (input.customerId !== guestCustomerId() && !data.accounts.some((account) => account.id === input.customerId)) throw new Error("This order does not belong to the current account.");
  if (input.address.trim().length < 5) throw new Error("Add a street, building, or nearby landmark.");
  if (![...paymentMethods, "Chapa", "Direct Bank Transfer"].includes(input.payment)) throw new Error("Choose a supported payment method.");
  const duplicate = data.orders.filter((order) => order.request_id === input.requestId && order.customer_id === input.customerId);
  if (duplicate.length) return newestFirst(duplicate);
  if (!input.items.length) throw new Error("Your cart is empty.");
  const cart: CartItem[] = input.items.map((item) => {
    const product = data.products.find((product) => product.id === item.productId && product.available !== false);
    if (!product) throw new Error("One of your products is no longer available. Refresh your cart and try again.");
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) throw new Error("Each product quantity must be between 1 and 20.");
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) throw new Error("Your cart has an invalid price. Refresh and try again.");
    if (!["S", "M", "L"].includes(item.size)) throw new Error("Choose a valid product size.");
    return { juice: product, size: item.size, quantity: item.quantity, unitPrice: unitPrice(product, item.size) };
  });
  const quote = deliveryQuote(cart, data.vendors, input.zone, input.promo);
  const createdAt = new Date().toISOString();
  const orders: Order[] = quote.groups.map((group) => ({
    id: createId("order"),
    customer_id: input.customerId,
    shop_id: group.vendorId,
    items: group.items.map((item) => ({ productId: item.juice.id, name: item.juice.name, size: item.size, quantity: item.quantity, unitPrice: item.unitPrice })),
    status: "placed",
    address: input.address.trim(),
    zone: input.zone,
    payment_method: input.payment,
    subtotal: group.subtotal - group.discount,
    delivery_fee: group.fee,
    delivery_minutes: group.minutes,
    rider_id: null,
    request_id: input.requestId,
    ...(input.payload ? { request_payload: input.payload } : {}),
    created_at: createdAt,
    status_times: { placed: createdAt },
    ...(checkout ? { checkout: { ...checkout } } : {}),
  }));
  updateAppData((data) => {
    data.orders.push(...orders);
    const key = data.accounts.some((account) => account.id === input.customerId) ? input.customerId : "guest";
    const shopping = data.shoppingByUser[key];
    if (shopping) { shopping.cart = []; shopping.hasOrder = true; }
  });
  return orders;
}

export async function progressOrder(userId: string, orderId: string, status: OrderStatus): Promise<void> {
  // Try real API first (seller can accept/ready/cancel).
  try {
    await gebetaApi.orders.transitionStatus(orderId, { status });
    return;
  } catch (error) {
    if (error instanceof ApiClientError && error.status !== 401) throw error;
  }

  // Fall back to localStorage.
  updateAppData((data) => {
    const order = data.orders.find((item) => item.id === orderId);
    if (!order) throw new Error("The order could not be found.");
    const seller = data.accounts.find((account) => account.id === userId && account.roles.includes("seller"));
    if (seller) {
      const shop = data.vendors.find((vendor) => vendor.id === order.shop_id && vendor.ownerId === userId);
      if (!shop) throw new Error("You can only manage orders for your own shop.");
      const allowed = (order.status === "placed" && ["accepted", "cancelled"].includes(status)) || (order.status === "accepted" && status === "ready");
      if (!allowed) throw new Error(`A ${order.status.replace("_", " ")} order cannot move to ${status.replace("_", " ")}.`);
      order.status = status;
      stamp(order, status);
      return;
    }
    requireRole(data, userId, "delivery");
    const allowed = (order.status === "ready" && status === "picked_up" && Boolean(order.rider_id)) || (order.status === "picked_up" && status === "delivered");
    if (!allowed) throw new Error("Assign a rider and follow the pickup sequence before updating this delivery.");
    order.status = status;
    stamp(order, status);
  });
}

export async function assignRider(userId: string, orderId: string, riderId: string): Promise<void> {
  updateAppData((data) => {
    requireRole(data, userId, "delivery");
    const order = data.orders.find((item) => item.id === orderId);
    const rider = data.riders.find((item) => item.id === riderId && item.active);
    if (!order || !rider) throw new Error("Choose an active rider for a valid order.");
    if (!["accepted", "ready"].includes(order.status)) throw new Error("Riders can only be assigned before pickup.");
    order.rider_id = rider.id;
    stamp(order, "assigned");
  });
}
