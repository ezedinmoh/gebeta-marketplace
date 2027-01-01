# Gebeta Marketplace — Cloudinary Asset Management

## Architecture
All uploads from Next.js customer/admin/business dashboards and Flutter go through one centralized server-side service:
- **Service:** `gebeta-nextjs/src/server/storage/cloudinary-service.ts`
- **API routes:**
  - `POST /api/uploads` (single file multipart upload)
  - `POST /api/uploads/multiple` (up to 8 files per request)
  - `GET /api/assets/[id]` (metadata read; private assets require owner or admin/manager)
  - `DELETE /api/assets/[id]` (safe deletion; blocks deleting assets linked in `ProductImage`)
- **UI component:** `gebeta-nextjs/src/components/cloudinary-uploader.tsx`
- **Flutter client:** `GebetaApiClient.uploadMultipart` + `GebetaApiService.uploadFile`

## Environment Variables (Server-Side Only)
- `CLOUDINARY_CLOUD_NAME` (verified: `dzni6h38z`)
- `CLOUDINARY_API_KEY` (never exposed to browser/mobile bundles)
- `CLOUDINARY_API_SECRET` (never exposed to browser/mobile bundles)

## Folder Organization
- `gebeta/products/sellers/{sellerId}` — seller product & gallery images
- `gebeta/businesses` — business covers/logos
- `gebeta/users/profiles` — user profile avatars
- `gebeta/payments/receipts` — private payment receipts (JPG/PNG/WebP/PDF)
- `gebeta/documents` — private supporting documents
- `gebeta/customer-uploads` — general authenticated uploads

## Security & Consistency
- **MIME validation:** images (`image/jpeg`, `image/png`, `image/webp`); documents/receipts also allow `application/pdf`.
- **Size limit:** 5 MB max per file (`MAX_UPLOAD_BYTES`).
- **Role enforcement:** product/business uploads require `seller`, `manager`, or `super_admin`; sellers cannot upload into another seller's business ID.
- **Orphan cleanup:** if Cloudinary succeeds but Neon `Asset` insert fails, `destroyOnCloudinary` removes the uploaded file automatically.
- **Delete protection:** `ProductImage` uses `onDelete: Restrict` on `Asset`, preventing deletion of referenced images.
- **Reused Liyu images:** imported Liyu Cafe products reuse their existing `liyu/products/*` Cloudinary `publicId`s and `secureUrl`s directly — zero duplicate uploads.
