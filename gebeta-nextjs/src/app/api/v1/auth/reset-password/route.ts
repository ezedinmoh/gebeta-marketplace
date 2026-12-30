import { z } from "zod";
import { resetPasswordWithOtp } from "@/server/auth/otp-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const schema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().min(4).max(12),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    await resetPasswordWithOtp(body);
    return jsonOk({ reset: true });
  } catch (error) {
    return handleApiError(error);
  }
}
