import crypto from "node:crypto";
import { prisma } from "../db/prisma";
import { normalizePromo } from "../../lib/commerce";
import { deriveAggregateCheckoutStatus, deriveLegacyCheckoutStatus } from "../delivery/tracking-domain";
import {
  CURRENCY,
  PAYMENT_METHODS,
  PHONE_PATTERN,
  paymentProviderFor,
  resolveUnitPrice,
  TRANSFER_PROVIDER_IDS,
  zoneSurcharge,
  quoteTotals,
  type CartQuote,
  type PricedItem,
  type SellerQuote,
  type Size,
} from "./pricing";

export type OrderStatus = "placed" | "accepted" | "ready" | "picked_up" | "delivered" | "cancelled";
const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: ["picked_up"],
  picked_up: ["delivered"],
  delivered: [],
  cancelled: [],
};
/** Mirrors ALLOWED_OWNER_TRANSITIONS in `src/services/dashboard/business-order-rules.ts`. */
const OWNER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: [],
  picked_up: [],
  delivered: [],
  cancelled: [],
};
const GEBETA_ROLES = ["super_admin", "manager"] as const;

export class OrderError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

const CHECKOUT_INCLUDE = {
  orders: {
    orderBy: { createdAt: "asc" as const },
    include: {
      business: { select: { name: true } },
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" as const } },
      deliveryAssignment: { select: { status: true, riderId: true } },
    },
  },
  payment: true,
} as const;

const CHECKOUT_ORDER_SELECT = {
  id: true,
  parentCode: true,
  customerId: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  paymentProvider: true,
  customerName: true,
  customerPhone: true,
  address: true,
  zone: true,
  subtotal: true,
  deliveryFee: true,
  discount: true,
  serviceFee: true,
  total: true,
  createdAt: true,
} as const;

export type CartItemInput = { productId: string; size?: Size | null; quantity: number };
export type CheckoutInput = {
  customerId: string;
  requestId: string;
  address: string;
  zone: string;
  customerName: string;
  customerPhone: string;
  location?: { lat: number; lng: number } | null;
  paymentMethod: string;
  paymentProvider?: string | null;
  promoCode?: string | null;
  items: CartItemInput[];
};

function isGebeta(roles: readonly string[]) {
  return roles.some((role) => (GEBETA_ROLES as readonly string[]).includes(role));
}
function hashPayload(payload: unknown) {
  const json = JSON.stringify(payload, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.keys(value as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((sorted, key) => {
          sorted[key] = (value as Record<string, unknown>)[key];
          return sorted;
        }, {})
      : value,
  );
  return crypto.createHash("sha256").update(json).digest("hex");
}
function derivedParentCode(id: string) {
  return /^\d{11}$/.test(id) ? id : id.slice(-10).toUpperCase();
}
function deriveCheckoutStatus(statuses: string[]): OrderStatus {
  return deriveLegacyCheckoutStatus(statuses);
}

async function platformServiceFee() {
  const config = await prisma.feeConfig.findUnique({ where: { key: "platform" } });
  return config?.serviceFee ?? 0;
}

type LoadedProduct = {
  id: string;
  businessId: string;
  name: string;
  image: string | null;
  price: number;
  sizePrices: string | null;
  stock: number | null;
  business: { id: string; name: string; deliveryFee: number; deliveryMinutes: number };
  category: { name: string } | null;
};

async function loadProducts(productIds: string[]): Promise<Map<string, LoadedProduct>> {
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, available: true, business: { status: "active" } },
    include: {
      business: { select: { id: true, name: true, deliveryFee: true, deliveryMinutes: true } },
      category: { select: { name: true } },
    },
  });
  return new Map(products.map((product) => [product.id, product]));
}

type PromotionSnapshot = {
  promotionId: string | null;
  code: string;
  valid: boolean;
  discountType: "percent" | "fixed" | null;
  discountValue: number | null;
  businessId: string | null;
  message: string;
};

/**
 * Server-authoritative pricing: seller price (size-resolved), seller delivery fee + zone
 * surcharge, Gebeta service fee and promotion discount — never client-submitted prices.
 */
