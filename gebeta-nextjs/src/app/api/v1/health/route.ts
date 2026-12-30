import { prisma } from "@/server/db/prisma";
import { jsonError, jsonOk } from "@/server/api/http";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({ status: "ok", database: "connected", apiVersion: "v1" });
  } catch (error) {
    console.error("[health]", error);
    return jsonError("DB_UNAVAILABLE", "Database health check failed.", 503);
  }
}
