import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  createSupportTicket,
  listUserNotifications,
  replyToSupportTicket,
  sendNotification,
} from "../support-service";

const ticketIds: string[] = [];
const notificationIds: string[] = [];

afterEach(async () => {
  if (ticketIds.length) {
    await prisma.supportTicket.deleteMany({ where: { id: { in: ticketIds } } });
    ticketIds.length = 0;
  }
  if (notificationIds.length) {
    await prisma.notification.deleteMany({ where: { id: { in: notificationIds } } });
    notificationIds.length = 0;
  }
});

describe("Support & Notification Service (SQLite integration)", () => {
  it("handles ticket creation, staff reply, unauthorized reply block, and notifications", async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@gebeta.com" } });
    const manager = await prisma.user.findUniqueOrThrow({ where: { email: "manager@gebeta.com" } });
    const rider = await prisma.user.findUniqueOrThrow({ where: { email: "rider@gebeta.com" } });

    const ticket = await createSupportTicket({
      customerId: customer.id,
      subject: "Order delay",
      message: "My order is running late.",
    });
    ticketIds.push(ticket.id);
    expect(ticket.messages).toHaveLength(1);

    await expect(
      replyToSupportTicket({
        ticketId: ticket.id,
        senderId: rider.id,
        senderRoles: ["delivery"],
        body: "Unauthorized reply",
      }),
    ).rejects.toThrow(/not allowed/i);

    await replyToSupportTicket({
      ticketId: ticket.id,
      senderId: manager.id,
      senderRoles: ["manager"],
      body: "We are checking with the rider now.",
    });

    const updated = await prisma.supportTicket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: { messages: true },
    });
    expect(updated.status).toBe("in_progress");
    expect(updated.messages).toHaveLength(2);

    const notif = await sendNotification({
      userId: customer.id,
      title: "Support Reply",
      body: "Manager replied to your ticket.",
    });
    notificationIds.push(notif.id);
    const list = await listUserNotifications(customer.id);
    expect(list.some((n) => n.id === notif.id)).toBe(true);
  });
});
