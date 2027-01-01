import { PrismaClient } from "@prisma/client";

const RETRYABLE_CODES = new Set(["P1001", "P1002", "P1008", "P1017"]);

function isTransientConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; name?: string };
  if (e.name === "PrismaClientInitializationError") return true;
  if (e.code && RETRYABLE_CODES.has(e.code)) return true;
  return false;
}

function normalizeDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const u = new URL(raw);
    if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") return raw;
    // Neon PgBouncer pooler compatibility: remove channel_binding and give cold-starts room.
    if (u.hostname.includes("neon.tech")) {
      u.searchParams.delete("channel_binding");
      if (u.hostname.includes("-pooler") && !u.searchParams.has("pgbouncer")) {
        u.searchParams.set("pgbouncer", "true");
      }
      if (!u.searchParams.has("connect_timeout")) {
        u.searchParams.set("connect_timeout", "20");
      }
      if (!u.searchParams.has("pool_timeout")) {
        u.searchParams.set("pool_timeout", "20");
      }
      if (!u.searchParams.has("connection_limit")) {
        u.searchParams.set("connection_limit", "5");
      }
    }
    return u.toString();
  } catch {
    return raw;
  }
}

function createPrismaClient() {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
  const base = new PrismaClient({
    ...(url ? { datasources: { db: { url } } } : {}),
    transactionOptions: { maxWait: 10000, timeout: 25000 },
    log: process.env.NODE_ENV === "development" ? ["warn"] : ["error"],
  });
  return base.$extends({
    query: {
      async $allOperations({ args, query }) {
        let lastErr: unknown;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            return await query(args);
          } catch (err) {
            lastErr = err;
            if (!isTransientConnectionError(err) || attempt === 2) throw err;
            await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
          }
        }
        throw lastErr;
      },
    },
  }) as unknown as PrismaClient;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
