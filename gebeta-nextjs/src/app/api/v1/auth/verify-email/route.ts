import { z } from "zod";
import { verifyEmailWithOtp } from "@/server/auth/otp-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().min(4).max(12),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    await verifyEmailWithOtp(body.email, body.code);
    return jsonOk({ verified: true });
  } catch (error) {
    return handleApiError(error);
  }
}
