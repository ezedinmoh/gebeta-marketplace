import { prisma } from "../db/prisma";
import { hashPassword, verifyPassword } from "./password";
import { generateNumericCode, generateOpaqueToken, hashToken } from "./tokens";
import { sendVerificationOtp } from "../email/email-service";

export type ClientType = "web" | "mobile";

export type AuthUserDTO = {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  verified: boolean;
  status: string;
  roles: string[];
  createdAt: string;
};

export class AuthError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

const SESSION_TTL_MS = Number(process.env.SESSION_TTL_DAYS ?? 7) * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30) * 24 * 60 * 60 * 1000;
const VERIFICATION_TTL_MS = 15 * 60 * 1000;

function toUserDTO(user: {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  verified: boolean;
  status: string;
  createdAt: Date;
  roles: Array<{ role: { name: string } }>;
}): AuthUserDTO {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    name: user.name,
    verified: user.verified,
    status: user.status,
    roles: user.roles.map((r) => r.role.name),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
}): Promise<{ user: AuthUserDTO; emailSent: boolean; verificationCodeForDev?: string }> {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone?.trim() || null;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError("EMAIL_TAKEN", "An account already uses this email.", 409);
  }
  if (phone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone } });
    if (existingPhone) {
      throw new AuthError("PHONE_TAKEN", "An account already uses this phone number.", 409);
    }
  }

  const customerRole = await prisma.role.upsert({
    where: { name: "customer" },
    update: {},
    create: { name: "customer", label: "Customer" },
  });

  const code = generateNumericCode(6);

  const user = await prisma.user.create({
    data: {
      email,
      phone,
      name: input.name.trim(),
      passwordHash: hashPassword(input.password),
      verified: false,
      status: "active",
      roles: { create: { roleId: customerRole.id } },
      verificationTokens: {
        create: {
          purpose: "EMAIL_VERIFICATION",
          codeHash: hashToken(code),
          attempts: 0,
          expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
        },
      },
      auditLogs: {
        create: {
          action: "user.register",
          resource: "user",
        },
      },
    },
    include: { roles: { include: { role: true } } },
  });

  let emailSent = false;
  try {
    await sendVerificationOtp({ to: user.email, name: user.name, code });
    emailSent = true;
  } catch (error) {
    const errCode = error && typeof error === "object" && "code" in error ? String(error.code) : "EMAIL_SEND_FAILED";
    console.error("[auth.register] verification email failed", { code: errCode });
  }

  return {
    user: toUserDTO(user),
    emailSent,
    ...(process.env.NODE_ENV !== "production" ? { verificationCodeForDev: code } : {}),
  };
}

export async function createSessionForUser(input: {
  userId: string;
  clientType: ClientType;
  userAgent?: string | null;
  deviceInfo?: string | null;
  auditAction?: string;
}): Promise<{
  user: AuthUserDTO;
  sessionToken: string;
  refreshToken?: string;
  expiresAt: string;
}> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    include: { roles: { include: { role: true } } },
  });
  if (!user) {
    throw new AuthError("USER_NOT_FOUND", "Account not found.", 404);
  }
  if (user.status === "suspended") {
    throw new AuthError("ACCOUNT_SUSPENDED", "Your account is suspended. Contact Gebeta support.", 403);
  }

  const sessionToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(sessionToken),
      clientType: input.clientType,
      userAgent: input.userAgent ?? null,
      expiresAt,
    },
  });

  let refreshToken: string | undefined;
  if (input.clientType === "mobile") {
    refreshToken = generateOpaqueToken(40);
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        deviceInfo: input.deviceInfo ?? null,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: input.auditAction ?? "user.login",
      resource: "session",
      metadata: JSON.stringify({ clientType: input.clientType }),
    },
  });

  return {
    user: toUserDTO(user),
    sessionToken,
    ...(refreshToken ? { refreshToken } : {}),
    expiresAt: expiresAt.toISOString(),
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
  clientType: ClientType;
  userAgent?: string | null;
  deviceInfo?: string | null;
}): Promise<{
  user: AuthUserDTO;
  sessionToken: string;
  refreshToken?: string;
  expiresAt: string;
}> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });

  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw new AuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }
  if (user.status === "suspended") {
    throw new AuthError("ACCOUNT_SUSPENDED", "Your account is suspended. Contact Gebeta support.", 403);
  }
  if (!user.verified) {
    throw new AuthError("EMAIL_NOT_VERIFIED", "Please verify your email before signing in.", 403);
  }

  return createSessionForUser({
    userId: user.id,
    clientType: input.clientType,
    userAgent: input.userAgent,
    deviceInfo: input.deviceInfo,
    auditAction: "user.login",
  });
}

export async function getUserBySessionToken(token: string | null | undefined): Promise<AuthUserDTO | null> {
  if (!token) return null;
  const query = () =>
    prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: { include: { roles: { include: { role: true } } } },
      },
    });
  let session;
  try {
    session = await query();
  } catch (err) {
    // Retry once on transient Neon connection / wake-up errors.
    const e = err as { code?: string; name?: string } | null;
    if (e?.code !== "P1001" && e?.name !== "PrismaClientInitializationError") throw err;
    await new Promise((resolve) => setTimeout(resolve, 600));
    session = await query();
  }

  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (session.user.status === "suspended") return null;
  return toUserDTO(session.user);
}

export async function rotateRefreshToken(input: {
  refreshToken: string;
  deviceInfo?: string | null;
}): Promise<{ sessionToken: string; refreshToken: string; expiresAt: string; user: AuthUserDTO }> {
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(input.refreshToken) },
    include: { user: { include: { roles: { include: { role: true } } } } },
  });

  if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
    throw new AuthError("INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired.", 401);
  }
  if (existing.user.status === "suspended") {
    throw new AuthError("ACCOUNT_SUSPENDED", "Your account is suspended.", 403);
  }

  const nextRefresh = generateOpaqueToken(40);
  const nextSession = generateOpaqueToken(32);
  const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction(async (tx) => {
    const createdRefresh = await tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: hashToken(nextRefresh),
        deviceInfo: input.deviceInfo ?? existing.deviceInfo,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    await tx.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedById: createdRefresh.id },
    });
    await tx.session.create({
      data: {
        userId: existing.userId,
        tokenHash: hashToken(nextSession),
        clientType: "mobile",
        expiresAt: sessionExpiresAt,
      },
    });
  });

  return {
    user: toUserDTO(existing.user),
    sessionToken: nextSession,
    refreshToken: nextRefresh,
    expiresAt: sessionExpiresAt.toISOString(),
  };
}

export async function revokeSessionToken(token: string | null | undefined): Promise<void> {
  if (!token) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
