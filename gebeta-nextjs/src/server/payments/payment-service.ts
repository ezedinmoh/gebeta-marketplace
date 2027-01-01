import { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";
import { saveReceipt } from "../storage/receipt-store";
import { uploadAssetToCloudinary } from "../storage/cloudinary-service";
import { TRANSFER_PROVIDER_IDS } from "../orders/pricing";

const GEBETA_ROLES = ["super_admin", "manager"] as const;
type Tx = Prisma.TransactionClient;
const RECEIPT_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export class PaymentError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

function isGebeta(roles: readonly string[]) {
  return roles.some((role) => (GEBETA_ROLES as readonly string[]).includes(role));
}

async function staffUserIds() {
  const staff = await prisma.userRole.findMany({
    where: { role: { name: { in: ["manager", "super_admin"] } } },
    select: { userId: true },
  });
  return [...new Set(staff.map((row) => row.userId))];
}

async function mirrorPaymentStatus(tx: Tx, checkoutId: string, status: string) {
  await tx.checkout.update({ where: { id: checkoutId }, data: { paymentStatus: status } });
  await tx.order.updateMany({ where: { checkoutId }, data: { paymentStatus: status } });
}

async function notifyStaff(tx: Tx, title: string, body: string, data: Record<string, unknown>) {
  const staff = await tx.userRole.findMany({
    where: { role: { name: { in: ["super_admin", "manager"] } }, user: { status: "active" } },
    select: { userId: true },
  });
  const userIds = [...new Set(staff.map((row) => row.userId))];
  if (userIds.length === 0) return;
  const serialized = JSON.stringify(data);
  await tx.notification.createMany({
    data: userIds.map((userId) => ({ userId, title, body, data: serialized })),
  });
}

/** Read-only payment status for the owning customer, owning sellers, and Gebeta staff. */
export async function getPaymentForCheckout(input: {
  checkoutId: string;
  actorId: string;
  actorRoles: readonly string[];
}) {
  const checkout = await prisma.checkout.findUnique({
    where: { id: input.checkoutId },
    include: { payment: true, orders: { select: { businessId: true } } },
  });
  if (!checkout) throw new PaymentError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  await assertPaymentViewer({ checkoutId: checkout.id, customerId: checkout.customerId, businessIds: checkout.orders.map((order) => order.businessId), actorId: input.actorId, actorRoles: input.actorRoles });
  return checkout.payment;
}

export async function getPaymentById(input: { paymentId: string; actorId: string; actorRoles: readonly string[] }) {
  const payment = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    include: { checkout: { include: { orders: { select: { businessId: true } } } } },
  });
  if (!payment) throw new PaymentError("NOT_FOUND", "Payment not found.", 404);
  const checkout = payment.checkout;
  if (!checkout) throw new PaymentError("CHECKOUT_NOT_FOUND", "Associated order not found.", 404);
  await assertPaymentViewer({
    checkoutId: checkout.id,
    customerId: checkout.customerId,
    businessIds: checkout.orders.map((order) => order.businessId),
    actorId: input.actorId,
    actorRoles: input.actorRoles,
  });
  return payment;
}

async function assertPaymentViewer(input: {
  checkoutId: string;
  customerId: string;
  businessIds: string[];
  actorId: string;
  actorRoles: readonly string[];
}) {
  if (isGebeta(input.actorRoles) || input.customerId === input.actorId) return;
  const owned = await prisma.business.findMany({ where: { ownerId: input.actorId }, select: { id: true } });
  const ownedIds = new Set(owned.map((business) => business.id));
  if (input.businessIds.some((businessId) => ownedIds.has(businessId))) return;
  throw new PaymentError("FORBIDDEN", "You do not have permission to view this payment.", 403);
}

