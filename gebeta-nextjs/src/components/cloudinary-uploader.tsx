"use client";

import { useState } from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";

export interface UploadedAsset {
  id: string;
  publicId: string;
  secureUrl: string;
  resourceType: string;
  format: string | null;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  folder: string;
}

export interface CloudinaryUploaderProps {
  ownerType: "product" | "business" | "user" | "payment" | "document" | "general";
  ownerId?: string | null;
  multiple?: boolean;
  accept?: string;
  value?: string[];
  onChange: (assets: UploadedAsset[]) => void;
  label?: string;
}

/**
 * Reusable Cloudinary uploader backed exclusively by Gebeta's centralized
 * server upload API (`/api/uploads` and `/api/uploads/multiple`).
 * Never exposes Cloudinary API secrets to the browser.
 */
export function CloudinaryUploader({
  ownerType,
  ownerId,
  multiple = false,
  accept = "image/jpeg,image/png,image/webp",
  value = [],
  onChange,
  label,
}: CloudinaryUploaderProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [assets, setAssets] = useState<UploadedAsset[]>([]);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("ownerType", ownerType);
      if (ownerId) formData.append("ownerId", ownerId);

      const endpoint = multiple ? "/api/uploads/multiple" : "/api/uploads";
      if (multiple) {
        for (const f of Array.from(fileList)) {
          formData.append("files", f);
        }
      } else {
        formData.append("file", fileList[0]!);
      }

      const res = await fetch(endpoint, { method: "POST", body: formData });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { asset?: UploadedAsset; assets?: UploadedAsset[] };
      } | null;

      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Upload failed (HTTP ${res.status}).`);
      }

      const uploaded = multiple
        ? json.data?.assets ?? []
        : json.data?.asset
          ? [json.data.asset]
          : [];
      const next = multiple ? [...assets, ...uploaded] : uploaded;
      setAssets(next);
      onChange(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAsset(asset: UploadedAsset) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/assets/${encodeURIComponent(asset.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(json?.message || "Could not remove asset.");
      }
      const next = assets.filter((a) => a.id !== asset.id);
      setAssets(next);
      onChange(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }

  const previewUrls = assets.length > 0 ? assets.map((a) => a.secureUrl) : value;

  return (
    <div className="space-y-2.5">
      {label && <p className="text-xs font-semibold text-gray-700">{label}</p>}
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-black/15 bg-[#f8f5f0] px-4 py-5 text-center transition hover:border-[#42104F]/50">
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin text-[#42104F]" />
        ) : multiple ? (
          <ImagePlus className="h-5 w-5 text-[#42104F]" />
        ) : (
          <UploadCloud className="h-5 w-5 text-[#42104F]" />
        )}
        <span className="text-xs font-semibold text-[#1f1622]">
          {busy
            ? "Uploading to Cloudinary…"
            : multiple
              ? "Click to upload gallery images"
              : "Click to upload file"}
        </span>
        <span className="text-[11px] text-gray-500">
          {accept.includes("pdf") ? "JPG, PNG, WebP or PDF · max 5 MB" : "JPG, PNG or WebP · max 5 MB"}
        </span>
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          disabled={busy}
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}

      {previewUrls.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {assets.length > 0
            ? assets.map((asset) => (
                <div key={asset.id} className="group relative overflow-hidden rounded-lg border border-black/10 bg-white">
                  <img
                    src={asset.secureUrl}
                    alt={asset.publicId}
                    className="h-20 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => void removeAsset(asset)}
                    disabled={busy}
                    aria-label="Remove uploaded file"
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white hover:bg-red-600"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))
            : previewUrls.map((url) => (
                <div key={url} className="overflow-hidden rounded-lg border border-black/10 bg-white">
                  <img src={url} alt="" className="h-20 w-full object-cover" />
                </div>
              ))}
        </div>
      )}
    </div>
  );
}
