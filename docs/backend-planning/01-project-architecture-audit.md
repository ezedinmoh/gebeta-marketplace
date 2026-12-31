# 01 — Project Architecture Audit

- **Audit Status:** `VERIFIED` (Live inspection + automated test execution)
- **Repository Root:** `/home/ezedinmoh/Projects/gebeta-marketplace`
- **Branch / Commit:** `main` at `71c7ee2` (`fix: track Gebeta Next.js as regular project directory`)
- **Runtime Toolchain:** Node `v24.20.0`, pnpm `12.3.4` (`flutter` CLI not in `PATH` in this environment)

## A. Repository Baseline

| Area | Current Verified State (`71c7ee2`) |
|---|---|
| Next.js App | `gebeta-nextjs/` (tracked directly in monorepo) |
| Framework / Runtime | Next.js 15 App Router, React 19, TypeScript (`strict: true`), Tailwind CSS 4 |
| `next.config.ts` | `outputFileTracingRoot: __dirname`, `images.unoptimized: true`, `typescript.ignoreBuildErrors: false`, `eslint.ignoreDuringBuilds: true` |
| `tsconfig.json` | `target: ES2022`, `moduleResolution: bundler`, alias `@/* -> ./src/*`, `strict: true` |
| App Router `page.tsx` | **99** total (**41** customer/general, **48** `/dashboard`, **7** `/business`, **3** `/rider`) |
| API Route Handlers (`route.ts`) | **49** under `src/app/api/v1/**` |
| Client Service Files | **64** under `src/services/` (including dashboard services) |
| Server Domain Modules | `src/server/` (`api`, `auth`, `catalog`, `db`, `delivery`, `email`, `growth`, `orders`, `payments`, `storage`, `support`) |
| ORM & Database | Prisma 6 + SQLite (`prisma/schema.prisma`, `prisma/seed.ts`, `prisma/dev.db`) |
| Automated Tests | **12** Vitest files under `src/server/**/__tests__/` (**63/63 tests passed**) |
| Flutter Customer App | `gebeta-flutter/` (**38** Dart files under `lib/`; `http ^1.7.0`, `provider`, `go_router`, `shared_preferences`) |

## B. Verified Architecture Diagram

```text
Next.js Customer / Admin / Seller / Rider Web (99 pages)
   ├── src/services/* (legacy localStorage + auth-service wired to /api/v1/auth/*)
   └── src/lib/api-client.ts (credentials: "include")
                    │
                    ▼
        Shared REST/JSON API (49 /api/v1/* routes)
                    │
        Shared Server Domain Layer (src/server/*)
   ├── auth (scrypt, OTP, sessions, rotating refresh tokens, RBAC)
   ├── catalog (businesses, categories, products, seller applications)
   ├── orders (pricing.ts, parent checkout, multi-shop split, idempotency)
   ├── payments (fee-service.ts, receipt-store.ts, transfer verify, refunds)
   ├── delivery (rider assignment, GPS location pings)
   ├── growth (unified reviews, promotions, atomic redemption)
   ├── support (tickets, replies, notifications)
   └── email (Nodemailer Gmail SMTP adapter + test mock transport)
                    │
                    ▼
           Prisma 6 + SQLite (prisma/dev.db)

Flutter Customer App (gebeta-flutter/, 38 Dart files)
   └── Currently local/demo (GebetaRepository + SharedPreferences) — NOT YET wired to /api/v1/*
```

## C. App Router Layouts & Provider Map

- Root layout & global boundaries: `gebeta-nextjs/src/app/layout.tsx`, `providers.tsx`, `error.tsx`, `not-found.tsx`, `globals.css`.
- Route areas:
  - Customer/public: `/`, `/welcome`, `/menu`, `/shops`, `/shop/[id]`, `/product/[id]`, `/product/[id]/customize`, `/cart`, `/bag`, `/checkout`, `/order-placed/[id]`, `/orders/**`, `/track`, `/delivery`, `/sell`, `/seller`, `/account`, `/profile/**`, `/privacy`, `/terms`.
  - Auth: `/login`, `/create-account`, `/verify-email`, `/forgot-password`, `/reset-password`, `/account-created`, `/auth/callback`.
  - Admin/operations: `/dashboard/**` (48 pages).
  - Business owner: `/business/**` (7 pages).
  - Delivery partner: `/rider/**` (3 pages).

## D. Client / Server Boundary Risks & High-Risk Issues

1. **Dual persistence during migration (`PARTIAL`):** While `src/server/` and all **49** `/api/v1/*` routes exist and pass tests, many Next.js client services under `src/services/` (outside `auth-service.ts`) still read/write browser `localStorage` (`gebeta.data.v2`).
2. **Flutter not yet integrated (`MISSING`):** `gebeta-flutter/lib/core/services/gebeta_repository.dart` still uses local seeded `SharedPreferences` and has no `/api/v1/*` HTTP client or `flutter_secure_storage`.
3. **ESLint bypassed on build (`MEDIUM`):** `next.config.ts` sets `eslint.ignoreDuringBuilds: true`.
4. **Live SMTP blocked in sandbox (`BLOCKED`):** Outbound `smtp.gmail.com:587` previously timed out (`ETIMEDOUT`) in this sandbox environment; automated tests verify email flows via mock transport.
5. **Flutter CLI unavailable (`BLOCKED`):** `flutter` is not in `PATH` in this environment, so `flutter test` / `flutter analyze` cannot execute here.

## E. Runtime Verification Status

| Command | Exit Code | Result |
|---|---|---|
| `pnpm --dir gebeta-nextjs exec vitest run src/server/` | `0` | **12/12 test files passed, 63/63 tests passed** (`9.56s`) |
| `which flutter` | `1` | `FLUTTER_NOT_IN_PATH` |