/** Customer-side receipt submission; validation mirrors the storefront receipt rules (D10). */
export async function submitReceipt(input: {
  checkoutId: string;
  actorId: string;
  receiptBase64: string;
  mimeType: string;
  provider?: string | null;
  reference?: string | null;
}) {
  if (!(RECEIPT_MIME_TYPES as readonly string[]).includes(input.mimeType)) {
    throw new PaymentError("INVALID_RECEIPT_TYPE", "Choose a JPG, PNG or PDF receipt.", 400);
  }
  const bytes = Buffer.from(input.receiptBase64, "base64");
  if (!bytes.length) {
    throw new PaymentError("EMPTY_RECEIPT", "The receipt is empty.", 400);
  }
  if (bytes.length > MAX_RECEIPT_BYTES) {
    throw new PaymentError("RECEIPT_TOO_LARGE", "Receipt must be 5 MB or smaller.", 400);
  }
  if (input.mimeType === "application/pdf") {
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw new PaymentError("INVALID_RECEIPT", "This file is not a valid PDF receipt.", 400);
    }
  } else if (input.mimeType === "image/png") {
    if (!(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)) {
      throw new PaymentError("INVALID_RECEIPT", "This file is not a valid JPG or PNG image.", 400);
    }
  } else if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    throw new PaymentError("INVALID_RECEIPT", "This file is not a valid JPG or PNG image.", 400);
  }
  if (input.provider && !(TRANSFER_PROVIDER_IDS as readonly string[]).includes(input.provider)) {
    throw new PaymentError("INVALID_PAYMENT_PROVIDER", "Choose a bank or wallet.", 400);
  }
  const checkout = await prisma.checkout.findUnique({
    where: { id: input.checkoutId },
    include: { payment: true, orders: { select: { id: true } } },
  });
  if (!checkout) throw new PaymentError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  if (checkout.customerId !== input.actorId) {
    throw new PaymentError("FORBIDDEN", "Only the customer can submit this payment receipt.", 403);
  }
  if (!checkout.payment) throw new PaymentError("PAYMENT_NOT_FOUND", "Payment record not found.", 404);
  if (checkout.payment.status !== "PENDING" && checkout.payment.status !== "PENDING_VERIFICATION") {
    throw new PaymentError("INVALID_STATE", "This payment can no longer be updated.", 409);
  }
  let receiptPath: string;
  let receiptAssetId: string | null = null;
  const useCloudinary =
    process.env.NODE_ENV !== "test" &&
    Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
  if (useCloudinary) {
    const asset = await uploadAssetToCloudinary({
      bytes,
      mimeType: input.mimeType,
      originalFilename: `receipt-${checkout.payment.id}`,
      ownerType: "payment",
      ownerId: checkout.payment.id,
      uploadedById: input.actorId,
      isPrivate: true,
    });
    receiptPath = asset.secureUrl;
    receiptAssetId = asset.id;
  } else {
    receiptPath = await saveReceipt(checkout.payment.id, bytes, input.mimeType);
  }
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: checkout.payment!.id },
      data: {
        status: "PENDING_VERIFICATION",
        receiptPath,
        receiptAssetId,
        receiptMimeType: input.mimeType,
        receiptSize: bytes.length,
        receiptProvider: input.provider ?? checkout.payment!.receiptProvider,
        rejectionReason: null,
        ...(input.reference ? { reference: input.reference } : {}),
      },
    });
    await mirrorPaymentStatus(tx, checkout.id, "PENDING_VERIFICATION");
    await tx.checkout.update({
      where: { id: checkout.id },
      data: { paymentProvider: input.provider ?? checkout.paymentProvider },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "payment.receipt_submitted",
        resource: "payment",
        resourceId: payment.id,
        metadata: JSON.stringify({ checkoutId: checkout.id, mimeType: input.mimeType, size: bytes.length }),
      },
    });
    await notifyStaff(tx, "Receipt submitted", `A payment receipt for order #GBT${checkout.parentCode} needs review.`, {
      checkoutId: checkout.id,
      paymentId: payment.id,
    });
    return payment;
  }, { maxWait: 10000, timeout: 20000 });
}

