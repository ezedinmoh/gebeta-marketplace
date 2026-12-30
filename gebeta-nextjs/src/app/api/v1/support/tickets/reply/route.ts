import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { replyToSupportTicket } from "@/server/support/support-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  ticketId: z.string().min(1),
  body: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    const message = await replyToSupportTicket({
      ticketId: body.ticketId,
      senderId: user.id,
      senderRoles: user.roles,
      body: body.body,
    });
    return jsonOk({ message }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
