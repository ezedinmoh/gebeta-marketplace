import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { createSupportTicket, listUserNotifications } from "@/server/support/support-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(2000),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = ticketSchema.parse(await request.json());
    const ticket = await createSupportTicket({ customerId: user.id, ...body });
    return jsonOk({ ticket }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const notifications = await listUserNotifications(user.id);
    return jsonOk({ notifications });
  } catch (error) {
    return handleApiError(error);
  }
}
