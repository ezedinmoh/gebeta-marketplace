import { prisma } from "../db/prisma";
import {
  calculateLocationFreshness,
  canTransitionDelivery,
  deriveAggregateCheckoutStatus,
  deriveLegacyCheckoutStatus,
  isValidCoordinatePair,
  MAX_PING_RATE_MS,
  TERMINAL_DELIVERY_STATUSES,
  type CheckoutTrackingSnapshotDTO,
  type DeliveryStatus,
  type TrackedDeliveryAssignmentDTO,
  type TrackedLocationDTO,
} from "./tracking-domain";

export class DeliveryError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "DeliveryError";
  }
}

const ADMIN_ROLES = ["super_admin", "manager"] as const;

function isAdmin(roles: readonly string[]) {
  return roles.some((r) => (ADMIN_ROLES as readonly string[]).includes(r));
}

function toLocationDTO(
  ping: {
    lat: number;
    lng: number;
    accuracy: number | null;
    heading: number | null;
    speed: number | null;
    recordedAt: Date | null;
    receivedAt: Date;
  } | null,
  nowMs: number = Date.now(),
): TrackedLocationDTO | null {
  if (!ping) return null;
  const fresh = calculateLocationFreshness(ping.receivedAt, nowMs);
  return {
    lat: ping.lat,
    lng: ping.lng,
    accuracy: ping.accuracy ?? null,
    heading: ping.heading ?? null,
    speed: ping.speed ?? null,
    recordedAt: ping.recordedAt ? ping.recordedAt.toISOString() : null,
    receivedAt: ping.receivedAt.toISOString(),
    freshness: fresh.freshness,
    isFresh: fresh.isFresh,
    ageSeconds: fresh.ageSeconds,
  };
}

export async function assignRiderToOrder(input: {
  orderId: string;
  riderId: string;
  actorRoles: readonly string[];
  lat?: number | null;
  lng?: number | null;
  accuracy?: number | null;
}) {
  const allowed =
    input.actorRoles.includes("super_admin") ||
    input.actorRoles.includes("manager") ||
    input.actorRoles.includes("delivery");
  if (!allowed) {
    throw new DeliveryError("FORBIDDEN", "Not authorized to assign deliveries.", 403);
  }

  const rider = await prisma.rider.findUnique({ where: { id: input.riderId } });
  if (!rider || !rider.active) {
    throw new DeliveryError("RIDER_UNAVAILABLE", "Rider not found or inactive.", 404);
  }

  return prisma.$transaction(async (tx) => {
    let order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: { id: true, checkoutId: true },
    });
    if (!order) {
      const checkout = await tx.checkout.findUnique({
        where: { id: input.orderId },
        include: { orders: { select: { id: true, checkoutId: true }, orderBy: { createdAt: "asc" }, take: 1 } },
      });
      if (checkout?.orders[0]) order = checkout.orders[0];
    }
    if (!order) {
      throw new DeliveryError("ORDER_NOT_FOUND", "Order not found.", 404);
    }
    const targetOrderIds = order.checkoutId
      ? (
          await tx.order.findMany({
            where: { checkoutId: order.checkoutId, status: { not: "cancelled" } },
            select: { id: true },
          })
        ).map((row) => row.id)
      : [order.id];
    const idsToAssign = targetOrderIds.length > 0 ? targetOrderIds : [order.id];
    let primaryAssignment = null;
    for (const targetOrderId of idsToAssign) {
      const upserted = await tx.deliveryAssignment.upsert({
        where: { orderId: targetOrderId },
        update: {
          riderId: rider.id,
          status: "assigned",
          assignedAt: new Date(),
          failedAt: null,
          failureReason: null,
        },
        create: { orderId: targetOrderId, riderId: rider.id, status: "assigned" },
      });
      if (targetOrderId === order.id || !primaryAssignment) primaryAssignment = upserted;
      await tx.order.update({
        where: { id: targetOrderId },
        data: { riderId: rider.id },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId: targetOrderId,
          status: "delivery_assigned",
          note: `Delivery partner ${rider.name} assigned`,
        },
      });
      if (isValidCoordinatePair(input.lat, input.lng)) {
        await tx.deliveryLocationPing.create({
          data: {
            assignmentId: upserted.id,
            orderId: targetOrderId,
            riderId: rider.id,
            lat: input.lat!,
            lng: input.lng!,
            accuracy: typeof input.accuracy === "number" && Number.isFinite(input.accuracy) ? input.accuracy : null,
            recordedAt: new Date(),
          },
        });
      }
    }
    const assignment = primaryAssignment!;
    return assignment;
  }, { maxWait: 10000, timeout: 25000 });
}