/** Gebeta-only receipt review (mandatory rule 6: sellers may view but never change payment status). */
export async function reviewBankTransfer(input: {
  paymentId: string;
  actorId: string;
  actorRoles: readonly string[];
  approve: boolean;
  reason?: string | null;
}) {
  if (!isGebeta(input.actorRoles)) {
    throw new PaymentError("FORBIDDEN", "Only Gebeta staff can review payments.", 403);
  }
  const cleanReason = input.reason?.trim() ?? "";
  if (!input.approve && cleanReason.length < 3) {
    throw new PaymentError(
      "REJECTION_REASON_REQUIRED",
      "Provide a reason (at least 3 characters) when rejecting a payment receipt.",
      400,
    );
  }
  const payment = await prisma.payment.findUnique({ where: { id: input.paymentId }, include: { checkout: true } });
  if (!payment) throw new PaymentError("NOT_FOUND", "Payment not found.", 404);
  if (payment.provider === "chapa" || payment.checkout?.paymentMethod === "Chapa") {
    throw new PaymentError(
      "CHAPA_REQUIRES_GATEWAY_VERIFY",
      "Chapa transactions cannot be manually approved. Use Chapa server verification instead.",
      409,
    );
  }
  if (payment.status !== "PENDING_VERIFICATION") {
    throw new PaymentError("INVALID_STATE", "Payment is not awaiting verification.", 409);
  }
  const checkout = payment.checkout;
  if (!checkout) throw new PaymentError("CHECKOUT_NOT_FOUND", "Associated order not found.", 404);
  const nextStatus = input.approve ? "PAID" : "REJECTED";
  return prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: nextStatus,
        reviewedById: input.actorId,
        reviewedAt: new Date(),
        rejectionReason: input.approve ? null : cleanReason,
      },
    });
    await mirrorPaymentStatus(tx, checkout.id, nextStatus);
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.approve ? "payment.approved" : "payment.rejected",
        resource: "payment",
        resourceId: payment.id,
        metadata: JSON.stringify({
          checkoutId: checkout.id,
          amount: payment.amount,
          ...(input.approve ? {} : { reason: cleanReason }),
        }),
      },
    });
    await tx.notification.create({
      data: {
        userId: checkout.customerId,
        type: input.approve ? "payment.paid" : "payment.rejected",
        title: input.approve ? "Payment confirmed" : "Payment rejected",
        body: input.approve
          ? `Your payment for order #GBT${checkout.parentCode} was confirmed.`
          : `Your payment for order #GBT${checkout.parentCode} was rejected: ${cleanReason}`,
        data: JSON.stringify({
          checkoutId: checkout.id,
          paymentId: payment.id,
          ...(input.approve ? {} : { reason: cleanReason }),
        }),
      },
    });
    return updatedPayment;
  });
}

export async function requestRefund(input: {
  checkoutId: string;
  actorId: string;
  amount: number;
  reason: string;
}) {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new PaymentError("INVALID_AMOUNT", "Refund amount must be positive.", 400);
  }
  if (input.reason.trim().length < 3) {
    throw new PaymentError("INVALID_REASON", "Provide a reason for this refund request.", 400);
  }
  const checkout = await prisma.checkout.findUnique({
    where: { id: input.checkoutId },
    include: { payment: true, orders: { orderBy: { createdAt: "asc" } } },
  });
  if (!checkout) throw new PaymentError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  if (checkout.customerId !== input.actorId) {
    throw new PaymentError("FORBIDDEN", "Only the customer can request this refund.", 403);
  }
  const payment = checkout.payment;
  if (!payment || payment.status !== "PAID") {
    throw new PaymentError("INVALID_STATE", "Only confirmed payments can be refunded.", 409);
  }
  if (input.amount > payment.amount) {
    throw new PaymentError("INVALID_AMOUNT", "Refund amount cannot exceed the paid amount.", 400);
  }
  const refund = await prisma.refund.create({
    data: {
      orderId: checkout.orders[0]!.id,
      checkoutId: checkout.id,
      paymentId: payment.id,
      amount: input.amount,
      reason: input.reason.trim(),
      status: "requested",
    },
  });
  await prisma.$transaction(async (tx) => {
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "refund.requested",
        resource: "refund",
        resourceId: refund.id,
        metadata: JSON.stringify({ checkoutId: checkout.id, amount: input.amount }),
      },
    });
    await notifyStaff(tx, "Refund requested", `A refund was requested for order #GBT${checkout.parentCode}.`, {
      checkoutId: checkout.id,
      refundId: refund.id,
    });
  });
  return refund;
}

