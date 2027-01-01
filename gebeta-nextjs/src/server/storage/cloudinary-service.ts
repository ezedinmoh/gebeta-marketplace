import crypto from "node:crypto";
import { prisma } from "../db/prisma";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type AssetOwnerType =
  | "product"
  | "business"
  | "user"
  | "payment"
  | "document"
  | "general";

export class AssetError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "AssetError";
  }
}

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export function getCloudinaryConfig(): CloudinaryConfig {
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ||
    "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || "";
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AssetError(
      "CLOUDINARY_NOT_CONFIGURED",
      "Cloudinary server credentials are not configured.",
      503,
    );
  }
  return { cloudName, apiKey, apiSecret };
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const toSign =
    Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join("&") + apiSecret;
  return crypto.createHash("sha1").update(toSign).digest("hex");
}

export function resolveCloudinaryFolder(
  ownerType: AssetOwnerType,
  ownerId?: string | null,
): string {
  const safeId = ownerId ? ownerId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) : "";
  switch (ownerType) {
    case "product":
      return safeId ? `gebeta/products/sellers/${safeId}` : "gebeta/products";
    case "business":
      return "gebeta/businesses";
    case "user":
      return "gebeta/users/profiles";
    case "payment":
      return "gebeta/payments/receipts";
    case "document":
      return "gebeta/documents";
    default:
      return "gebeta/customer-uploads";
  }
}

export function validateUploadFile(input: {
  mimeType: string;
  size: number;
  ownerType: AssetOwnerType;
}): "image" | "raw" {
  const allowPdf = input.ownerType === "payment" || input.ownerType === "document" || input.ownerType === "general";
  const allowedSet = allowPdf ? ALLOWED_DOCUMENT_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
  if (!allowedSet.has(input.mimeType)) {
    throw new AssetError(
      "INVALID_FILE_TYPE",
      allowPdf
        ? "Only JPG, PNG, WebP, or PDF files are allowed."
        : "Only JPG, PNG, or WebP images are allowed.",
      400,
    );
  }
  if (!Number.isFinite(input.size) || input.size <= 0) {
    throw new AssetError("EMPTY_FILE", "Uploaded file is empty.", 400);
  }
  if (input.size > MAX_UPLOAD_BYTES) {
    throw new AssetError(
      "FILE_TOO_LARGE",
      `File exceeds the maximum size of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`,
      413,
    );
  }
  return input.mimeType === "application/pdf" ? "raw" : "image";
}