/**
 * Legacy helper kept for existing internal callers/tests.
 * Prefer `recordSecureLocationPing` for all API routes.
 */
export async function recordLocationPing(input: {
  orderId: string;
  riderId: string;
  assignmentId?: string | null;
  lat: number;
  lng: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  recordedAt?: Date | null;
}) {
  if (!isValidCoordinatePair(input.lat, input.lng)) {
    throw new DeliveryError("INVALID_COORDS", "Invalid latitude/longitude.", 400);
  }
  const now = new Date();
  return prisma.deliveryLocationPing.create({
    data: {
      orderId: input.orderId,
      assignmentId: input.assignmentId ?? null,
      riderId: input.riderId,
      lat: input.lat,
      lng: input.lng,
      accuracy: input.accuracy ?? null,
      heading: input.heading ?? null,
      speed: input.speed ?? null,
      recordedAt: input.recordedAt ?? null,
      receivedAt: now,
    },
  });
}

/**
 * Secure GPS ingestion:
 * 1. Derives rider strictly from the authenticated user (`actorId`), never from body `riderId`.
 * 2. Verifies the assignment exists, is active, and belongs to that rider (unless admin).
 * 3. Derives `orderId` from the assignment — never trusts body `orderId`.
 * 4. Validates coordinate ranges, optional telemetry, and rate limit.
 */
