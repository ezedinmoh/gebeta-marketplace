import { prisma } from "../db/prisma";
import { AuthError, type AuthUserDTO, type ClientType } from "./auth-service";
import { generateOpaqueToken, hashToken } from "./tokens";
import { hashPassword } from "./password";

const SESSION_TTL_MS = Number(process.env.SESSION_TTL_DAYS ?? 7) * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30) * 24 * 60 * 60 * 1000;

export type VerifiedGoogleProfile = {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

function allowedClientIds(): string[] {
  return (process.env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * Verifies a Google ID token server-side against Google's tokeninfo endpoint.
 * Never trusts client-supplied email/profile claims without verified `aud` and `email_verified`.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
  const clientIds = allowedClientIds();
  if (!clientIds.length) {
    throw new AuthError(
      "OAUTH_NOT_CONFIGURED",
      "Google OAuth is not configured. Set GOOGLE_CLIENT_IDS on the server.",
      503,
    );
  }

  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  if (!response.ok) {
    throw new AuthError("INVALID_GOOGLE_TOKEN", "Invalid or expired Google ID token.", 401);
  }

  const payload = (await response.json()) as Record<string, string | undefined>;
  if (!payload.aud || !clientIds.includes(payload.aud)) {
    throw new AuthError("INVALID_GOOGLE_AUDIENCE", "Google token audience does not match this app.", 401);
  }
  if (payload.email_verified !== "true" || !payload.email || !payload.sub) {
    throw new AuthError("GOOGLE_EMAIL_UNVERIFIED", "Google account email must be verified.", 403);
  }

  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: payload.name?.trim() || payload.email.split("@")[0] || "Gebeta User",
    emailVerified: true,
  };
}

export async function loginWithGoogleIdToken(input: {
  idToken: string;
  clientType: ClientType;
  userAgent?: string | null;
  deviceInfo?: string | null;
}): Promise<{
  user: AuthUserDTO;
  sessionToken: string;
  refreshToken?: string;
  expiresAt: string;
}> {
  const profile = await verifyGoogleIdToken(input.idToken);

  let user = await prisma.user.findUnique({
    where: { email: profile.email },
    include: { roles: { include: { role: true } } },
  });

  if (!user) {
    const customerRole = await prisma.role.upsert({
      where: { name: "customer" },
      update: {},
      create: { name: "customer", label: "Customer" },
    });
    user = await prisma.user.create({
      data: {
        email: profile.email,
        name: profile.name,
        passwordHash: hashPassword(generateOpaqueToken(32)),
        verified: true,
        status: "active",
        roles: { create: { roleId: customerRole.id } },
        auditLogs: {
          create: {
            action: "user.google_register",
            resource: "user",
          },
        },
      },
      include: { roles: { include: { role: true } } },
    });
  } else if (user.status === "suspended") {
    throw new AuthError("ACCOUNT_SUSPENDED", "Your account is suspended. Contact Gebeta support.", 403);
  } else if (!user.verified) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { verified: true },
      include: { roles: { include: { role: true } } },
    });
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
      action: "user.google_login",
      resource: "session",
      metadata: JSON.stringify({ clientType: input.clientType }),
    },
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      verified: user.verified,
      status: user.status,
      roles: user.roles.map((r) => r.role.name),
      createdAt: user.createdAt.toISOString(),
    },
    sessionToken,
    ...(refreshToken ? { refreshToken } : {}),
    expiresAt: expiresAt.toISOString(),
  };
}