async function priceCart(input: {
  items: CartItemInput[];
  zone: string;
  promoCode?: string | null;
  serviceFeePerSeller: number;
  validateStock?: boolean;
}): Promise<{ quote: CartQuote; promotion: PromotionSnapshot }> {
  if (!input.items.length) {
    throw new OrderError("EMPTY_CART", "Cart cannot be empty.", 400);
  }
  const area = zoneSurcharge(input.zone);
  const productIds = [...new Set(input.items.map((item) => item.productId))];
  const productMap = await loadProducts(productIds);
  const groups = new Map<string, { business: LoadedProduct["business"]; subtotal: number; deliveryMinutes: number; items: PricedItem[]; quantities: Map<string, number> }>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      throw new OrderError("INVALID_QUANTITY", "Quantity must be an integer between 1 and 20.", 400);
    }
    const product = productMap.get(item.productId);
    if (!product) {
      throw new OrderError(
        "PRODUCT_UNAVAILABLE",
        `Product "${item.productId}" is no longer available. Remove it from your cart and add the current item.`,
        409,
      );
    }
    if (input.validateStock && product.stock !== null && product.stock < item.quantity) {
      throw new OrderError("PRODUCT_UNAVAILABLE", "One or more products are out of stock.", 409);
    }
    const unitPrice = resolveUnitPrice(product, item.size ?? null, product.category?.name ?? null);
    const group: { business: LoadedProduct["business"]; subtotal: number; deliveryMinutes: number; items: PricedItem[]; quantities: Map<string, number> } =
      groups.get(product.businessId) ??
      {
        business: product.business,
        subtotal: 0,
        deliveryMinutes: product.business.deliveryMinutes + area.minutes,
        items: [],
        quantities: new Map<string, number>(),
      };
    group.subtotal += unitPrice * item.quantity;
    group.items.push({
      productId: product.id,
      businessId: product.businessId,
      name: product.name,
      image: product.image,
      size: item.size ?? null,
      quantity: item.quantity,
      unitPrice,
      currency: CURRENCY,
    });
    group.quantities.set(product.id, (group.quantities.get(product.id) ?? 0) + item.quantity);
    groups.set(product.businessId, group);
  }
  // Promotion scope mirrors `promoDetails` in `src/lib/delivery.ts`: vendor-bound coupon,
  // minimum subtotal against that vendor's cart share, discount capped at that vendor's subtotal.
  const promotion: PromotionSnapshot = {
    promotionId: null,
    code: "",
    valid: false,
    discountType: null,
    discountValue: null,
    businessId: null,
    message: "",
  };
  const normalizedPromo = normalizePromo(input.promoCode ?? "");
  if (normalizedPromo) {
    promotion.code = normalizedPromo;
    const promo = await prisma.promotion.findUnique({ where: { code: normalizedPromo } });
    if (!promo || !promo.active) {
      promotion.message = "That promo code is not recognised.";
    } else if (promo.expiresAt && promo.expiresAt < new Date()) {
      throw new OrderError("PROMO_EXPIRED", "Promotion code has expired.", 409);
    } else if (promo.maxUses !== null) {
      const used = await prisma.promotionRedemption.count({ where: { promotionId: promo.id } });
      if (used >= promo.maxUses) throw new OrderError("PROMO_EXHAUSTED", "Promotion usage limit reached.", 409);
    }
    if (promo && promo.active) {
      const cartSubtotal = [...groups.values()].reduce((sum, group) => sum + group.subtotal, 0);
      if (!promo.businessId) {
        // Gebeta platform-wide promotion: minimum applies to the whole cart and the
        // discount is capped at the cart subtotal, then allocated across seller orders.
        if (cartSubtotal < promo.minSubtotal) {
          promotion.message = `Add ${promo.minSubtotal - cartSubtotal} ETB more to use ${normalizedPromo}.`;
        } else {
          promotion.promotionId = promo.id;
          promotion.valid = true;
          promotion.discountType = promo.discountType === "percent" ? "percent" : "fixed";
          promotion.discountValue = promo.discountValue;
          promotion.businessId = null;
          const raw =
            promo.discountType === "percent"
              ? Math.round((cartSubtotal * promo.discountValue) / 100)
              : promo.discountValue;
          promotion.message = `${Math.min(cartSubtotal, raw)} ETB Gebeta promotion applied.`;
        }
      } else {
        const targetGroup = [...groups.values()].find((group) => group.business.id === promo.businessId);
        if (!targetGroup) {
          promotion.message = "This code belongs to a store that is not in your cart.";
        } else if (targetGroup.subtotal < promo.minSubtotal) {
          promotion.message = `Add ${promo.minSubtotal - targetGroup.subtotal} ETB more from this store to use ${normalizedPromo}.`;
        } else {
          promotion.promotionId = promo.id;
          promotion.valid = true;
          promotion.discountType = promo.discountType === "percent" ? "percent" : "fixed";
          promotion.discountValue = promo.discountValue;
          promotion.businessId = promo.businessId;
          promotion.message =
            promo.discountType === "percent"
              ? `${Math.round((targetGroup.subtotal * promo.discountValue) / 100)} ETB store discount applied.`
              : `${promo.discountValue} ETB store discount applied.`;
        }
      }
    }
  }
  // Gebeta platform promotions are allocated across seller orders (capped at each
  // seller's subtotal) so per-seller snapshots and parent totals stay exact.
  let platformDiscountRemaining = 0;
  if (promotion.valid && promotion.businessId === null && promotion.discountValue !== null) {
    const cartSubtotal = [...groups.values()].reduce((sum, group) => sum + group.subtotal, 0);
    const raw =
      promotion.discountType === "percent"
        ? Math.round((cartSubtotal * promotion.discountValue) / 100)
        : promotion.discountValue;
    platformDiscountRemaining = Math.max(0, Math.min(cartSubtotal, raw));
  }
  const sellerQuotes: SellerQuote[] = [...groups.values()].map((group) => {
    const subtotal = group.subtotal;
    let discount = 0;
    if (promotion.valid && promotion.businessId === group.business.id && promotion.discountValue !== null) {
      const raw =
        promotion.discountType === "percent"
          ? Math.round((subtotal * promotion.discountValue) / 100)
          : promotion.discountValue;
      discount = Math.min(subtotal, raw);
    } else if (platformDiscountRemaining > 0) {
      discount = Math.min(subtotal, platformDiscountRemaining);
      platformDiscountRemaining -= discount;
    }
    const deliveryFee = group.business.deliveryFee + area.fee;
    const serviceFee = input.serviceFeePerSeller;
    return {
      businessId: group.business.id,
      businessName: group.business.name,
      subtotal,
      deliveryFee,
      discount,
      serviceFee,
      total: subtotal + deliveryFee + serviceFee - discount,
      deliveryMinutes: group.deliveryMinutes,
      items: group.items,
    };
  });
  return { quote: { groups: sellerQuotes, currency: CURRENCY, ...quoteTotals(sellerQuotes) }, promotion };
}

