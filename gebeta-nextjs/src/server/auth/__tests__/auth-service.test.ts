import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import {
  getUserBySessionToken,
  loginUser,
  registerUser,
  revokeSessionToken,
  rotateRefreshToken,
} from "../auth-service";

const createdEmails: string[] = [];

afterEach(async () => {
  if (createdEmails.length) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    createdEmails.length = 0;
  }
});

describe("AuthService (SQLite integration)", () => {
  it("registers a customer, blocks unverified login, verifies, supports mobile token rotation & logout", async () => {
    const email = `phase1-${Date.now()}-${Math.random().toString(36).slice(2)}@gebeta.test`;
    createdEmails.push(email);

    const registered = await registerUser({
      name: "Phase 1 Test User",
      email,
      password: "StrongPassword123!",
    });

    expect(registered.user.email).toBe(email);
    expect(registered.user.verified).toBe(false);
    expect(registered.user.roles).toContain("customer");

    // Duplicate email rejected
    await expect(
      registerUser({ name: "Dup", email, password: "StrongPassword123!" }),
    ).rejects.toThrow(/already uses this email/i);

    // Unverified login blocked
    await expect(
      loginUser({ email, password: "StrongPassword123!", clientType: "mobile" }),
    ).rejects.toThrow(/verify your email/i);

    // Mark verified directly for auth lifecycle test
    await prisma.user.update({
      where: { id: registered.user.id },
      data: { verified: true },
    });

    // Wrong password rejected
    await expect(
      loginUser({ email, password: "WrongPassword", clientType: "mobile" }),
    ).rejects.toThrow(/Invalid email or password/i);

    // Mobile login returns session + refresh tokens
    const login = await loginUser({
      email,
      password: "StrongPassword123!",
      clientType: "mobile",
      deviceInfo: "vitest-flutter-sim",
    });
    expect(login.sessionToken).toBeTruthy();
    expect(login.refreshToken).toBeTruthy();

    // Session resolves user
    const me = await getUserBySessionToken(login.sessionToken);
    expect(me?.id).toBe(registered.user.id);

    // Refresh rotates tokens and revokes old refresh token
    const rotated = await rotateRefreshToken({ refreshToken: login.refreshToken! });
    expect(rotated.refreshToken).not.toBe(login.refreshToken);
    expect(rotated.sessionToken).not.toBe(login.sessionToken);

    await expect(
      rotateRefreshToken({ refreshToken: login.refreshToken! }),
    ).rejects.toThrow(/invalid or expired/i);

    // Logout revokes session
    await revokeSessionToken(rotated.sessionToken);
    const afterLogout = await getUserBySessionToken(rotated.sessionToken);
    expect(afterLogout).toBeNull();
  });
});
