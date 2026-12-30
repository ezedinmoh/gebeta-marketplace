import { revokeSessionToken } from "@/server/auth/auth-service";
import { AUTH_COOKIE_NAME, extractSessionToken, handleApiError, jsonOk } from "@/server/api/http";

export async function POST(request: Request) {
  try {
    const token = extractSessionToken(request);
    await revokeSessionToken(token);
    const response = jsonOk({ loggedOut: true });
    response.cookies.set(AUTH_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
