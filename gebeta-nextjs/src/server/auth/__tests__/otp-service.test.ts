import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../db/prisma";
import { type EmailMessage, setEmailTransportForTesting } from "../../email/email-service";
import { getUserBySessionToken, loginUser, registerUser } from "../auth-service";
import {
  changePasswordForUser,
  issueOtp,
  requestPasswordReset,
  resetPasswordWithOtp,
  verifyEmailWithOtp,
} from "../otp-service";

const sentEmails: EmailMessage[] = [];
const createdEmails: string[] = [];

beforeEach(() => {
  sentEmails.length = 0;
  setEmailTransportForTesting({
    send: async (message) => {
      sentEmails.push(message);
      return { messageId: `mock-${sentEmails.length}` };
    },
  });
});

afterEach(async () => {
  setEmailTransportForTesting(null);
  if (createdEmails.length) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    createdEmails.length = 0;
  }
});

describe("OTP, Email & Recovery Service (SQLite + mock transport)", () => {
  it("verifies email once, blocks wrong purpose/reuse, resets password, and revokes sessions", async () => {
    const email = `otp-${Date.now()}-${Math.random().toString(36).slice(2)}@gebeta.test`;
    createdEmails.push(email);

    const { user } = await registerUser({
      name: "OTP Test User",
      email,
      password: "InitialPassword123!",
    });

    // Clear initial registration token created by registerUser so cooldown doesn't block issueOtp
    await prisma.verificationToken.deleteMany({ where: { userId: user.id } });

    const verifyCode = await issueOtp(user.id, "EMAIL_VERIFICATION");

    // Wrong purpose must fail
    await expect(
      resetPasswordWithOtp({ email, code: verifyCode, newPassword: "NewPassword123!" }),
    ).rejects.toThrow(/invalid or expired/i);

    // Verify email succeeds and sends welcome email via mock transport
    await verifyEmailWithOtp(email, verifyCode);
    const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updatedUser.verified).toBe(true);
    expect(sentEmails.some((m) => m.subject.includes("Welcome"))).toBe(true);

    // Login creates an active session
    const login = await loginUser({ email, password: "InitialPassword123!", clientType: "mobile" });
    expect(await getUserBySessionToken(login.sessionToken)).not.toBeNull();

    // Forgot password sends OTP via mock transport
    await requestPasswordReset(email);
    const resetEmail = sentEmails.find((m) => m.subject.includes("Reset your"));
    expect(resetEmail).toBeTruthy();
    const match = resetEmail!.text.match(/\b(\d{6})\b/);
    expect(match?.[1]).toBeTruthy();

    // Reset password revokes existing session & sends confirmation
    await resetPasswordWithOtp({ email, code: match![1]!, newPassword: "NewPassword123!" });
    expect(await getUserBySessionToken(login.sessionToken)).toBeNull();
    expect(sentEmails.some((m) => m.subject.includes("password was changed"))).toBe(true);

    // Old password fails, new password works
    await expect(
      loginUser({ email, password: "InitialPassword123!", clientType: "web" }),
    ).rejects.toThrow(/Invalid email or password/i);
    const newLogin = await loginUser({ email, password: "NewPassword123!", clientType: "web" });
    expect(newLogin.user.id).toBe(user.id);

    // Change password for authenticated user
    await changePasswordForUser({
      userId: user.id,
      currentPassword: "NewPassword123!",
      newPassword: "FinalPassword123!",
    });
    const finalLogin = await loginUser({ email, password: "FinalPassword123!", clientType: "web" });
    expect(finalLogin.user.id).toBe(user.id);
  });

  it("reports emailSent: false honestly when SMTP transport fails on registration", async () => {
    const email = `smtp-fail-${Date.now()}-${Math.random().toString(36).slice(2)}@gebeta.test`;
    createdEmails.push(email);

    setEmailTransportForTesting({
      send: async () => {
        const err = new Error("Connection timed out") as Error & { code?: string };
        err.code = "ETIMEDOUT";
        throw err;
      },
    });

    const result = await registerUser({
      name: "SMTP Fail User",
      email,
      password: "StrongPassword123!",
    });
    expect(result.emailSent).toBe(false);
    expect(result.user.verified).toBe(false);
  });
});
