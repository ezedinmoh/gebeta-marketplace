import { z } from "zod";
import { loginWithGoogleIdToken } from "@/server/auth/google-auth";
import { AUTH_COOKIE_NAME, handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({
  idToken: z.string().min(20),
  clientType: z.enum(["web", "mobile"]).default("web"),
  deviceInfo: z.string().max(255).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const result = await loginWithGoogleIdToken({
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