export async function recordSecureLocationPing(input: {
  actorId: string;
  actorRoles: readonly string[];
  assignmentId?: string | null;
  orderId?: string | null;
  lat: number;
  lng: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  recordedAt?: string | null;
}) {
  if (!isValidCoordinatePair(input.lat, input.lng)) {
    throw new DeliveryError("INVALID_COORDS", "Invalid latitude/longitude.", 400);
  }

  const admin = isAdmin(input.actorRoles);
  const isDelivery = input.actorRoles.includes("delivery");
  if (!admin && !isDelivery) {
    throw new DeliveryError("FORBIDDEN", "Only delivery partners or admins can record location pings.", 403);
  }

  const rider = await prisma.rider.findUnique({ where: { userId: input.actorId } });
  if (!admin && (!rider || !rider.active)) {
    throw new DeliveryError("RIDER_NOT_FOUND", "No active delivery partner profile is linked to your account.", 403);
  }

  let assignment = null;
  if (input.assignmentId) {
    assignment = await prisma.deliveryAssignment.findUnique({
      where: { id: input.assignmentId },
    });
  } else if (input.orderId) {
    assignment = await prisma.deliveryAssignment.findUnique({
      where: { orderId: input.orderId },
    });
  } else {
    throw new DeliveryError("MISSING_ASSIGNMENT", "assignmentId or orderId is required.", 400);
  }

  if (!assignment) {
    throw new DeliveryError("ASSIGNMENT_NOT_FOUND", "Delivery assignment not found.", 404);
  }

  if (TERMINAL_DELIVERY_STATUSES.has(assignment.status)) {
    throw new DeliveryError("ASSIGNMENT_INACTIVE", "Cannot submit GPS for a completed or cancelled assignment.", 409);
  }

  if (!admin && rider && assignment.riderId !== rider.id) {
    throw new DeliveryError("FORBIDDEN", "You cannot submit location updates for another rider's assignment.", 403);
  }

  // Throttle unreasonable update frequency per assignment
  const now = new Date();
  const latestPing = await prisma.deliveryLocationPing.findFirst({
    where: { assignmentId: assignment.id },
    orderBy: { receivedAt: "desc" },
    select: { receivedAt: true },
  });
  if (latestPing && now.getTime() - latestPing.receivedAt.getTime() < MAX_PING_RATE_MS) {
    throw new DeliveryError("RATE_LIMITED", "Location updates are being sent too frequently. Wait a moment before retrying.", 429);
  }

  let parsedRecordedAt: Date | null = null;
  if (input.recordedAt) {
    const d = new Date(input.recordedAt);
    if (!Number.isFinite(d.getTime())) {
      throw new DeliveryError("INVALID_TIMESTAMP", "Invalid recordedAt timestamp.", 400);
    }
    // Reject timestamps wildly in the future (> 5 minutes skew)
    if (d.getTime() > now.getTime() + 5 * 60_000) {
      throw new DeliveryError("INVALID_TIMESTAMP", "recordedAt cannot be in the future.", 400);
    }
    parsedRecordedAt = d;
  }

  const accuracy =
    typeof input.accuracy === "number" && Number.isFinite(input.accuracy) && input.accuracy >= 0 && input.accuracy <= 10_000
      ? input.accuracy
      : null;
  const heading =
    typeof input.heading === "number" && Number.isFinite(input.heading) && input.heading >= 0 && input.heading <= 360
      ? input.heading
      : null;
  const speed =
    typeof input.speed === "number" && Number.isFinite(input.speed) && input.speed >= 0 && input.speed <= 100
      ? input.speed
      : null;

  const ping = await prisma.deliveryLocationPing.create({
    data: {
      orderId: assignment.orderId,
      assignmentId: assignment.id,
      riderId: assignment.riderId,
      lat: input.lat,
      lng: input.lng,
      accuracy,
      heading,
      speed,
      recordedAt: parsedRecordedAt,
      receivedAt: now,
    },
  });

  return {
    id: ping.id,
    assignmentId: assignment.id,
    orderId: assignment.orderId,
    receivedAt: ping.receivedAt.toISOString(),
    location: toLocationDTO(ping, now.getTime()),
  };
}

export async function getLatestOrderLocation(orderId: string) {
  return prisma.deliveryLocationPing.findFirst({
    where: { orderId },
    orderBy: [{ receivedAt: "desc" }, { createdAt: "desc" }],
  });
}

/**
 * Authorized latest location read:
 * Allowed only for the owning customer, the assigned rider, or manager/super_admin.
 */
export async function getAuthorizedOrderLocation(input: {
  orderId: string;
  actorId: string;
  actorRoles: readonly string[];
}) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      customerId: true,
      status: true,
      deliveryAssignment: {
        select: {
          id: true,
          status: true,
          riderId: true,
          rider: { select: { id: true, name: true, userId: true } },
        },
      },
    },
  });
  if (!order) {
    throw new DeliveryError("ORDER_NOT_FOUND", "Order not found.", 404);
  }

  const admin = isAdmin(input.actorRoles);
  const isOwner = order.customerId === input.actorId;
  const isAssignedRider =
    order.deliveryAssignment?.rider?.userId === input.actorId;

  if (!admin && !isOwner && !isAssignedRider) {
    throw new DeliveryError("FORBIDDEN", "You do not have permission to view this delivery location.", 403);
  }

  const assignment = order.deliveryAssignment;
  if (!assignment || TERMINAL_DELIVERY_STATUSES.has(assignment.status) || order.status === "cancelled") {
    return {
      orderId: order.id,
      assignmentId: assignment?.id ?? null,
      assignmentStatus: assignment?.status ?? null,
      location: null,
    };
  }

  const ping = await getLatestOrderLocation(order.id);
  return {
    orderId: order.id,
    assignmentId: assignment.id,
    assignmentStatus: assignment.status,
    riderName: assignment.rider.name,
    location: toLocationDTO(ping),
  };
}