export async function quoteCheckout(input: {
  items: CartItemInput[];
  zone: string;
  promoCode?: string | null;
}): Promise<{ quote: CartQuote; promotion: PromotionSnapshot }> {
  const serviceFeePerSeller = await platformServiceFee();
  const { quote, promotion } = await priceCart({
    items: input.items,
    zone: input.zone,
    promoCode: input.promoCode,
    serviceFeePerSeller,
  });
  return { quote, promotion };
}

function validateCheckoutInput(input: CheckoutInput) {
  if (!input.items.length) {
    throw new OrderError("EMPTY_CART", "Cart cannot be empty.", 400);
  }
  if (input.address.trim().length < 5) {
    throw new OrderError("INVALID_ADDRESS", "Provide a valid delivery address.", 400);
  }
  if (input.customerName.trim().length < 2) {
    throw new OrderError("INVALID_NAME", "Provide the customer name for this order.", 400);
  }
  if (!PHONE_PATTERN.test(input.customerPhone.replace(/[\s()-]/g, ""))) {
    throw new OrderError("INVALID_PHONE", "Use an Ethiopian phone number, e.g. +251911234567.", 400);
  }
  zoneSurcharge(input.zone);
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.paymentMethod)) {
    throw new OrderError("INVALID_PAYMENT_METHOD", "Choose a supported payment method.", 400);
  }
  if (input.paymentMethod === "Direct Bank Transfer") {
    if (!(TRANSFER_PROVIDER_IDS as readonly string[]).includes(input.paymentProvider ?? "")) {
      throw new OrderError("INVALID_PAYMENT_PROVIDER", "Choose a bank or wallet.", 400);
    }
  }
  if (input.location && (input.location.lat < -90 || input.location.lat > 90 || input.location.lng < -180 || input.location.lng > 180)) {
    throw new OrderError("INVALID_LOCATION", "Provide a valid delivery location.", 400);
  }
}

/**
 * Places one parent checkout with N seller orders, snapshots, the centralized Gebeta
 * payment record and inventory decrements — all inside a single DB transaction.
 */
