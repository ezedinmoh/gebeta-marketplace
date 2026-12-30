import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { submitReceipt, PaymentError } from "@/server/payments/payment-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  checkoutId: z.string().min(1),
  receiptBase64: z.string().min(4),
  mimeType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  provider: z.string().max(40).nullable().optional(),
  reference: z.string().max(100).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const payment = await submitReceipt({
      checkoutId: body.checkoutId,
      actorId: user.id,
      receiptBase64: body.receiptBase64,
      mimeType: body.mimeType,
      provider: body.provider ?? null,
      reference: body.reference ?? null,
    });
    return jsonOk({ payment });
  } catch (error) {
    if (error instanceof PaymentError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
