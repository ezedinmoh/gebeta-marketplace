import crypto from "node:crypto";
import { prisma } from "../db/prisma";
import { AuthError } from "./auth-service";
import { hashPassword, verifyPassword } from "./password";
import { generateNumericCode, hashToken } from "./tokens";
import {
  sendPasswordChangedNotice,
  sendPasswordResetOtp,
  sendVerificationOtp,
  sendWelcomeEmail,
} from "../email/email-service";

export type OtpPurpose = "EMAIL_VERIFICATION" | "PASSWORD_RESET" | "EMAIL_CHANGE";

function otpConfig() {
  return {
    length: Number(process.env.OTP_LENGTH ?? 6),
    expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES ?? 15),
    resendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60),
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
  };
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function issueOtp(userId: string, purpose: OtpPurpose): Promise<string> {
  const cfg = otpConfig();
  const recent = await prisma.verificationToken.findFirst({
    where: { userId, purpose, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (recent && Date.now() - recent.createdAt.getTime() < cfg.resendCooldownSeconds * 1000) {
    throw new AuthError("OTP_COOLDOWN", "Please wait before requesting a new code.", 429);
  }

  const code = generateNumericCode(cfg.length);
  const expiresAt = new Date(Date.now() + cfg.expiryMinutes * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    // Supersede any prior active OTPs for this user + purpose
    await tx.verificationToken.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await tx.verificationToken.create({
      data: {
        userId,
        purpose,
        codeHash: hashToken(code),
        attempts: 0,
        expiresAt,
      },
    });
  });

  return code;
}

export async function consumeOtp(userId: string, purpose: OtpPurpose, code: string): Promise<void> {
  const cfg = otpConfig();
  const token = await prisma.verificationToken.findFirst({
    where: { userId, purpose, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!token) {
    throw new AuthError("INVALID_OTP", "Verification code is invalid or expired.", 400);
  }
  if (token.expiresAt < new Date()) {
    throw new AuthError("OTP_EXPIRED", "Verification code has expired. Request a new one.", 400);
  }
  if (token.attempts >= cfg.maxAttempts) {
    throw new AuthError("OTP_MAX_ATTEMPTS", "Too many invalid attempts. Request a new code.", 429);
  }

  const matches = constantTimeEquals(token.codeHash, hashToken(code.trim()));
  if (!matches) {
    await prisma.verificationToken.update({
      where: { id: token.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AuthError("INVALID_OTP", "Verification code is invalid.", 400);
  }

  const consumed = await prisma.verificationToken.updateMany({
    where: { id: token.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count === 0) {
    throw new AuthError("INVALID_OTP", "Verification code has already been used.", 400);
  }
}

function logEmailFailure(event: string, error: unknown): void {
  const errCode = error && typeof error === "object" && "code" in error ? String(error.code) : "EMAIL_SEND_FAILED";
  console.error(`[auth.${event}] email send failed`, { code: errCode });
}

export async function verifyEmailWithOtp(
  email: string,
  code: string,
): Promise<{ userId: string | null; newlyVerified: boolean }> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) throw new AuthError("INVALID_OTP", "Verification code is invalid or expired.", 400);
  if (user.verified) return { userId: user.id, newlyVerified: false };

  await consumeOtp(user.id, "EMAIL_VERIFICATION", code);
  await prisma.user.update({ where: { id: user.id }, data: { verified: true } });
  try {
    await sendWelcomeEmail({ to: user.email, name: user.name });
  } catch (error) {
    logEmailFailure("welcome", error);
  }
  return { userId: user.id, newlyVerified: true };
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Privacy-safe: never reveal whether the email exists
  if (!user || user.verified || user.status === "suspended") return;
  const code = await issueOtp(user.id, "EMAIL_VERIFICATION");
  await sendVerificationOtp({ to: user.email, name: user.name, code });
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Privacy-safe: never reveal whether the email exists
  if (!user || user.status === "suspended") return;
  const code = await issueOtp(user.id, "PASSWORD_RESET");
  await sendPasswordResetOtp({ to: user.email, name: user.name, code });
}

export async function resetPasswordWithOtp(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() } });
  if (!user) throw new AuthError("INVALID_OTP", "Reset code is invalid or expired.", 400);

  await consumeOtp(user.id, "PASSWORD_RESET", input.code);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "user.password_reset", resource: "user", resourceId: user.id },
    });
  });

  try {
    await sendPasswordChangedNotice({ to: user.email, name: user.name });
  } catch (error) {
    logEmailFailure("password_changed", error);
  }
}

export async function changePasswordForUser(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) throw new AuthError("UNAUTHENTICATED", "Account not found.", 401);
  if (!verifyPassword(input.currentPassword, user.passwordHash)) {
    throw new AuthError("INVALID_CREDENTIALS", "Current password is incorrect.", 400);
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    });
    await tx.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "user.password_change", resource: "user", resourceId: user.id },
    });
  });
  try {
    await sendPasswordChangedNotice({ to: user.email, name: user.name });
  } catch (error) {
    logEmailFailure("password_changed", error);
  }
}