async function destroyOnCloudinary(
  publicId: string,
  resourceType: string,
  config: CloudinaryConfig,
): Promise<boolean> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signParams({ public_id: publicId, timestamp }, config.apiSecret);
  const body = new URLSearchParams({
    public_id: publicId,
    timestamp,
    api_key: config.apiKey,
    signature,
  });
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${encodeURIComponent(resourceType)}/destroy`,
    {
      method: "POST",
      body,
      signal: AbortSignal.timeout(15_000),
    },
  );
  return res.ok;
}

/**
 * Centralized single-file upload:
 * 1. Validates MIME type & size.
 * 2. Uploads to Cloudinary using signed REST API.
 * 3. Persists metadata in Neon `Asset` table.
 * 4. If DB persistence fails, cleans up the orphaned Cloudinary file automatically.
 */
export async function uploadAssetToCloudinary(input: {
  bytes: Uint8Array;
  mimeType: string;
  originalFilename?: string | null;
  ownerType: AssetOwnerType;
  ownerId?: string | null;
  uploadedById: string;
  isPrivate?: boolean;
}) {
  const resourceType = validateUploadFile({
    mimeType: input.mimeType,
    size: input.bytes.byteLength,
    ownerType: input.ownerType,
  });
  const config = getCloudinaryConfig();
  const folder = resolveCloudinaryFolder(input.ownerType, input.ownerId);
  const publicIdStem = `${input.ownerType}-${Date.now().toString(36)}-${crypto.randomBytes(6).toString("hex")}`;
  const timestamp = String(Math.floor(Date.now() / 1000));

  const paramsToSign: Record<string, string> = {
    folder,
    public_id: publicIdStem,
    timestamp,
  };
  const signature = signParams(paramsToSign, config.apiSecret);

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(input.bytes)], { type: input.mimeType }),
    input.originalFilename || `${publicIdStem}`,
  );
  formData.append("folder", folder);
  formData.append("public_id", publicIdStem);
  formData.append("timestamp", timestamp);
  formData.append("api_key", config.apiKey);
  formData.append("signature", signature);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/upload`,
    {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(20_000),
    },
  );
  const data = (await uploadRes.json().catch(() => null)) as {
    public_id?: string;
    secure_url?: string;
    resource_type?: string;
    format?: string;
    bytes?: number;
    width?: number;
    height?: number;
    error?: { message?: string };
  } | null;

  if (!uploadRes.ok || !data?.secure_url || !data.public_id) {
    throw new AssetError(
      "UPLOAD_FAILED",
      data?.error?.message || `Cloudinary upload failed (HTTP ${uploadRes.status}).`,
      502,
    );
  }

  try {
    const asset = await prisma.asset.create({
      data: {
        publicId: data.public_id,
        secureUrl: data.secure_url,
        resourceType: data.resource_type ?? resourceType,
        format: data.format ?? null,
        originalFilename: input.originalFilename ?? null,
        mimeType: input.mimeType,
        size: data.bytes ?? input.bytes.byteLength,
        width: typeof data.width === "number" ? data.width : null,
        height: typeof data.height === "number" ? data.height : null,
        folder,
        isPrivate:
          input.isPrivate ??
          (input.ownerType === "payment" || input.ownerType === "document"),
        uploadedById: input.uploadedById,
        ownerType: input.ownerType,
        ownerId: input.ownerId ?? null,
      },
    });
    return asset;
  } catch (dbError) {
    // Cleanup orphaned asset on Cloudinary if Neon persistence fails.
    await destroyOnCloudinary(data.public_id, data.resource_type ?? resourceType, config).catch(() => {});
    throw dbError;
  }
}

export async function getAssetById(input: {
  assetId: string;
  actorId: string;
  actorRoles: readonly string[];
}) {
  const asset = await prisma.asset.findUnique({ where: { id: input.assetId } });
  if (!asset) throw new AssetError("ASSET_NOT_FOUND", "Asset not found.", 404);

  const isAdmin =
    input.actorRoles.includes("super_admin") || input.actorRoles.includes("manager");
  if (asset.isPrivate && !isAdmin && asset.uploadedById !== input.actorId) {
    throw new AssetError("FORBIDDEN", "You do not have access to this private asset.", 403);
  }
  return asset;
}

/**
 * Safe asset deletion:
 * - Verifies caller owns the asset or is admin/manager.
 * - Never deletes an asset still referenced by `ProductImage`.
 * - Deletes from Cloudinary first, then Neon.
 */
export async function deleteAssetSafely(input: {
  assetId: string;
  actorId: string;
  actorRoles: readonly string[];
}) {
  const asset = await prisma.asset.findUnique({
    where: { id: input.assetId },
    include: { _count: { select: { productImages: true } } },
  });
  if (!asset) throw new AssetError("ASSET_NOT_FOUND", "Asset not found.", 404);

  const isAdmin =
    input.actorRoles.includes("super_admin") || input.actorRoles.includes("manager");
  if (!isAdmin && asset.uploadedById !== input.actorId) {
    throw new AssetError("FORBIDDEN", "You do not have permission to delete this asset.", 403);
  }
  if (asset._count.productImages > 0) {
    throw new AssetError(
      "ASSET_IN_USE",
      "This asset is currently linked to one or more products and cannot be deleted.",
      409,
    );
  }

  const config = getCloudinaryConfig();
  await destroyOnCloudinary(asset.publicId, asset.resourceType, config).catch(() => {});
  await prisma.asset.delete({ where: { id: asset.id } });
  return { deleted: true, id: asset.id };
}
