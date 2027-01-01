import { z } from "zod";
import { createSessionForUser } from "@/server/auth/auth-service";
import { verifyEmailWithOtp } from "@/server/auth/otp-service";
import { AUTH_COOKIE_NAME, handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().min(4).max(12),
  clientType: z.enum(["web", "mobile"]).default("web"),
  deviceInfo: z.string().max(255).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const verified = await verifyEmailWithOtp(body.email, body.code);

    // Only issue a session when a valid OTP actually verified the account.
    if (!verified.newlyVerified || !verified.userId) {
      return jsonOk({ verified: true });
    }

    const session = await createSessionForUser({
      userId: verified.userId,
      clientType: body.clientType,
      userAgent: request.headers.get("user-agent"),
      deviceInfo: body.deviceInfo,
      auditAction: "user.verify_email_login",
    });

    const response = jsonOk({
      verified: true,
      user: session.user,
      expiresAt: session.expiresAt,
      ...(body.clientType === "mobile"
        ? { accessToken: session.sessionToken, refreshToken: session.refreshToken }
        : {}),
    });

    if (body.clientType === "web") {
      response.cookies.set(AUTH_COOKIE_NAME, session.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires: new Date(session.expiresAt),
      });
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
