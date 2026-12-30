import { prisma } from "../db/prisma";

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

export async function assignRiderToOrder(input: {
  orderId: string;
  riderId: string;
  actorRoles: readonly string[];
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
    const assignment = await tx.deliveryAssignment.upsert({
      where: { orderId: input.orderId },
      update: { riderId: rider.id, status: "assigned" },
      create: { orderId: input.orderId, riderId: rider.id, status: "assigned" },
    });
    await tx.order.update({
      where: { id: input.orderId },
      data: { riderId: rider.id },
    });
    return assignment;
  });
}

export async function recordLocationPing(input: {
  orderId: string;
  riderId: string;
  lat: number;
  lng: number;
}) {
  if (input.lat < -90 || input.lat > 90 || input.lng < -180 || input.lng > 180) {
    throw new DeliveryError("INVALID_COORDS", "Invalid latitude/longitude.", 400);
  }
  return prisma.deliveryLocationPing.create({
    data: {
      orderId: input.orderId,
      riderId: input.riderId,
      lat: input.lat,
      lng: input.lng,
    },
  });
}

export async function getLatestOrderLocation(orderId: string) {
  return prisma.deliveryLocationPing.findFirst({
    where: { orderId },
    orderBy: { createdAt: "desc" },
  });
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
