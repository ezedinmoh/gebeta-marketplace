import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../db/prisma";
import { loginWithGoogleIdToken } from "../google-auth";

const createdEmails: string[] = [];

afterEach(async () => {
  vi.unstubAllGlobals();
  delete process.env.GOOGLE_CLIENT_IDS;
  if (createdEmails.length) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    createdEmails.length = 0;
  }
});

describe("Google OAuth backend (mocked tokeninfo)", () => {
  it("fails closed with 503 when GOOGLE_CLIENT_IDS is not configured", async () => {
    await expect(
      loginWithGoogleIdToken({ idToken: "x".repeat(30), clientType: "web" }),
    ).rejects.toThrow(/not configured/i);
  });

  it("rejects mismatched audience and unverified Google emails", async () => {
    process.env.GOOGLE_CLIENT_IDS = "allowed-client.apps.googleusercontent.com";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ aud: "other-client", email_verified: "true", email: "a@b.com", sub: "1" }), {
          status: 200,
        }),
      ),
    );
    await expect(
      loginWithGoogleIdToken({ idToken: "x".repeat(30), clientType: "mobile" }),
    ).rejects.toThrow(/audience/i);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            aud: "allowed-client.apps.googleusercontent.com",
            email_verified: "false",
            email: "a@b.com",
            sub: "1",
          }),
          { status: 200 },
        ),
      ),
    );
    await expect(
      loginWithGoogleIdToken({ idToken: "x".repeat(30), clientType: "mobile" }),
    ).rejects.toThrow(/verified/i);
  });

  it("creates a verified user and issues mobile session + refresh tokens for valid ID token", async () => {
    const email = `google-${Date.now()}@gebeta.test`;
    createdEmails.push(email);
    process.env.GOOGLE_CLIENT_IDS = "allowed-client.apps.googleusercontent.com";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            aud: "allowed-client.apps.googleusercontent.com",
            email_verified: "true",
            email,
            name: "Google Test User",
            sub: "google-sub-123",
          }),
          { status: 200 },
        ),
      ),
    );

    const result = await loginWithGoogleIdToken({ idToken: "valid-token".repeat(3), clientType: "mobile" });
    expect(result.user.email).toBe(email);
    expect(result.user.verified).toBe(true);
    expect(result.sessionToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
  });
});
