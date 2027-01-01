import { NextResponse } from "next/server";
import { getUserBySessionToken } from "@/server/auth/auth-service";
import { extractSessionToken } from "@/server/api/http";
import { AssetError, deleteAssetSafely, getAssetById } from "@/server/storage/cloudinary-service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required.", errors: ["UNAUTHENTICATED"] },
        { status: 401 },
      );
    }
    const asset = await getAssetById({ assetId: id, actorId: user.id, actorRoles: user.roles });
    return NextResponse.json({
      success: true,
      data: { asset },
      message: "Asset retrieved.",
    });
  } catch (error) {
    if (error instanceof AssetError) {
      return NextResponse.json(
        { success: false, message: error.message, errors: [error.code] },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to retrieve asset.", errors: [String(error)] },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getUserBySessionToken(extractSessionToken(request));
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required.", errors: ["UNAUTHENTICATED"] },
        { status: 401 },
      );
    }
    const result = await deleteAssetSafely({ assetId: id, actorId: user.id, actorRoles: user.roles });
    return NextResponse.json({
      success: true,
      data: result,
      message: "Asset deleted successfully.",
    });
  } catch (error) {
    if (error instanceof AssetError) {
      return NextResponse.json(
        { success: false, message: error.message, errors: [error.code] },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { success: false, message: "Failed to delete asset.", errors: [String(error)] },
      { status: 500 },
    );
  }
}
