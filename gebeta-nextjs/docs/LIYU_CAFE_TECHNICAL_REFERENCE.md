# Liyu Cafe — Technical Reference Audit

> Read-only reference audit. Liyu Cafe code, database, and Cloudinary assets were **not modified**.

## 1. Database & Prisma Architecture
- **Provider:** PostgreSQL (Neon) with `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_URL")`.
- **Prisma schema:** `liyu-cafe/prisma/schema.prisma` (1,155 lines).
- **Live read-only counts:**
  - `Category`: **14** (`burgers`, `pizza`, `chicken`, `sandwiches`, `wraps`, `mains`, `fasting`, `fish`, `hot-drinks`, `cold-drinks`, `juices`, `milkshakes`, `bakery`, `bottled`)
  - `Product`: **129**
- **Key models:** `Category`, `Product` (slug `id`, `name`, `nameAm`, `description`, `price`, `oldPrice`, `image`, `gallery[]`, `rating`, `reviewCount`, `available`, `status`, `dietary[]`, `keywords[]`, `tags[]`, `ingredients`, `steps`), `OptionGroup`, `OptionChoice`, `Media`.

## 2. Cloudinary Architecture
- **Cloud name:** `dzni6h38z` (configured via `CLOUDINARY_CLOUD_NAME` / `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`).
- **URL builder (`src/lib/cloudinary.ts`):** Builds responsive URLs (`w_`, `q_auto`, `f_auto`, `c_limit`) for `liyu/products/{category}/{filename}` without double-wrapping existing Cloudinary URLs.
- **Asset manifest (`src/lib/liyu-assets.ts`):** Lists 131 product image stems (`bakery/*`, `drinks/*`, `fasting/*`, `food/*`) plus `aliases` and `resolveProductImage(id, name)` matcher.
- **Signed REST upload pattern (`src/lib/receipt-storage.ts`):**
  - Uses SHA-1 signature over sorted params + API secret.
  - Posts multipart `FormData` directly to `https://api.cloudinary.com/v1_1/{cloudName}/{resourceType}/upload`.
  - Distinguishes `image` vs `raw` (PDF) resource types.
  - Retry + timeout handling (`15s`).
- **Security finding (NOT copied):** `src/app/admin/(dashboard)/menu/actions.ts` contains hardcoded fallback Cloudinary credentials. Gebeta strictly reads credentials from server environment variables only.
