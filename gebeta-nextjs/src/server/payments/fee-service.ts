import { prisma } from "../db/prisma";
export class FeeError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "FeeError";
  }
}
/** Gebeta service fee configuration. Defaults to 0 so existing totals stay unchanged until configured. */
export async function getFeeConfig() {
  const config = await prisma.feeConfig.upsert({
    where: { key: "platform" },
    update: {},
    create: { key: "platform", serviceFee: 0, currency: "ETB" },
  });
  return config;
}
export async function updateFeeConfig(input: { actorId: string; actorRoles: readonly string[]; serviceFee: number }) {
  const allowed = input.actorRoles.includes("super_admin") || input.actorRoles.includes("manager");
  if (!allowed) {
    throw new FeeError("FORBIDDEN", "Only Gebeta staff can update fees.", 403);
  }
  if (!Number.isInteger(input.serviceFee) || input.serviceFee < 0) {
    throw new FeeError("INVALID_FEE", "Service fee must be a non-negative integer.", 400);
  }
  const updated = await prisma.feeConfig.upsert({
    where: { key: "platform" },
    update: { serviceFee: input.serviceFee },
    create: { key: "platform", serviceFee: input.serviceFee, currency: "ETB" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "fee.updated",
      resource: "fee_config",
      resourceId: updated.id,
      metadata: JSON.stringify({ serviceFee: input.serviceFee }),
    },
  });
  return updated;
}
