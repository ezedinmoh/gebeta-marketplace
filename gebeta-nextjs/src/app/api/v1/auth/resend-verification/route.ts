import { z } from "zod";
import { resendVerificationEmail } from "@/server/auth/otp-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({ email: z.string().trim().email() });

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    await resendVerificationEmail(body.email);
    return jsonOk({ message: "If an unverified account exists, a new code has been sent." });
  } catch (error) {
    return handleApiError(error);
  }
}
