# Gebeta — SQLite3 to Neon PostgreSQL Migration Report

**Date:** 2027-01-01  
**Branch:** `main`  
**Authoritative Database:** Neon PostgreSQL (`neondb`, `us-east-1`, TLS + `channel_binding=require`)

## 1. Architecture Confirmation

```text
NEON POSTGRESQL (pooled runtime + direct migration endpoints)
        │
        ▼
GEBETA SHARED BACKEND (Next.js 15 App Router /api/v1/* + Prisma 6.19.3)
   ├── Next.js Customer Website
   ├── Next.js Admin & Business Owner Dashboard
   └── Flutter Customer Android App (HTTPS API only — no DB credentials)
```

- **Credentials security:** `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) are stored exclusively in gitignored `gebeta-nextjs/.env` and `gebeta-nextjs/.env.local` (mode `0600`). Neither file is committed, and no DB credential is exposed to browser code or Flutter.

## 2. Phase 1 — SQLite3 Audit

Active repository scan across `gebeta-nextjs/src/`, `gebeta-nextjs/prisma/`, `gebeta-nextjs/package.json`, and `gebeta-flutter/lib/` (excluding `node_modules`, `.next`, `.git`, `build`, and `*.md`):

- **Active SQLite code references:** **0**
- **SQLite npm drivers (`better-sqlite3`, `libsql`, etc.):** **0**
- **Preserved backup:** `gebeta-nextjs/prisma/dev.db` (`708 KB`) retained on disk until full production acceptance is complete.
- **Prisma migrations folder:** No legacy SQLite migration directory present (`prisma db push` applied the full schema cleanly to Neon).

## 3. Phase 2 & 3 — Neon Configuration & Schema Migration

- **Prisma datasource** (`gebeta-nextjs/prisma/schema.prisma`, commit `d9e0b4d`):
  - `provider = "postgresql"`
  - `url = env("DATABASE_URL")` (Neon pooled endpoint for runtime)
  - `directUrl = env("DIRECT_URL")` (Neon direct endpoint for schema pushes/migrations)
- **`.env.example`:** Added safe `DIRECT_URL=""` placeholder only.
- **Schema push:** `pnpm --dir gebeta-nextjs exec prisma db push --skip-generate` succeeded in `43.01s`.

## 4. Phase 4 — Seeding & Row Count Verification

Executed idempotent seed (`pnpm --dir gebeta-nextjs exec tsx prisma/seed.ts`):
- `users`: 5
- `roles`: 5
- `categories`: 9
- `businesses`: 6
- `products`: 21
- `promotions`: 4
- `orders`, `checkouts`, `payments`, `reviews`, `notifications`: 0

*(Note: The 129-product Liyu Cafe import is schema-compatible and ready to execute separately if desired.)*

## 5. Production Bug Caught & Fixed During Live Neon Testing

- **Issue:** Running `cross-role-e2e.test.ts` live against remote Neon (`us-east-1`) hit Prisma's default `5000ms` interactive transaction timeout inside `placeCheckout()` (`5259ms` elapsed over TLS).
- **Fix:** Updated `prisma.$transaction(..., { maxWait: 10_000, timeout: 20_000 })` in `gebeta-nextjs/src/server/orders/order-service.ts`.

## 6. Executed Test Results Against Live Neon PostgreSQL

| Test Suite | Command | Result | Duration |
|---|---|---|---|
| Tracking Domain Unit Tests | `vitest run src/server/delivery/__tests__/tracking-domain.test.ts` | **PASS (13/13)** | `24ms` |
| Campaign & Banner Service | `vitest run src/server/growth/__tests__/campaign-service.test.ts` | **PASS (1/1)** | `5,888ms` |
| API Contract Envelopes | `vitest run src/server/__tests__/api-contract.test.ts` | **PASS (3/3)** | `5,712ms` |
| Cross-Role Marketplace E2E | `vitest run --testTimeout=60000 src/server/__tests__/cross-role-e2e.test.ts` | **PASS (1/1)** | `39,490ms` |

**Verified in `cross-role-e2e.test.ts` on Neon:**
1. Seller application → Super Admin approval → active business linked to owner
2. Owner product creation → visible in public catalog
3. Customer atomic checkout + payment + inventory decrement + price snapshot immutability (`450 ETB` preserved after product price updated to `520 ETB`)
4. Disabling product hides it from public catalog
5. Customer review hidden until Super Admin approves
6. Atomic promotion redemption enforcing `maxUses: 1`
7. Customer summary and transactions read models match authoritative Neon records

## 7. Remaining Manual / External Verification (Not Yet Executed in Sandbox)

- **Neon password rotation:** Rotate the password in the Neon console (previously pasted in chat) and update local `.env` / `.env.local`.
- **Public HTTPS backend deployment:** Deploy `gebeta-nextjs` to a public HTTPS host with `DATABASE_URL` and `DIRECT_URL` set in platform environment variables (for testing outside local Wi-Fi / over mobile data).
- **Real-device Android testing:** Rebuild Flutter release APK with `--dart-define=API_BASE_URL=https://<your-deployed-host>/api/v1` and verify registration, login, catalog, Cloudinary images, checkout, tracking, and admin sync on a physical Android phone.
- **Live Chapa & Gmail SMTP tests:** Execute with real sandbox/production credentials outside the sandbox (`smtp.gmail.com:587` times out in sandbox).
- **129-product catalog import:** Import the planned 129 normalized Liyu Cafe products with Cloudinary URLs into Neon if not yet loaded.
- **Formal Prisma migration baseline:** Optionally capture `prisma migrate diff` / baseline migration before CI/CD deploys.
- **Push to GitHub:** Run `git push origin main` from a credentialed terminal.