export async function placeCheckout(input: CheckoutInput) {
  validateCheckoutInput(input);
  const payload = {
    items: input.items.map((item) => ({ productId: item.productId, size: item.size ?? null, quantity: item.quantity })),
    address: input.address.trim(),
    zone: input.zone.trim(),
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.replace(/[\s()-]/g, ""),
    paymentMethod: input.paymentMethod,
    paymentProvider: input.paymentProvider ?? null,
    promoCode: normalizePromo(input.promoCode ?? ""),
    location: input.location ?? null,
  };
  const requestHash = hashPayload(payload);
  const existing = await prisma.checkout.findUnique({
    where: { requestId_customerId: { requestId: input.requestId, customerId: input.customerId } },
    include: CHECKOUT_INCLUDE,
  });
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new OrderError("PAYLOAD_MISMATCH", "Checkout details changed. Start a new checkout attempt.", 409);
    }
    return {
      checkout: existing,
      orders: existing.orders,
      payment: existing.payment,
    };
  }
  const serviceFeePerSeller = await platformServiceFee();
  const { quote, promotion } = await priceCart({
    items: input.items,
    zone: input.zone,
    promoCode: input.promoCode,
    serviceFeePerSeller,
    validateStock: true,
  });
  const paymentStatus = "PENDING";
  const result = await prisma.$transaction(async (tx) => {
    const checkout = await tx.checkout.create({
      data: {
        requestId: input.requestId,
        requestHash,
        parentCode: crypto.randomBytes(5).toString("hex").toUpperCase(),
        customerId: input.customerId,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        address: payload.address,
        zone: payload.zone,
        locationLat: input.location?.lat ?? null,
        locationLng: input.location?.lng ?? null,
        paymentMethod: input.paymentMethod,
        paymentProvider: payload.paymentProvider,
        promoCode: promotion.valid ? promotion.code : null,
        status: "placed",
        paymentStatus,
        subtotal: quote.subtotal,
        deliveryFee: quote.deliveryFee,
        discount: quote.discount,
        serviceFee: quote.serviceFee,
        total: quote.total,
      },
    });
    const saved = await tx.checkout.update({
      where: { id: checkout.id },
      data: { parentCode: derivedParentCode(checkout.id) },
    });
    const createdOrders = [];
    for (const group of quote.groups) {
      const order = await tx.order.create({
        data: {
          requestId: input.requestId,
          customerId: input.customerId,
          businessId: group.businessId,
          checkoutId: saved.id,
          status: "placed",
          address: payload.address,
          zone: payload.zone,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          subtotal: group.subtotal,
          deliveryFee: group.deliveryFee,
          discount: group.discount,
          serviceFee: group.serviceFee,
          total: group.total,
          deliveryMinutes: group.deliveryMinutes,
          items: {
            create: group.items.map((item) => ({
              productId: item.productId,
              businessId: item.businessId,
              name: item.name,
              image: item.image,
              size: item.size,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              sellerDiscount: 0,
              gebetaDiscount: 0,
              finalPrice: item.unitPrice,
              promotionId: promotion.valid && promotion.promotionId ? promotion.promotionId : null,
              currency: item.currency,
            })),
          },
          statusEvents: {
            create: { status: "placed", actorId: input.customerId, note: "Order placed" },
          },
        },
        include: { items: true, statusEvents: true },
      });
      createdOrders.push(order);
      for (const [productId, quantity] of groupQuantities(group)) {
        const stockRow = await tx.product.findUnique({ where: { id: productId }, select: { stock: true } });
        await tx.product.update({
          where: { id: productId },
          data: {
            sold: { increment: quantity },
            ...(stockRow?.stock === null || stockRow?.stock === undefined ? {} : { stock: { decrement: quantity } }),
          },
        });
      }
    }
    if (promotion.valid && promotion.promotionId && quote.discount > 0) {
      // Re-validate usage inside the transaction so concurrent checkouts cannot both
      // redeem the last allowed use (the pre-transaction check is a fast path only).
      const promoRow = await tx.promotion.findUnique({
        where: { id: promotion.promotionId },
        select: { maxUses: true },
      });
      if (promoRow && promoRow.maxUses !== null) {
        const usedNow = await tx.promotionRedemption.count({ where: { promotionId: promotion.promotionId } });
        if (usedNow >= promoRow.maxUses) {
          throw new OrderError("PROMO_EXHAUSTED", "Promotion usage limit reached.", 409);
        }
      }
      await tx.promotionRedemption.create({
        data: {
          promotionId: promotion.promotionId,
          userId: input.customerId,
          orderId: createdOrders[0]!.id,
          discount: quote.discount,
        },
      });
    }
    const payment = await tx.payment.create({
      data: {
        checkoutId: saved.id,
        orderId: createdOrders[0]!.id,
        provider: paymentProviderFor(input.paymentMethod),
        amount: quote.total,
        status: paymentStatus,
        reference: `PAY-${saved.parentCode}`,
        receiptProvider: payload.paymentProvider,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.customerId,
        action: "checkout.created",
        resource: "checkout",
        resourceId: saved.id,
        metadata: JSON.stringify({ parentCode: saved.parentCode, total: quote.total, sellerOrders: createdOrders.length }),
      },
    });
    await tx.notification.create({
      data: {
        userId: input.customerId,
        type: "order.placed",
        title: "Order placed",
        body: `Your order #GBT${saved.parentCode} has been received.`,
        data: JSON.stringify({ checkoutId: saved.id, parentCode: saved.parentCode }),
      },
    });
    const sellerUserIds = [
      ...new Set(
        (
          await tx.business.findMany({
            where: { id: { in: quote.groups.map((group) => group.businessId) }, ownerId: { not: null } },
            select: { ownerId: true },
          })
        )
          .map((business) => business.ownerId)
          .filter((ownerId): ownerId is string => Boolean(ownerId)),
      ),
    ];
    if (sellerUserIds.length > 0) {
      await tx.notification.createMany({
        data: sellerUserIds.map((ownerId) => ({
          userId: ownerId,
          type: "order.placed",
          title: "New order received",
          body: `A new order #GBT${saved.parentCode} needs your confirmation.`,
          data: JSON.stringify({ checkoutId: saved.id, parentCode: saved.parentCode }),
        })),
      });
    }
    return { checkout: saved, orders: createdOrders, payment };
  }, { maxWait: 15_000, timeout: 45_000 });
  return result;
}

