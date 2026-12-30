import { z } from "zod";
import { registerUser } from "@/server/auth/auth-service";
import { handleApiError, jsonOk } from "@/server/api/http";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20).optional().nullable(),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  try {
    const body = registerSchema.parse(await request.json());
    const result = await registerUser(body);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
