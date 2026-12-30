import { z } from "zod";
import { loginUser } from "@/server/auth/auth-service";
import { AUTH_COOKIE_NAME, handleApiError, jsonOk } from "@/server/api/http";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
  clientType: z.enum(["web", "mobile"]).default("web"),
  deviceInfo: z.string().max(255).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    const result = await loginUser({
      ...body,
      userAgent: request.headers.get("user-agent"),
    });

    const response = jsonOk({
      user: result.user,
      expiresAt: result.expiresAt,
      ...(body.clientType === "mobile"
        ? { accessToken: result.sessionToken, refreshToken: result.refreshToken }
        : {}),
    });

    if (body.clientType === "web") {
      response.cookies.set(AUTH_COOKIE_NAME, result.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires: new Date(result.expiresAt),
      });
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