function groupQuantities(group: SellerQuote) {
  const quantities = new Map<string, number>();
  for (const item of group.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  return quantities;
}

export async function listCustomerOrders(customerId: string) {
  return prisma.order.findMany({
    where: { customerId },
    include: {
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
      checkout: { select: CHECKOUT_ORDER_SELECT },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function listCustomerCheckouts(customerId: string) {
  return prisma.checkout.findMany({
    where: { customerId },
    include: {
      orders: { include: { items: true }, orderBy: { createdAt: "asc" } },
      payment: true,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

async function resolveCheckout(reference: string) {
  const checkout = await prisma.checkout.findUnique({ where: { id: reference }, include: CHECKOUT_INCLUDE });
  if (checkout) return checkout;

  // Also allow resolving from a child seller Order.id to its unified parent Checkout.
  const child = await prisma.order.findUnique({
    where: { id: reference },
    select: { checkoutId: true },
  });
  if (child?.checkoutId) {
    const byChild = await prisma.checkout.findUnique({ where: { id: child.checkoutId }, include: CHECKOUT_INCLUDE });
    if (byChild) return byChild;
  }

  const normalized = reference
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^GBT/, "");
  if (normalized.length < 6) return null;
  return prisma.checkout.findUnique({ where: { parentCode: normalized }, include: CHECKOUT_INCLUDE });
}

/** Parent checkout detail: the owning customer and Gebeta staff see everything, an owning seller sees their seller orders. */
export async function getCheckoutDetail(input: { reference: string; actorId: string; actorRoles: readonly string[] }) {
  const checkout = await resolveCheckout(input.reference);
  if (!checkout) throw new OrderError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  const isStaff = isGebeta(input.actorRoles);
  if (checkout.customerId === input.actorId || isStaff) {
    return { checkout, orders: checkout.orders, payment: checkout.payment };
  }
  const owned = await prisma.business.findMany({
    where: { ownerId: input.actorId },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((business) => business.id));
  const scopedOrders = checkout.orders.filter((order) => ownedIds.has(order.businessId));
  if (!scopedOrders.length) {
    throw new OrderError("FORBIDDEN", "You do not have permission to view this order.", 403);
  }
  return {
    checkout,
    orders: scopedOrders,
    payment: checkout.payment
      ? {
        id: checkout.payment.id,
        status: checkout.payment.status,
        provider: checkout.payment.provider,
        amount: checkout.payment.amount,
        reference: checkout.payment.reference,
        paymentStatus: checkout.payment.status,
      }
      : null,
  };
}

export async function cancelCheckout(input: { checkoutId: string; actorId: string; actorRoles: readonly string[]; reason: string }) {
  const reason = input.reason.trim();
  if (reason.length < 3) {
    throw new OrderError("CANCELLATION_REASON_REQUIRED", "Provide a reason for cancelling this order.", 400);
  }
  const checkout = await prisma.checkout.findUnique({
    where: { id: input.checkoutId },
    include: { orders: true, payment: true },
  });
  if (!checkout) throw new OrderError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  const isStaff = isGebeta(input.actorRoles);
  if (checkout.customerId !== input.actorId && !isStaff) {
    throw new OrderError("FORBIDDEN", "You do not have permission to cancel this order.", 403);
  }
  const cancellable = checkout.orders.filter((order) => order.status === "placed" || order.status === "accepted");
  if (!cancellable.length) {
    throw new OrderError("INVALID_STATE", "This order can no longer be cancelled.", 409);
  }
  const cancelledBy = isStaff
    ? input.actorRoles.includes("super_admin")
      ? "super_admin"
      : "manager"
    : "customer";
  return prisma.$transaction(async (tx) => {
    for (const order of cancellable) {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "cancelled", cancelReason: reason, cancelledBy },
      });
      await tx.orderStatusEvent.create({
        data: { orderId: order.id, status: "cancelled", actorId: input.actorId, note: reason },
      });
    }
    const statuses = await tx.order.findMany({
      where: { checkoutId: checkout.id },
      select: { status: true },
    });
    if (checkout.payment?.status === "PAID") {
      await tx.refund.create({
        data: {
          orderId: cancellable[0]!.id,
          checkoutId: checkout.id,
          paymentId: checkout.payment.id,
          amount: checkout.payment.amount,
          reason,
          status: "requested",
        },
      });
    }
    const updated = await tx.checkout.update({
      where: { id: checkout.id },
      data: { status: deriveCheckoutStatus(statuses.map((row) => row.status)) },
      include: CHECKOUT_INCLUDE,
    });
    await tx.notification.create({
      data: {
        userId: checkout.customerId,
        type: "order.cancelled",
        title: "Order cancelled",
        body: `Your order #GBT${checkout.parentCode} was cancelled.`,
        data: JSON.stringify({ checkoutId: checkout.id, parentCode: checkout.parentCode, reason }),
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "checkout.cancelled",
        resource: "checkout",
        resourceId: checkout.id,
        metadata: JSON.stringify({ reason, cancelledBy }),
      },
    });
    return updated;
  }, { maxWait: 10000, timeout: 25000 });
}

export async function transitionOrderStatus(input: {
  orderId: string;
  nextStatus: OrderStatus;
  actorId: string;
  actorRoles: readonly string[];
  note?: string;
  reason?: string;
  /** "checkout" updates all eligible sibling seller orders under the same parent Checkout (default for admins). */
  scope?: "single" | "checkout";
}) {
  let order = await prisma.order.findUnique({ where: { id: input.orderId }, include: { checkout: true } });
  if (!order) {
    // Allow callers to pass a parent Checkout ID directly.
    const checkout = await prisma.checkout.findUnique({
      where: { id: input.orderId },
      include: { orders: { orderBy: { createdAt: "asc" }, take: 1 } },
    });
    if (checkout?.orders[0]) {
      order = { ...checkout.orders[0], checkout };
    }
  }
  if (!order) {
    throw new OrderError("ORDER_NOT_FOUND", "Order not found.", 404);
  }
  const isAdmin = input.actorRoles.includes("super_admin") || input.actorRoles.includes("manager");
  const isDelivery = input.actorRoles.includes("delivery");
  const propagateCheckout = Boolean(
    order.checkoutId &&
      ((isAdmin && input.scope !== "single") || (isAdmin && input.scope === "checkout")),
  );
  const allowed = ALLOWED_TRANSITIONS[order.status as OrderStatus] ?? [];
  if (!propagateCheckout && !allowed.includes(input.nextStatus)) {
    throw new OrderError(
      "INVALID_TRANSITION",
      `Cannot transition order from ${order.status} to ${input.nextStatus}.`,
      409,
    );
  }
  const isSellerOwner = await (async () => {
    if (isAdmin) return false;
    const business = await prisma.business.findUnique({ where: { id: order.businessId } });
    return business?.ownerId === input.actorId;
  })();
  if (input.nextStatus === "picked_up" || input.nextStatus === "delivered") {
    if (!isAdmin && !isDelivery) {
      throw new OrderError("FORBIDDEN", "Only delivery partners or admins can update delivery stages.", 403);
    }
    if (input.nextStatus === "picked_up" && order.paymentStatus !== "PAID") {
      throw new OrderError("PAYMENT_REQUIRED", "Complete payment verification before progressing delivery.", 409);
    }
    if (input.nextStatus === "picked_up" && !order.riderId) {
      throw new OrderError("RIDER_REQUIRED", "Assign a delivery partner before confirming pickup.", 409);
    }
  } else if (isAdmin) {
    // Gebeta staff may drive any remaining transition across the unified checkout.
  } else if (isSellerOwner) {
    if (!(OWNER_TRANSITIONS[order.status as OrderStatus] ?? []).includes(input.nextStatus)) {
      throw new OrderError("FORBIDDEN", "You can only accept, prepare or cancel your own orders.", 403);
    }
  } else if (order.customerId === input.actorId) {
    if (input.nextStatus !== "cancelled") {
      throw new OrderError("FORBIDDEN", "You can only cancel your own order.", 403);
    }
  } else {
    throw new OrderError("FORBIDDEN", "You do not have permission to update this order.", 403);
  }
  const reason = input.reason?.trim() ?? input.note?.trim() ?? "";
  if (input.nextStatus === "cancelled" && reason.length < 3) {
    throw new OrderError("CANCELLATION_REASON_REQUIRED", "Provide a reason for cancelling this order.", 400);
  }
  const cancelledBy = isAdmin
    ? input.actorRoles.includes("super_admin")
      ? "super_admin"
      : "manager"
    : isSellerOwner
      ? "seller"
      : order.customerId === input.actorId
        ? "customer"
        : "system";

  // Resolve target seller orders: admins propagate across the unified parent checkout
  // while keeping each seller's Order row, items, commission, and payout separate.
  const targetOrders = propagateCheckout && order.checkoutId
    ? (await prisma.order.findMany({
        where: { checkoutId: order.checkoutId },
        orderBy: { createdAt: "asc" },
      })).filter((row) => {
        if (input.nextStatus === "picked_up" && (row.paymentStatus !== "PAID" || !row.riderId)) return false;
        return (ALLOWED_TRANSITIONS[row.status as OrderStatus] ?? []).includes(input.nextStatus);
      })
    : [order];

  if (targetOrders.length === 0) {
    throw new OrderError(
      "INVALID_TRANSITION",
      `Cannot transition order from ${order.status} to ${input.nextStatus}.`,
      409,
    );
  }

  return prisma.$transaction(async (tx) => {
    let primaryUpdated: Awaited<ReturnType<typeof tx.order.update>> | null = null;
    for (const target of targetOrders) {
      const updated = await tx.order.update({
        where: { id: target.id },
        data: {
          status: input.nextStatus,
          ...(input.nextStatus === "cancelled" ? { cancelReason: reason, cancelledBy } : {}),
        },
        include: { items: true, statusEvents: { orderBy: { createdAt: "asc" } } },
      });
      if (target.id === order.id || !primaryUpdated) {
        primaryUpdated = updated;
      }
      await tx.orderStatusEvent.create({
        data: {
          orderId: target.id,
          status: input.nextStatus,
          actorId: input.actorId,
          note: (reason || input.note) ?? null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.actorId,
          action: "order.status_changed",
          resource: "order",
          resourceId: target.id,
          metadata: JSON.stringify({
            from: target.status,
            to: input.nextStatus,
            unifiedCheckout: propagateCheckout,
            updatedCount: targetOrders.length,
          }),
        },
      });
    }
    if (order.checkoutId) {
      const siblings = await tx.order.findMany({
        where: { checkoutId: order.checkoutId },
        select: { status: true },
      });
      await tx.checkout.update({
        where: { id: order.checkoutId },
        data: { status: deriveCheckoutStatus(siblings.map((row) => row.status)) },
      });
      await tx.notification.create({
        data: {
          userId: order.customerId,
          type: `order.${input.nextStatus}`,
          title: "Order update",
          body: `Order #GBT${order.checkout?.parentCode ?? ""} is now ${input.nextStatus.replace("_", " ")}.`,
          data: JSON.stringify({
            orderId: order.id,
            checkoutId: order.checkoutId,
            status: input.nextStatus,
            updatedCount: targetOrders.length,
          }),
        },
      });
    }
    return primaryUpdated!;
  }, { maxWait: 10000, timeout: 25000 });
}

/** Seller fulfillment queue: only orders for businesses owned by the acting seller. */
export async function listSellerOrders(input: { actorId: string; actorRoles: readonly string[] }) {
  const isAdmin = input.actorRoles.includes("super_admin");
  const businesses = await prisma.business.findMany({
    where: isAdmin ? {} : { ownerId: input.actorId },
    select: { id: true },
  });
  if (!isAdmin && !businesses.length) {
    throw new OrderError("NO_BUSINESS", "No shop is linked to your account yet.", 404);
  }
  return prisma.order.findMany({
    where: { businessId: { in: businesses.map((business) => business.id) } },
    include: {
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
      checkout: { select: CHECKOUT_ORDER_SELECT },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function getSellerOrder(input: { orderId: string; actorId: string; actorRoles: readonly string[] }) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: {
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
      checkout: { select: CHECKOUT_ORDER_SELECT },
    },
  });
  if (!order) throw new OrderError("ORDER_NOT_FOUND", "Order not found.", 404);
  if (isGebeta(input.actorRoles)) return order;
  const business = await prisma.business.findUnique({ where: { id: order.businessId } });
  if (business?.ownerId !== input.actorId) {
    throw new OrderError("FORBIDDEN", "You can only view orders for your own shop.", 403);
  }
  return order;
}

/** Gebeta admin oversight over every parent checkout and its payment. */
export async function listAdminCheckouts(input: {
  actorId: string;
  actorRoles: readonly string[];
  paymentStatus?: string;
  status?: string;
}) {
  if (!isGebeta(input.actorRoles)) {
    throw new OrderError("FORBIDDEN", "Only Gebeta staff can review all orders.", 403);
  }
  return prisma.checkout.findMany({
    where: {
      ...(input.paymentStatus ? { paymentStatus: input.paymentStatus.toUpperCase() } : {}),
      ...(input.status ? { status: input.status } : {}),
    },
    include: {
      orders: {
        include: {
          items: true,
          statusEvents: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
      payment: true,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

/** Progress-only tracking payload (audit rule: never expose name, phone, address, items, price, or raw GPS). */
export async function trackCheckoutByCode(input: { code: string; actorId?: string | null }) {
  const checkout = await resolveCheckout(input.code);
  if (!checkout) return null;
  const itemCount = checkout.orders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0,
  );
  const sellerCount = new Set(checkout.orders.map((order) => order.businessId)).size;
  const deliveryMinutes = checkout.orders.reduce((max, order) => Math.max(max, order.deliveryMinutes), 0);
  const aggregate = deriveAggregateCheckoutStatus(
    checkout.orders.map((order) => ({
      status: order.status,
      deliveryStatus: order.deliveryAssignment?.status ?? null,
      hasAssignedRider: Boolean(order.deliveryAssignment?.riderId),
    })),
  );
  return {
    number: `#GBT${checkout.parentCode}`,
    status: aggregate.status,
    aggregateStatus: aggregate.aggregateStatus,
    statusLabel: aggregate.label,
    statusSummary: aggregate.summary,
    hasIssue: aggregate.hasIssue,
    rider: null,
    created_at: checkout.createdAt.toISOString(),
    status_times: statusTimes(checkout.orders),
    delivery_minutes: deliveryMinutes,
    sellerCount,
    sellers: checkout.orders.map((order) => ({
      businessName: order.business?.name ?? "Store",
      status: order.status,
      deliveryStatus: order.deliveryAssignment?.status ?? null,
    })),
    zone: checkout.zone,
    itemCount,
    ownCheckoutId: input.actorId && checkout.customerId === input.actorId ? checkout.id : null,
    paymentStatus: checkout.paymentStatus,
  };
}

function statusTimes(orders: Array<{ id: string; statusEvents: Array<{ status: string; createdAt: Date }> }>) {
  const times: Record<string, string> = {};
  for (const order of orders) {
    const placed = order.statusEvents.find((event) => event.status === "placed")?.createdAt.toISOString();
    if (placed && !times.placed) times.placed = placed;
    for (const event of order.statusEvents) {
      if (!times[event.status]) times[event.status] = event.createdAt.toISOString();
    }
  }
  return times;
}
