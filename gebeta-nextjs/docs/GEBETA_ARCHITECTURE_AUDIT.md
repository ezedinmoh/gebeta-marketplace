# Gebeta Marketplace — Architecture Audit

## 1. Existing Stack
- **Database:** Neon PostgreSQL (`DATABASE_URL` + `DIRECT_URL` configured in `.env` and `.env.local`).
- **ORM:** Prisma `6.19.3` (`provider = "postgresql"`).
- **Web App:** Next.js 15 App Router (customer storefront, super-admin dashboard, business-owner dashboard, shared `/api/*` backend).
- **Mobile App:** Flutter (`gebeta-flutter`) using `http` + `GebetaApiService` against `/api/v1/*`. **No SQLite dependency** in `pubspec.yaml`.
- **Auth:** Server-side session cookies (web) + Bearer access/refresh tokens (mobile), email/password, OTP verification, and Google OAuth ID-token verification (`POST /api/v1/auth/google`).

## 2. Live Neon Database State (Pre-Import)
- `users`: 5
- `businesses`: **6 active sellers**
  1. Fresh Press Addis (`fresh-press`, `cmyci3uoz000sq8cekq18q2yo`)
  2. Habesha Kitchen (`habesha-kitchen`, `cmyci3v3g000tq8ce7gqepwfx`)
  3. Burger House (`burger-house`, `cmyci3vaq000uq8ceo1uurf9x`, ownerId: `user-seller`)
  4. Slice & Co. (`slice-co`, `cmyci3vhx000vq8ceqmo2c5ea`)
  5. Kaffa Roasters (`kaffa-roasters`, `cmyci3vp5000wq8ceu1pxqb1b`)
  6. Sweet Addis (`sweet-addis`, `cmyci3vwf000xq8ceyk80e9lq`)
- `categories`: 9
- `products`: 21
- `orders`: 0

## 3. Gaps Found & Addressed
| Area | Finding | Resolution |
|---|---|---|
| Centralized Asset Model | No `Asset` or `ProductImage` table | Added `Asset` and `ProductImage` in `prisma/schema.prisma` and pushed safely to Neon |
| Cloudinary Upload API | Only local filesystem `receipt-store.ts` existed | Implemented `cloudinary-service.ts`, `/api/uploads`, `/api/uploads/multiple`, `/api/assets/[id]` |
| Product Import | Only 21 seed products | Created idempotent `prisma/import-liyu-products.ts` importing all 129 Liyu Cafe products across the 6 real sellers (22/22/22/21/21/21) |
| Web Upload Component | Dashboards had demo-only upload placeholders | Added reusable `CloudinaryUploader` component calling centralized backend API |
| Flutter Uploads | No multipart upload helper | Added `uploadMultipart` to `api_client.dart` and `uploadFile` to `gebeta_api_service.dart` |
