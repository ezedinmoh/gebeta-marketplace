import { NextResponse } from "next/server";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken } from "@/server/api/http";
import {
  AssetError,
  uploadAssetToCloudinary,
  type AssetOwnerType,
} from "@/server/storage/cloudinary-service";

const MAX_FILES_PER_REQUEST = 8;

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
    const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File);
    if (!files.length) {
      return NextResponse.json(
        { success: false, message: "Provide one or more files in the `files` field.", errors: ["MISSING_FILES"] },
        { status: 400 },
      );
    }
    if (files.length > MAX_FILES_PER_REQUEST) {
      return NextResponse.json(
        {
          success: false,
          message: `You can upload at most ${MAX_FILES_PER_REQUEST} files at once.`,
          errors: ["TOO_MANY_FILES"],
        },
        { status: 400 },
      );
    }

    const ownerType = String(formData.get("ownerType") ?? "product") as AssetOwnerType;
    const ownerId = formData.get("ownerId") ? String(formData.get("ownerId")) : null;

    const isAdmin = user.roles.includes("super_admin") || user.roles.includes("manager");
    const isSeller = user.roles.includes("seller");
    if ((ownerType === "product" || ownerType === "business") && !isAdmin && !isSeller) {
      return NextResponse.json(
        { success: false, message: "Only sellers or admins can upload product galleries.", errors: ["FORBIDDEN"] },
        { status: 403 },
      );
    }

    const assets = [];
    for (const file of files) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const asset = await uploadAssetToCloudinary({
        bytes,
        mimeType: file.type,
        originalFilename: file.name,
        ownerType,
        ownerId,
        uploadedById: user.id,
      });
      assets.push(asset);
    }

    return NextResponse.json(
      {
        success: true,
        data: { assets },
        message: `${assets.length} file(s) uploaded successfully.`,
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
      { success: false, message: "Multiple upload failed.", errors: [String(error)] },
      { status: 500 },
    );
  }
}