/** Rider or admin updates a delivery assignment lifecycle state. */
export async function updateDeliveryStatus(input: {
  assignmentId: string;
  nextStatus: DeliveryStatus;
  actorId: string;
  actorRoles: readonly string[];
  reason?: string | null;
}) {
  const admin = isAdmin(input.actorRoles);
  const assignment = await prisma.deliveryAssignment.findUnique({
    where: { id: input.assignmentId },
    include: {
      rider: { select: { id: true, userId: true, name: true } },
      order: { select: { id: true, status: true, checkoutId: true, paymentStatus: true } },
    },
  });
  if (!assignment) {
    throw new DeliveryError("ASSIGNMENT_NOT_FOUND", "Delivery assignment not found.", 404);
  }
  if (!admin && assignment.rider.userId !== input.actorId) {
    throw new DeliveryError("FORBIDDEN", "Only the assigned rider or admins can update this delivery.", 403);
  }
  if (!canTransitionDelivery(assignment.status, input.nextStatus)) {
    throw new DeliveryError(
      "INVALID_TRANSITION",
      `Cannot transition delivery from ${assignment.status} to ${input.nextStatus}.`,
      409,
    );
  }
  if (input.nextStatus === "picked_up" && assignment.order.paymentStatus !== "PAID") {
    throw new DeliveryError(
      "PAYMENT_REQUIRED",
      "Payment verification is required before pickup.",
      409,
    );
  }

  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.deliveryAssignment.update({
      where: { id: assignment.id },
      data: {
        status: input.nextStatus,
        ...(input.nextStatus === "accepted" ? { acceptedAt: now } : {}),
        ...(input.nextStatus === "picked_up" ? { pickedUpAt: now } : {}),
        ...(input.nextStatus === "delivered" ? { deliveredAt: now } : {}),
        ...(input.nextStatus === "failed"
          ? { failedAt: now, failureReason: input.reason?.trim() ?? "Delivery attempt failed" }
          : {}),
      },
    });

    // Keep linked Order.status synchronized for major delivery milestones
    let nextOrderStatus: string | null = null;
    if (input.nextStatus === "picked_up" && assignment.order.status === "ready") {
      nextOrderStatus = "picked_up";
    } else if (input.nextStatus === "delivered" && assignment.order.status !== "delivered") {
      nextOrderStatus = "delivered";
    }
    if (nextOrderStatus) {
      await tx.order.update({
        where: { id: assignment.orderId },
        data: { status: nextOrderStatus },
      });
    }

    await tx.orderStatusEvent.create({
      data: {
        orderId: assignment.orderId,
        status: input.nextStatus,
        actorId: input.actorId,
        note: input.reason?.trim() || `Delivery status updated to ${input.nextStatus.replaceAll("_", " ")}`,
      },
    });

    if (assignment.order.checkoutId) {
      const siblings = await tx.order.findMany({
        where: { checkoutId: assignment.order.checkoutId },
        select: { status: true },
      });
      await tx.checkout.update({
        where: { id: assignment.order.checkoutId },
        data: { status: deriveLegacyCheckoutStatus(siblings.map((s) => s.status)) },
      });
    }

    return updated;
  });
}

