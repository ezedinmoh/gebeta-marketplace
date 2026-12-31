import { prisma } from "../db/prisma";

export type CustomerSummaryDTO = {
  profile: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    verified: boolean;
    status: string;
    roles: string[];
    createdAt: string;
  };
  orders: {
    total: number;
    active: number;
    delivered: number;
    cancelled: number;
  };
  spending: {
    currency: "ETB";
    grossPaid: number;
    refunded: number;
    netSpend: number;
  };
  notifications: {
    unreadCount: number;
  };
  reviews: {
    totalSubmitted: number;
  };
  support: {
    openTickets: number;
  };
  recentOrders: Array<{
    id: string;
    businessId: string;
    status: string;
    paymentStatus: string;
    total: number;
    createdAt: string;
  }>;
};

const ACTIVE_STATUSES = new Set(["placed", "accepted", "ready", "picked_up"]);

export async function getCustomerSummary(userId: string): Promise<CustomerSummaryDTO> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { roles: { include: { role: true } } },
  });

  const [orders, unreadCount, reviewsCount, openTickets, recentOrders] = await Promise.all([
    prisma.order.findMany({
      where: { customerId: userId },
      select: { id: true, status: true, paymentStatus: true, total: true },
    }),
    prisma.notification.count({
      where: { userId, read: false },
    }),
    prisma.review.count({
      where: { authorId: userId },
    }),
    prisma.supportTicket.count({
      where: { customerId: userId, status: { in: ["open", "in_progress"] } },
    }),
    prisma.order.findMany({
      where: { customerId: userId },
      select: {
        id: true,
        businessId: true,
        status: true,
        paymentStatus: true,
        total: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  let active = 0;
  let delivered = 0;
  let cancelled = 0;
  let grossPaid = 0;
  const orderIds: string[] = [];

  for (const order of orders) {
    orderIds.push(order.id);
    if (ACTIVE_STATUSES.has(order.status)) active++;
    else if (order.status === "delivered") delivered++;
    else if (order.status === "cancelled") cancelled++;
    if (order.paymentStatus === "PAID") {
      grossPaid += order.total;
    }
  }

  let refunded = 0;
  if (orderIds.length) {
    const refunds = await prisma.refund.findMany({
      where: {
        orderId: { in: orderIds },
        status: { in: ["approved", "completed"] },
      },
      select: { amount: true },
    });
    refunded = refunds.reduce((sum, r) => sum + r.amount, 0);
  }

  return {
    profile: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      verified: user.verified,
      status: user.status,
      roles: user.roles.map((r) => r.role.name),
      createdAt: user.createdAt.toISOString(),
    },
    orders: {
      total: orders.length,
      active,
      delivered,
      cancelled,
    },
    spending: {
      currency: "ETB",
      grossPaid,
      refunded,
      netSpend: Math.max(0, grossPaid - refunded),
    },
    notifications: { unreadCount },
    reviews: { totalSubmitted: reviewsCount },
    support: { openTickets },
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      businessId: o.businessId,
      status: o.status,
      paymentStatus: o.paymentStatus,
      total: o.total,
      createdAt: o.createdAt.toISOString(),
    })),
  };
}
