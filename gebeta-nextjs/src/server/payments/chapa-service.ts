import "server-only";
import { prisma } from "@/server/db/prisma";
import { PaymentError } from "./payment-service";
import { getChapaPaymentConfig } from "./chapa-config";
import {
  generateChapaTxRef,
  initializeChapaPayment,
  verifyChapaPayment,
} from "./chapa-client";

const isGebetaStaff = (roles: readonly string[]) =>
  roles.includes("super_admin") || roles.includes("manager");

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "Customer",
    lastName: parts.slice(1).join(" ") || "Gebeta",
  };
}

/**
 * Initializes a Chapa hosted checkout for an existing Gebeta parent Checkout.
 * Amount, currency, and ownership are strictly derived from Neon PostgreSQL.
 */
export async function initializeCheckoutChapaPayment(input: {
  checkoutId: string;
  actorId: string;
  actorEmail: string;
  actorRoles: readonly string[];
  returnUrl?: string | null;
}) {
  const checkout = await prisma.checkout.findUnique({
    where: { id: input.checkoutId },
    include: { payment: true, orders: { select: { id: true, businessId: true } } },
  });

  if (!checkout) {
    throw new PaymentError("CHECKOUT_NOT_FOUND", "Order not found.", 404);
  }
  if (checkout.customerId !== input.actorId && !isGebetaStaff(input.actorRoles)) {
    throw new PaymentError("FORBIDDEN", "You can only pay for your own orders.", 403);
  }
  if (!checkout.payment) {
    throw new PaymentError("PAYMENT_NOT_FOUND", "No payment record found for this order.", 404);
  }
  if (checkout.payment.status === "PAID") {
    return {
      alreadyPaid: true,
      checkoutId: checkout.id,
      parentCode: checkout.parentCode,
      paymentId: checkout.payment.id,
      txRef: checkout.payment.reference,
      checkoutUrl: null as string | null,
      amount: checkout.total,
      currency: "ETB",
      status: "PAID",
    };
  }
  if (checkout.paymentMethod !== "Chapa") {
    throw new PaymentError(
      "INVALID_PAYMENT_METHOD",
      "Chapa checkout can only be initialized for Chapa orders.",
      400,
    );
  }
  if (checkout.total <= 0) {
    throw new PaymentError("INVALID_AMOUNT", "Order total must be greater than zero.", 400);
  }

  const config = getChapaPaymentConfig();
  const txRef = generateChapaTxRef(checkout.parentCode);
  const { firstName, lastName } = splitName(checkout.customerName);

  const safeReturnUrl = (() => {
    const fallback = `${config.returnUrl}?checkoutId=${encodeURIComponent(checkout.id)}&tx_ref=${encodeURIComponent(txRef)}`;
    if (!input.returnUrl) return fallback;
    try {
      const parsed = new URL(input.returnUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return fallback;
      parsed.searchParams.set("checkoutId", checkout.id);
      parsed.searchParams.set("tx_ref", txRef);
      return parsed.toString();
    } catch {
      return fallback;
    }
  })();

  const init = await initializeChapaPayment({
    parentCode: checkout.parentCode,
    amount: checkout.total,
    email: input.actorEmail,
    firstName,
    lastName,
    callbackUrl: config.webhookUrl,
    returnUrl: safeReturnUrl,
    txRef,
    title: "Gebeta Market",
  });

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: checkout.payment!.id },
      data: {
        provider: "chapa",
        status: "PENDING",
        reference: init.txRef,
        rejectionReason: null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "payment.chapa_initialized",
        resource: "payment",
        resourceId: checkout.payment!.id,
        metadata: JSON.stringify({
          checkoutId: checkout.id,
          parentCode: checkout.parentCode,
          txRef: init.txRef,
          amount: checkout.total,
          mode: config.mode,
        }),
      },
    });
  }, { maxWait: 10000, timeout: 20000 });

  return {
    alreadyPaid: false,
    checkoutId: checkout.id,
    parentCode: checkout.parentCode,
    paymentId: checkout.payment.id,
    txRef: init.txRef,
    checkoutUrl: init.checkoutUrl,
    amount: checkout.total,
    currency: "ETB",
    status: "PENDING",
  };
}

/**
 * Authoritatively verifies a Chapa transaction against Chapa's API and updates
 * Payment, Checkout, and all child seller Orders inside a single transaction.
 */
