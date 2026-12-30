import { z } from "zod";
import { requestPasswordReset } from "@/server/auth/otp-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({ email: z.string().trim().email() });

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    await requestPasswordReset(body.email);
    return jsonOk({ message: "If an eligible account exists, a reset code has been sent." });
  } catch (error) {
    return handleApiError(error);
  }
}
