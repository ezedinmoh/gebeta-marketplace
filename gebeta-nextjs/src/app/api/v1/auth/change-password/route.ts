import { z } from "zod";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { changePasswordForUser } from "@/server/auth/otp-service";
import { extractSessionToken, handleApiError, jsonError, jsonOk } from "@/server/api/http";

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) return jsonError("UNAUTHENTICATED", "Authentication required.", 401);
    const body = schema.parse(await request.json());
    await changePasswordForUser({ userId: user.id, ...body });
    return jsonOk({ changed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