export async function verifyCheckoutChapaPayment(input: {
  txRef?: string | null;
  checkoutId?: string | null;
  actorId?: string | null;
  actorRoles?: readonly string[];
  requireOwnership?: boolean;
}) {
  const cleanRef = input.txRef?.trim() || null;
  const cleanCheckoutId = input.checkoutId?.trim() || null;

  if (!cleanRef && !cleanCheckoutId) {
    throw new PaymentError(
      "MISSING_REFERENCE",
      "Provide either txRef or checkoutId to verify payment.",
      400,
    );
  }

  const payment = cleanRef
    ? await prisma.payment.findUnique({
        where: { reference: cleanRef },
        include: { checkout: { include: { orders: { select: { id: true, businessId: true } } } } },
      })
    : await prisma.payment.findUnique({
        where: { checkoutId: cleanCheckoutId! },
        include: { checkout: { include: { orders: { select: { id: true, businessId: true } } } } },
      });

  if (!payment || !payment.checkout) {
    throw new PaymentError("PAYMENT_NOT_FOUND", "Payment record not found.", 404);
  }

  const checkout = payment.checkout;
  if (input.requireOwnership) {
    const roles = input.actorRoles ?? [];
    if (checkout.customerId !== input.actorId && !isGebetaStaff(roles)) {
      throw new PaymentError("FORBIDDEN", "You do not have access to this payment.", 403);
    }
  }

  // Idempotency: never re-process an already verified payment.
  if (payment.status === "PAID") {
    return {
      success: true,
      alreadyVerified: true,
      status: "PAID" as const,
      checkoutId: checkout.id,
      parentCode: checkout.parentCode,
      paymentId: payment.id,
      txRef: payment.reference ?? "",
      amount: payment.amount,
      currency: "ETB",
      message: "Payment is already verified.",
    };
  }

  const targetRef = cleanRef || payment.reference;
  if (!targetRef) {
    throw new PaymentError(
      "MISSING_TX_REF",
      "No Chapa transaction reference has been initialized for this order yet.",
      400,
    );
  }

  const result = await verifyChapaPayment(targetRef);

  if (result.isTemporary) {
    return {
      success: false,
      alreadyVerified: false,
      isTemporary: true,
      status: "PENDING" as const,
      checkoutId: checkout.id,
      parentCode: checkout.parentCode,
      paymentId: payment.id,
      txRef: targetRef,
      amount: payment.amount,
      currency: "ETB",
      message: result.message,
    };
  }

  // Validate reference, currency, and payable amount when Chapa reports success.
  if (result.success) {
    const refMatches = result.txRef === payment.reference || result.txRef === targetRef;
    const currencyMatches = result.currency === "ETB";
    const amountMatches = result.amount + 0.01 >= payment.amount;

    if (!refMatches || !currencyMatches || !amountMatches) {
      await prisma.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          action: "payment.chapa_mismatch",
          resource: "payment",
          resourceId: payment.id,
          metadata: JSON.stringify({
            expectedRef: payment.reference,
            gotRef: result.txRef,
            expectedAmount: payment.amount,
            gotAmount: result.amount,
            gotCurrency: result.currency,
          }),
        },
      });
      throw new PaymentError(
        "VERIFICATION_MISMATCH",
        "Chapa transaction details did not match this order.",
        409,
      );
    }

    await prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          provider: "chapa",
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });
      await tx.checkout.update({
        where: { id: checkout.id },
        data: { paymentStatus: "PAID", paymentProvider: "chapa" },
      });
      await tx.order.updateMany({
        where: { checkoutId: checkout.id },
        data: { paymentStatus: "PAID" },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          action: "payment.chapa_verified",
          resource: "payment",
          resourceId: updated.id,
          metadata: JSON.stringify({
            checkoutId: checkout.id,
            parentCode: checkout.parentCode,
            txRef: result.txRef,
            gatewayReference: result.gatewayReference,
            amount: result.amount,
          }),
        },
      });
      await tx.notification.create({
        data: {
          userId: checkout.customerId,
          title: "Payment verified",
          body: `Your Chapa payment for order #GBT${checkout.parentCode} is confirmed.`,
          data: JSON.stringify({
            checkoutId: checkout.id,
            parentCode: checkout.parentCode,
            paymentId: updated.id,
            status: "PAID",
          }),
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    return {
      success: true,
      alreadyVerified: false,
      status: "PAID" as const,
      checkoutId: checkout.id,
      parentCode: checkout.parentCode,
      paymentId: payment.id,
      txRef: result.txRef,
      gatewayReference: result.gatewayReference,
      amount: result.amount,
      currency: result.currency,
      message: "Payment verified successfully.",
    };
  }

  const nextStatus = result.status === "PENDING" ? "PENDING" : "FAILED";
  if (nextStatus === "FAILED") {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          rejectionReason: result.message,
        },
      });
      await tx.checkout.update({
        where: { id: checkout.id },
        data: { paymentStatus: "FAILED" },
      });
      await tx.order.updateMany({
        where: { checkoutId: checkout.id },
        data: { paymentStatus: "FAILED" },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          action: result.isCancelled ? "payment.chapa_cancelled" : "payment.chapa_failed",
          resource: "payment",
          resourceId: payment.id,
          metadata: JSON.stringify({
            checkoutId: checkout.id,
            txRef: targetRef,
            message: result.message,
          }),
        },
      });
    }, { maxWait: 10000, timeout: 20000 });
  }

  return {
    success: false,
    alreadyVerified: false,
    status: result.isCancelled ? ("CANCELLED" as const) : nextStatus,
    checkoutId: checkout.id,
    parentCode: checkout.parentCode,
    paymentId: payment.id,
    txRef: targetRef,
    amount: payment.amount,
    currency: "ETB",
    message: result.message,
  };
}
