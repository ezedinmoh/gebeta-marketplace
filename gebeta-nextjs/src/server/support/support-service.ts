import { prisma } from "../db/prisma";

export async function createSupportTicket(input: {
  customerId: string;
  subject: string;
  message: string;
}) {
  return prisma.supportTicket.create({
    data: {
      customerId: input.customerId,
      subject: input.subject.trim(),
      status: "open",
      messages: {
        create: { senderId: input.customerId, body: input.message.trim() },
      },
    },
    include: { messages: true },
  });
}

export async function replyToSupportTicket(input: {
  ticketId: string;
  senderId: string;
  senderRoles: readonly string[];
  body: string;
}) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: input.ticketId } });
  if (!ticket) throw new Error("Support ticket not found.");

  const isStaff = input.senderRoles.some((r) => ["super_admin", "manager", "seller"].includes(r));
  if (!isStaff && ticket.customerId !== input.senderId) {
    throw new Error("You are not allowed to reply to this ticket.");
  }

  return prisma.$transaction(async (tx) => {
    const message = await tx.supportMessage.create({
      data: { ticketId: ticket.id, senderId: input.senderId, body: input.body.trim() },
    });
    if (isStaff && ticket.status === "open") {
      await tx.supportTicket.update({ where: { id: ticket.id }, data: { status: "in_progress" } });
    }
    return message;
  });
}

export async function sendNotification(input: {
  userId: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, unknown> | null;
}) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type ?? "general",
      title: input.title.trim(),
      body: input.body.trim(),
      data: input.data ? JSON.stringify(input.data) : null,
      read: false,
    },
  });
}

export async function listUserNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}
