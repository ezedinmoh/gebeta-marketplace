import { NextResponse } from "next/server";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken } from "@/server/api/http";
import {
  AssetError,
  uploadAssetToCloudinary,
  type AssetOwnerType,
} from "@/server/storage/cloudinary-service";
import { prisma } from "@/server/db/prisma";

const VALID_OWNER_TYPES: ReadonlySet<string> = new Set([
  "product",
  "business",
  "user",
  "payment",
  "document",
  "general",
]);

export async function POST(request: Request) {
  try {
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required.", errors: ["UNAUTHENTICATED"] },
        { status: 401 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "A file field is required.", errors: ["MISSING_FILE"] },
        { status: 400 },
      );
    }

    const rawOwnerType = String(formData.get("ownerType") ?? "general");
    const ownerType = (VALID_OWNER_TYPES.has(rawOwnerType) ? rawOwnerType : "general") as AssetOwnerType;
    const ownerId = formData.get("ownerId") ? String(formData.get("ownerId")) : null;

    // Authorization checks for privileged upload targets
    const isAdmin = user.roles.includes("super_admin") || user.roles.includes("manager");
    if (ownerType === "product" || ownerType === "business") {
      const isSeller = user.roles.includes("seller");
      if (!isAdmin && !isSeller) {
        return NextResponse.json(
          { success: false, message: "Only sellers or admins can upload product/business assets.", errors: ["FORBIDDEN"] },
          { status: 403 },
        );
      }
      if (!isAdmin && ownerId) {
        const business = await prisma.business.findUnique({ where: { id: ownerId }, select: { ownerId: true } });
        if (business && business.ownerId !== user.id) {
          return NextResponse.json(
            { success: false, message: "You cannot upload assets for another seller's business.", errors: ["FORBIDDEN"] },
            { status: 403 },
          );
        }
      }
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const asset = await uploadAssetToCloudinary({
      bytes,
      mimeType: file.type,
      originalFilename: file.name,
      ownerType,
      ownerId,
      uploadedById: user.id,
    });

    return NextResponse.json(
      {
        success: true,
        data: { asset },
        message: "File uploaded successfully.",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AssetError) {
      return NextResponse.json(
        { success: false, message: error.message, errors: [error.code] },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { success: false, message: "Upload failed.", errors: [String(error)] },
      { status: 500 },
    );
  }
}
