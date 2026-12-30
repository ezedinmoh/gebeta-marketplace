import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { quoteCheckout, OrderError } from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  zone: z.string().trim().min(2).max(60),
  promoCode: z.string().max(40).optional().nullable(),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      size: z.enum(["S", "M", "L"]).nullable().optional(),
      quantity: z.number().int().min(1).max(20),
    }),
  ).min(1),
});

export async function POST(request: Request) {
  try {
    // Quote requires a signed-in customer (D4: checkout requires auth)
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const result = await quoteCheckout({
      items: body.items.map((item) => ({ productId: item.productId, size: item.size ?? null, quantity: item.quantity })),
      zone: body.zone,
      promoCode: body.promoCode ?? null,
    });
    return jsonOk(result);
  } catch (error) {
    if (error instanceof OrderError) return jsonError(error.code, error.message, error.status);
    return handleApiError(error);
  }
}