export async function listRefunds(input: { actorId: string; actorRoles: readonly string[] }) {
  if (!isGebeta(input.actorRoles)) {
    throw new PaymentError("FORBIDDEN", "Only Gebeta staff can review refunds.", 403);
  }
  return prisma.refund.findMany({
    include: { checkout: { select: { id: true, parentCode: true, customerId: true, customerName: true, total: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function approveRefund(input: { refundId: string; actorId: string; actorRoles: readonly string[] }) {
  if (!isGebeta(input.actorRoles)) {
    throw new PaymentError("FORBIDDEN", "Only Gebeta staff can approve refunds.", 403);
  }
  const refund = await prisma.refund.findUnique({ where: { id: input.refundId }, include: { checkout: true } });
  if (!refund) throw new PaymentError("NOT_FOUND", "Refund not found.", 404);
  if (refund.status !== "requested") {
    throw new PaymentError("INVALID_STATE", "Refund is not in requested state.", 409);
  }
  return prisma.$transaction(async (tx) => {
    const approved = await tx.refund.update({
      where: { id: refund.id },
      data: { status: "approved", processedById: input.actorId },
    });
    const payment = refund.paymentId ? await tx.payment.findUnique({ where: { id: refund.paymentId } }) : null;
    if (payment) {
      const refunded = await tx.refund.aggregate({
        where: { paymentId: payment.id, status: { in: ["approved", "completed"] } },
        _sum: { amount: true },
      });
      const refundedTotal = refunded._sum.amount ?? 0;
      const nextStatus = refundedTotal >= payment.amount ? "REFUNDED" : "PARTIALLY_REFUNDED";
      await tx.payment.update({ where: { id: payment.id }, data: { status: nextStatus } });
      if (refund.checkoutId) await mirrorPaymentStatus(tx, refund.checkoutId, nextStatus);
    }
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "refund.approved",
        resource: "refund",
        resourceId: refund.id,
        metadata: JSON.stringify({ amount: refund.amount, checkoutId: refund.checkoutId }),
      },
    });
    if (refund.checkout?.customerId) {
      await tx.notification.create({
        data: {
          userId: refund.checkout.customerId,
          type: "refund.approved",
          title: "Refund approved",
          body: `Your refund of ${refund.amount} ETB for order #GBT${refund.checkout.parentCode} was approved.`,
          data: JSON.stringify({ refundId: refund.id, checkoutId: refund.checkoutId }),
        },
      });
    }
    return approved;
  });
}

export async function rejectRefund(input: { refundId: string; actorId: string; actorRoles: readonly string[]; reason?: string }) {
  if (!isGebeta(input.actorRoles)) {
    throw new PaymentError("FORBIDDEN", "Only Gebeta staff can reject refunds.", 403);
  }
  const refund = await prisma.refund.findUnique({ where: { id: input.refundId }, include: { checkout: true } });
  if (!refund) throw new PaymentError("NOT_FOUND", "Refund not found.", 404);
  if (refund.status !== "requested") {
    throw new PaymentError("INVALID_STATE", "Refund is not in requested state.", 409);
  }
  return prisma.$transaction(async (tx) => {
    const rejected = await tx.refund.update({
      where: { id: refund.id },
      data: { status: "rejected", processedById: input.actorId },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "refund.rejected",
        resource: "refund",
        resourceId: refund.id,
        metadata: JSON.stringify({ reason: input.reason ?? null, checkoutId: refund.checkoutId }),
      },
    });
    if (refund.checkout?.customerId) {
      await tx.notification.create({
        data: {
          userId: refund.checkout.customerId,
          type: "refund.rejected",
          title: "Refund rejected",
          body: `Your refund request for order #GBT${refund.checkout.parentCode} was rejected.`,
          data: JSON.stringify({ refundId: refund.id, checkoutId: refund.checkoutId }),
        },
      });
    }
    return rejected;
  });
}
