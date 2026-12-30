import { z } from "zod";
import { rotateRefreshToken } from "@/server/auth/auth-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
  deviceInfo: z.string().max(255).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = refreshSchema.parse(await request.json());
    const result = await rotateRefreshToken(body);
    return jsonOk({
      user: result.user,
      accessToken: result.sessionToken,
      refreshToken: result.refreshToken,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