async function resolveCheckoutForTracking(reference: string) {
  const include = {
    payment: true,
    orders: {
      orderBy: { createdAt: "asc" as const },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            ownerId: true,
            address: true,
            locationLat: true,
            locationLng: true,
          },
        },
        items: true,
        statusEvents: { orderBy: { createdAt: "asc" as const } },
        deliveryAssignment: {
          include: {
            rider: { select: { id: true, name: true, userId: true } },
          },
        },
      },
    },
  };

  const direct = await prisma.checkout.findUnique({ where: { id: reference }, include });
  if (direct) return direct;

  // Also allow resolving from a child seller Order.id to its unified parent Checkout.
  const child = await prisma.order.findUnique({
    where: { id: reference },
    select: { checkoutId: true },
  });
  if (child?.checkoutId) {
    const byChild = await prisma.checkout.findUnique({ where: { id: child.checkoutId }, include });
    if (byChild) return byChild;
  }

  const normalized = reference
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^GBT/, "");
  if (normalized.length < 6) return null;
  return prisma.checkout.findUnique({ where: { parentCode: normalized }, include });
}

/**
 * Authoritative Checkout Tracking Snapshot used by both Next.js and Flutter.
 * Strictly checks customer ownership, seller scope, or admin role.
 */
export async function getCheckoutTrackingSnapshot(input: {
  reference: string;
  actorId: string;
  actorRoles: readonly string[];
}): Promise<CheckoutTrackingSnapshotDTO> {
  const checkout = await resolveCheckoutForTracking(input.reference);
  if (!checkout) {
    throw new DeliveryError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  }

  const admin = isAdmin(input.actorRoles);
  const isOwner = checkout.customerId === input.actorId;
  const sellerOwnedOrders = !admin && !isOwner
    ? checkout.orders.filter((o) => o.business.ownerId === input.actorId)
    : [];

  if (!admin && !isOwner && sellerOwnedOrders.length === 0) {
    throw new DeliveryError("FORBIDDEN", "You do not have permission to view tracking for this order.", 403);
  }

  const visibleOrders = admin || isOwner ? checkout.orders : sellerOwnedOrders;
  const nowMs = Date.now();

  // Fetch latest ping for each active visible assignment in parallel
  const activeOrderIds = visibleOrders
    .filter((o) => o.deliveryAssignment && !TERMINAL_DELIVERY_STATUSES.has(o.deliveryAssignment.status) && o.status !== "cancelled")
    .map((o) => o.id);

  const latestPingsByOrder = new Map<string, TrackedLocationDTO | null>();
  await Promise.all(
    activeOrderIds.map(async (orderId) => {
      const ping = await getLatestOrderLocation(orderId);
      latestPingsByOrder.set(orderId, toLocationDTO(ping, nowMs));
    }),
  );

  const aggregate = deriveAggregateCheckoutStatus(
    checkout.orders.map((o) => ({
      status: o.status,
      deliveryStatus: o.deliveryAssignment?.status ?? null,
      hasAssignedRider: Boolean(o.deliveryAssignment?.riderId),
    })),
  );

  const riderUserIds = Array.from(
    new Set(
      visibleOrders
        .map((o) => o.deliveryAssignment?.rider.userId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const riderPhonesByUserId = new Map<string, string | null>();
  if (riderUserIds.length > 0) {
    const riderUsers = await prisma.user.findMany({
      where: { id: { in: riderUserIds } },
      select: { id: true, phone: true },
    });
    for (const u of riderUsers) {
      riderPhonesByUserId.set(u.id, u.phone ?? null);
    }
  }

  const sellerOrders = visibleOrders.map((o) => {
    const a = o.deliveryAssignment;
    const deliveryAssignment: TrackedDeliveryAssignmentDTO | null = a
      ? {
          id: a.id,
          orderId: a.orderId,
          status: a.status,
          assignedAt: a.assignedAt.toISOString(),
          acceptedAt: a.acceptedAt ? a.acceptedAt.toISOString() : null,
          pickedUpAt: a.pickedUpAt ? a.pickedUpAt.toISOString() : null,
          deliveredAt: a.deliveredAt ? a.deliveredAt.toISOString() : null,
          failedAt: a.failedAt ? a.failedAt.toISOString() : null,
          failureReason: a.failureReason ?? null,
          rider: {
            id: a.rider.id,
            name: a.rider.name,
            phone: a.rider.userId ? (riderPhonesByUserId.get(a.rider.userId) ?? null) : null,
          },
          latestLocation: latestPingsByOrder.get(o.id) ?? null,
        }
      : null;

    return {
      id: o.id,
      businessId: o.businessId,
      businessName: o.business.name,
      businessAddress: o.business.address ?? null,
      pickupLocation:
        isValidCoordinatePair(o.business.locationLat, o.business.locationLng)
          ? { lat: o.business.locationLat!, lng: o.business.locationLng! }
          : null,
      status: o.status,
      deliveryMinutes: o.deliveryMinutes,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      discount: o.discount,
      serviceFee: o.serviceFee,
      total: o.total,
      cancelReason: o.cancelReason ?? null,
      cancelledBy: o.cancelledBy ?? null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      items: o.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        name: item.name,
        image: item.image ?? null,
        size: item.size ?? null,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        finalPrice: item.finalPrice,
        fulfillmentStatus: item.fulfillmentStatus,
      })),
      deliveryAssignment,
      statusEvents: o.statusEvents.map((e) => ({
        id: e.id,
        status: e.status,
        note: e.note ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  });

  const events = sellerOrders
    .flatMap((so) =>
      so.statusEvents.map((ev) => ({
        id: ev.id,
        orderId: so.id,
        businessName: so.businessName,
        status: ev.status,
        note: ev.note,
        createdAt: ev.createdAt,
      })),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const estimatedDeliveryMinutes = visibleOrders.reduce(
    (max, o) => Math.max(max, o.deliveryMinutes),
    0,
  );

  return {
    checkoutId: checkout.id,
    parentCode: checkout.parentCode,
    orderNumber: `#GBT${checkout.parentCode}`,
    status: aggregate.status,
    aggregateStatus: aggregate.aggregateStatus,
    statusLabel: aggregate.label,
    statusSummary: aggregate.summary,
    hasIssue: aggregate.hasIssue,
    counts: aggregate.counts,
    payment: {
      status: checkout.payment?.status ?? checkout.paymentStatus,
      method: checkout.paymentMethod,
      provider: checkout.paymentProvider ?? null,
      amount: checkout.payment?.amount ?? checkout.total,
      reference: checkout.payment?.reference ?? null,
    },
    destination: {
      address: checkout.address,
      zone: checkout.zone,
      location: isValidCoordinatePair(checkout.locationLat, checkout.locationLng)
        ? { lat: checkout.locationLat!, lng: checkout.locationLng! }
        : null,
    },
    totals: {
      subtotal: checkout.subtotal,
      deliveryFee: checkout.deliveryFee,
      discount: checkout.discount,
      serviceFee: checkout.serviceFee,
      total: checkout.total,
    },
    estimatedDeliveryMinutes,
    createdAt: checkout.createdAt.toISOString(),
    updatedAt: checkout.updatedAt.toISOString(),
    sellerOrders,
    events,
  };
}

/** Rider-scoped delivery queue: only assignments for the rider account of the acting user. */
export async function listRiderDeliveries(input: { actorId: string; actorRoles: readonly string[] }) {
  const allowed = input.actorRoles.some((role) => ["super_admin", "manager", "delivery"].includes(role));
  if (!allowed) {
    throw new DeliveryError("FORBIDDEN", "Not authorized to list deliveries.", 403);
  }
  const rider = await prisma.rider.findUnique({ where: { userId: input.actorId } });
  if (!rider) {
    throw new DeliveryError("RIDER_NOT_FOUND", "No delivery partner profile is linked to your account.", 404);
  }
  return prisma.deliveryAssignment.findMany({
    where: { riderId: rider.id },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          zone: true,
          address: true,
          deliveryMinutes: true,
          createdAt: true,
          checkout: { select: { id: true, parentCode: true, customerName: true, customerPhone: true } },
        },
      },
    },
    orderBy: { assignedAt: "desc" },
  });
}
