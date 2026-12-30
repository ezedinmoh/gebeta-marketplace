import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "../auth/auth-service";
import { PricingError } from "../orders/pricing";

export const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME ?? "gebeta_session";

export function requestId(): string {
  return crypto.randomUUID();
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data, requestId: requestId() }, { status });
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  fieldErrors?: Record<string, string[]>,
): NextResponse {
  return NextResponse.json(
    {
      code,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
      requestId: requestId(),
    },
    { status },
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return jsonError(error.code, error.message, error.status);
  }
  if (error instanceof PricingError) {
    return jsonError(error.code, error.message, error.status);
  }
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "body";
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return jsonError("VALIDATION_ERROR", "Invalid request payload.", 400, fieldErrors);
  }
  console.error("[api/v1]", error);
  return jsonError("INTERNAL_ERROR", "An unexpected server error occurred.", 500);
}

/**
 * Extracts a session token from either:
 * 1. `Authorization: Bearer <token>` (Flutter / API clients)
 * 2. HttpOnly session cookie (Next.js web client)
 */
export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === AUTH_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}
