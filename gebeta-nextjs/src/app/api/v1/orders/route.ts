import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import {
  listCustomerCheckouts,
  placeCheckout,
  OrderError,
} from "@/server/orders/order-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const placeOrderSchema = z.object({
  requestId: z.string().min(4).max(128),
  address: z.string().trim().min(5).max(300),
  zone: z.string().trim().min(2).max(60),
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().min(8).max(20),
  location: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  paymentMethod: z.enum(["Chapa", "Direct Bank Transfer", "Telebirr", "CBE Birr", "Cash on delivery"]),
  paymentProvider: z.string().max(40).nullable().optional(),
  promoCode: z.string().max(40).optional().nullable(),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      size: z.enum(["S", "M", "L"]).nullable().optional(),
      quantity: z.number().int().min(1).max(20),
    }),
  ).min(1),
});

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const checkouts = await listCustomerCheckouts(user.id);
    return jsonOk({ checkouts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = placeOrderSchema.parse(await request.json());
    const idempotencyKey = request.headers.get("idempotency-key") ?? body.requestId;
    const result = await placeCheckout({
      customerId: user.id,
      requestId: idempotencyKey,
      address: body.address,
      zone: body.zone,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      location: body.location ?? null,
      paymentMethod: body.paymentMethod,
      paymentProvider: body.paymentProvider ?? null,
      promoCode: body.promoCode ?? null,
      items: body.items.map((item) => ({ productId: item.productId, size: item.size ?? null, quantity: item.quantity })),
    });
    return jsonOk(result, 201);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.message, error.status);
    }
    return handleApiError(error);
  }
}
