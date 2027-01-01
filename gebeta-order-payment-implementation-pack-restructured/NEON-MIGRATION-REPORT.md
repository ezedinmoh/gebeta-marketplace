# NEON MIGRATION REPORT

- **Provider:** `postgresql` (`neondb` on Neon)
- **Connection env vars:** `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) configured in `.env` and `.env.local` (never committed).
- **SQLite status:** **Removed** from active architecture (0 references in `prisma/`, `src/`, `package.json`).
- **Schema additions applied safely via `prisma db push`:**
  - `Asset` & `ProductImage` (centralized Cloudinary assets)
  - `Product` catalog extensions (`cloudinaryPublicId`, `gallery`, `featured`, `externalSource`, `externalId`)
  - `PaymentAccount` (admin-managed direct transfer receiving accounts)
  - `Payment.receiptAssetId` & `Payment.rejectionReason`
  - `DeliveryAssignment` & `DeliveryLocationPing` tracking fields
- **Data preservation:** Zero existing rows dropped or overwritten.
