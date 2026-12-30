# Gebeta Marketplace (`gebeta-nextjs`) — Deployment Readiness Investigation

Verification target: `/home/ezedinmoh/Projects/gebeta-marketplace/gebeta-nextjs` (Flutter directory excluded).
All commands below were executed in that directory; no source files, commits, or database seed data were modified (`prisma/dev.db` was backed up to `/tmp/gebeta-dev-backup.db` before the test run and restored afterwards; SHA-256 identical before and after: `ef8a9dd9…369ea5b`).

## 1. Summary answer

**Verdict: PARTIALLY IMPLEMENTED — not production-ready.**

There are genuinely two applications living in this repo:

1. **A real, working backend slice** — Next.js App Router API routes under `/api/v1/*`, backed by Prisma 6 + SQLite (`prisma/schema.prisma`, 423 lines, 26 models) with real server services for auth (scrypt password hashing, hashed opaque session/refresh tokens, OTP verification with cooldown/attempt limits, audit logs), catalog, orders (multi-shop splitting, server-computed totals, idempotency, state machine with RBAC), payments/refunds, delivery assignment + GPS pings, reviews/promotions moderation, support tickets and notifications. It has 15 integration tests across 10 files that all pass against the seeded SQLite database. `pnpm typecheck` and `pnpm build` both succeed with zero errors.
2. **The entire customer- and operator-facing UI** — storefront, cart, checkout, Chapa/bank-transfer payments, order tracking, profile management, seller/business/rider dashboards and the super-admin console — still runs on the migrated client-side `localStorage` mock services (`src/services/app-store.ts`, `checkout-service.ts`, `order-service.ts`, `marketplace-service.ts`, `dashboard/*`). None of it reads or writes the database. The typed API client that could connect them (`src/lib/gebeta-api.ts`) exists but has **zero consumers** outside its own file.

Consequences that alone block production:

- Orders placed in the UI never reach `prisma/dev.db` (table `"Order"` has **0 rows**; `Payment`, `Refund`, `Review`, `Promotion`, `Rider`, `SupportTicket`, `Notification`, `DeliveryAssignment` all have **0 rows**). Only auth/audit data is real.
- Chapa payment is explicitly unimplemented in the UI path (`src/services/checkout-service.ts`: `updateChapaPayment` throws `"Chapa verification is not connected. Payment remains pending until the provider confirms it."`), and no server-side Chapa integration exists either.
- The database is a committed-workflow SQLite file (`prisma/dev.db`) with no migrations directory and no `prisma generate/migrate/seed/db push` scripts in `package.json`; the deployment story for the database does not exist.
- Security defects ship in the client bundle: seed password `Gebeta2026!` and a hardcoded phone-verification code `123456` (`src/config.ts`) are compiled into the browser; demo login buttons auto-submit those credentials (`src/components/auth-workspace-logins.tsx`); and a live Gmail SMTP app password sits in `gebeta-nextjs/.env.local` on disk (untracked in git, but a real credential that must be rotated).
- No Dockerfile, docker-compose, vercel.json, CI workflow, or runtime scripts exist anywhere in the repo outside Flutter.

So: the repo is *more* than scaffolding (real backend logic, real tests, real build), but the product a user actually uses is still the localStorage demo from the original TanStack SPA, now with a working authentication layer bolted on. It is not deployable as a marketplace.

## 2. Evidence

### 2.1 Project structure (mapped)

- Router: App Router only; no `pages/` directory. `src/app/` holds ~120 page files mirroring the original SPA's 108 routes (storefront, auth, profile, `/dashboard/*` role consoles, `/business/*` and `/rider/*` redirect targets), plus `layout.tsx`, `providers.tsx`, `error.tsx`, `not-found.tsx`.
- `src/app/api/v1/**/route.ts`: 28 route handlers (enumerated in §2.6).
- `src/server/**`: backend domain services — `auth/` (`auth-service.ts` 261 lines, `otp-service.ts` 180, `password.ts`, `rbac.ts`, `tokens.ts`), `catalog/`, `orders/`, `payments/`, `delivery/`, `growth/`, `support/`, `email/`, `db/prisma.ts`, `api/http.ts`.
- `src/services/**`: the client-side mock/localStorage layer (auth-service now partially API-backed; everything else local), plus a large `dashboard/` rule/action/repository set (~50 files) operating on the local app store.
- `src/components/**`: full UI component tree including `dashboard/super-admin/**` (60+ files).
- `src/lib/**`: navigation adapter, API client, catalog seeds, checkout/delivery pricing, maps, etc.
- `public/**`: complete asset set (webp imagery, local `woff2` fonts, manifest, robots).
- Docs: `gebeta-nextjs/docs/` (`backend-integration-readiness.md`, `source-audit.md`, `parity/*`); repo root `docs/openapi-v1.yaml` + `docs/plan-review/*`; `gebeta-backend-implementation-plan/` (16 planning docs + agent-task prompts).

### 2.2 Dependencies

- `package.json`: Next `^15.3.0` (installed **15.5.31**), React 19.2, Prisma `^6.19.3`, Tailwind v4, Radix set, TanStack Query 5, framer-motion, zod 4, nodemailer, leaflet, recharts; dev deps include prisma CLI, tsx, typescript 5.8, vitest 4, jsdom, testing-library.
- `node_modules/` present (pnpm store layout, 592 entries under `.pnpm`); Prisma client **is** generated (`node_modules/.pnpm/@prisma+client@6.19.3*/node_modules/.prisma/client/index.js`). Toolchain available: pnpm 12.3.4, node v24.16.0.
- Defect — `pnpm-workspace.yaml` is placeholder junk, verbatim:
  ```
  allowBuilds:
    '@prisma/client': set this to true or false
    '@prisma/engines': set this to true or false
    esbuild: set this to true or false
    prisma: set this to true or false
  ```
  It has no `packages:` field and its values are literal instructions. It happened not to break this installed tree, but a fresh clone/CI install has undefined behavior around Prisma/esbuild build scripts.
- Defect — `package.json` scripts have no `prisma generate`, `prisma migrate`, `db push`, or `seed` entry; `prisma/seed.ts` (188 lines) is unreachable via npm scripts.

### 2.3 Environment

- `.env`: `DATABASE_URL="file:./dev.db"`, `AUTH_COOKIE_NAME`, session/refresh/access TTLs — sufficient for local dev only.
- `.env.example`: documents DATABASE_URL, AUTH_COOKIE_NAME, TTLs; SMTP/OTP variables are commented out.
- `.env.local`: contains a **real Gmail SMTP app password** for `gebetamarketplace@gmail.com` (`SMTP_PASSWORD="twdt fcvr qder lqet"`), plus SMTP host/port, sender identity, app URLs and OTP policy. Both `.env` and `.env.local` are untracked (only `.env.example` is committed — verified via `git ls-files`), and `git log --all -- .env .env.local` shows they were never committed, so there is no git-history leak. The credential is nonetheless live on disk and readable by anything with workspace access; it should be rotated and moved to a secret manager.
- No other hardcoded secrets in `src/server/**` (transport reads `process.env` and throws if SMTP vars are missing).

### 2.4 Database / backend wiring

- `prisma/schema.prisma` (423 lines): SQLite datasource; models cover identity/RBAC/sessions/refresh/verification/device tokens/idempotency/audit (Phase 1), businesses/categories/products/seller applications (Phase 2), orders/items/status events (Phase 3), payments/refunds (Phase 4), riders/assignments/location pings (Phase 5), reviews/promotions/redemptions (Phase 6), support tickets/messages/notifications (Phase 7).
- Client wiring: `src/server/db/prisma.ts` — standard global-cached `PrismaClient`; imported by every server service and API route.
- `prisma/dev.db` exists (479 KB) with all 26 tables created. Row counts (read-only query): `User 5`, `Role 5`, `UserRole` seeded, `Business 3`, `Product 6`, `AuditLog 62`, and **0** for `"Order"`, `Payment`, `Refund`, `Review`, `Promotion`, `Rider`, `DeliveryAssignment`, `DeliveryLocationPing`, `SupportTicket`, `Notification`, `Session`. The 5 users are the seeded role accounts (`admin@/manager@/customer@/seller@/rider@gebeta.com`, all `verified: true`, password `Gebeta2026!` per `prisma/seed.ts`).
- **No `prisma/migrations/` directory** — the DB was shaped by `db push`-style workflow. Production cannot reproduce this schema.
- Reachability: `/api/v1/health` (`src/app/api/v1/health/route.ts`) runs `SELECT 1` through Prisma and returns `200 {status:"ok",database:"connected"}` or `503 DB_UNAVAILABLE`; server tests exercised the DB directly and passed.

### 2.5 Authentication

**Server side: fully wired and good quality.**

- `src/server/auth/password.ts` + `tokens.ts`: scrypt hashing, opaque tokens, SHA hashing of stored tokens.
- `auth-service.ts`: registration (unique email/phone, customer role upsert, hashed 6-digit verification token, audit log, OTP email best-effort), login (verified/suspended checks, session row with TTL, mobile refresh token issuance, audit), `getUserBySessionToken` (revocation/expiry/suspension aware), refresh rotation with `replacedById` chain, logout revocation.
- `otp-service.ts`: cooldown, attempt limits, superseding prior OTPs, timing-safe comparison, password reset + email-change flows.
- Routes: register, verify-email, resend-verification, login, logout, refresh, me, forgot-password, reset-password, change-password — all zod-validated, dual transport (HttpOnly cookie `gebeta_session` for web, Bearer + refresh for mobile). `src/server/api/http.ts` extracts the token from either transport.
- Email: `src/server/email/email-service.ts` (nodemailer SMTP with explicit failure if unconfigured) + `templates.ts`.

**Client side: partially wired, with defects.**

- `src/lib/api-client.ts` + `src/services/auth-service.ts`: register/login/logout/me/forgot/reset/change-password all call `/api/v1/*` — real.
- Profile mutations are NOT server-backed: `updateProfile`, `updatePhone`, `updateCover`, `updatePreferences`, `submitFeedback` write `localStorage` app-store records only. Phone changes validate against the hardcoded `VERIFICATION_CODE = "123456"` (`src/config.ts`) rather than the server OTP service.
- `deleteAccount` compares the locally stored password (`account.password`, always `""` for API-backed accounts) — the check can never succeed for real accounts; the feature is broken by construction.
- Demo credentials are shipped to the browser: `SEED_PASSWORD = "Gebeta2026!"` and seed account ids live in `src/config.ts` and are used by `src/services/app-store.ts`, `dashboard/migration.ts`, `dashboard/super-admin-data.ts`; `src/components/auth-workspace-logins.tsx` renders "Try a demo workspace" buttons that auto-submit those emails/passwords (they will authenticate, because the DB seed uses the same default password).

**Protected routes:** dashboard pages call `guard()`/`authorized()` in `src/services/dashboard/repository.ts`, which resolve the role from the real `/auth/me` call and redirect to `/login` or `/` when unauthorized — genuine gating of page access, but the data they then render is the localStorage mock (see §2.7).

### 2.6 API routes (28 handlers, enumerated)

`/api/v1/`: `health`, `auth/{register,verify-email,resend-verification,login,logout,refresh,me,forgot-password,reset-password,change-password}`, `vendors`, `products`, `products/create`, `orders` (GET+POST), `payments/verify`, `deliveries/location` (GET+POST), `reviews` (GET+POST), `promotions/redeem`, `support/tickets` (GET+POST), `support/tickets/reply`, `notifications` (+ `unread-count`, `[id]/read`, `read-all`), `admin/applications/approve`, `admin/refunds/approve`, `admin/reviews/moderate`.

Quality: every handler follows the same pattern — session resolution via `getUserBySessionToken(extractSessionToken(request))`, zod parse, service call, typed error mapping through `handleApiError`. No TODO/mock markers anywhere in `src/server/**` or `src/app/api/**` (grep clean). Representative implementations verified end to end:

- Orders (`src/server/orders/order-service.ts`): server-side price authority (products reloaded from DB), per-business order splitting, delivery fees from `Business`, idempotency by `(requestId, customerId)`, transactional creation with `OrderStatusEvent`, and `transitionOrderStatus` enforcing `ALLOWED_TRANSITIONS` plus role ownership checks.
- Payments (`src/server/payments/payment-service.ts`): bank-transfer receipt recording, verification limited to owning seller/manager/super_admin, refund request/approval with admin-only scope.
- Catalog (`catalog-service.ts`): owner-scoped product creation, seller application approval that transactionally creates the `Business`, upserts the `seller` role and links `UserRole`.
- Delivery (`delivery-service.ts`): assignment upsert + order rider update; validated location pings.
- Growth/support: review submission/moderation, promotion redemption, ticket create/reply with staff/customer scope, notification creation/listing.

Contract match: the root `docs/openapi-v1.yaml` declares exactly these 28 paths — implemented coverage is 1:1 with the documented contract (verified by diffing the YAML path list against the route tree). Notably absent from both contract and code: order status transition endpoint, payment receipt upload endpoint, rider CRUD/assignment endpoint, admin listing endpoints for orders/customers/payments/refunds/applications — i.e., the dashboard operations the UI implies have no API surface to migrate onto.

### 2.7 Core marketplace features — wired vs mock

| Feature | UI | API | DB persistence | Status |
|---|---|---|---|---|
| Auth (register/verify/login/logout/reset) | real (`src/services/auth-service.ts` → `apiRequest`) | real | real | **Wired** (profile fields partially mock; see above) |
| Catalog / listings / search | renders `src/lib/catalog.ts` seed data via `marketplaceQuery` → `getMarketplace()` (`src/services/marketplace-service.ts`) reading the localStorage app store | `/vendors`, `/products` exist | `Business 3`, `Product 6` seeded but **never read by the UI** | **Mock** |
| Cart / bag | localStorage shopping state (`shopping-service.ts`, `shopping-store.tsx`) | none | none | **Mock** |
| Checkout + payments | `checkout-service.ts` writes orders to localStorage; Chapa throws "not connected"; bank receipts kept as base64 in localStorage | `/orders` POST + `/payments/verify` exist (unused by UI) | 0 orders, 0 payments | **Mock** |
| Orders / history / tracking | `checkout-service.ts` `visibleOrders()`/`trackOrderByNumber()` read localStorage, fall back to hardcoded placeholder orders (`src/lib/profile-placeholder.ts`); delivery progress is customer click-through (`setTrackingStage`) | `/orders` GET exists (unused) | 0 rows | **Mock** |
| Reviews | `review-service.ts` localStorage + fabricated sample reviews | `/reviews` GET/POST exist (unused) | 0 rows | **Mock** |
| Promotions | local coupon claiming in shopping state | `/promotions/redeem` exists (unused) | 0 rows | **Mock** |
| Support / notifications | local ticket + notification stores | `/support/tickets`, `/notifications/*` exist (unused) | 0 rows | **Mock** |
| Seller dashboard (`/business/*`) | `dashboard/business-*` components over the localStorage repository | only `/products/create` + `/admin/applications/approve` exist | products table never written by UI | **Mock** |
| Rider dashboard (`/rider/*`) | `dashboard/rider-*` over local store | only `/deliveries/location` exists | 0 riders/assignments | **Mock** |
| Admin console (`/dashboard/*`) | large `dashboard/super-admin/**` UI over local store incl. fabricated demo datasets (`super-admin-data.ts`) | 3 admin endpoints only | mostly 0 rows | **Mock** |
| Profile management | local app-store writes; password change real | `/auth/change-password` real | partial | **Mixed** |

The bridge layer `src/lib/gebeta-api.ts` wraps catalog/orders/reviews/promotions/support calls, but `grep -rn "gebetaApi"` finds no consumer other than the file itself — the integration was built and then never plugged into the components.

### 2.8 Build (executed)

`pnpm build` (Next 15.5.31) — verbatim outcome:

```
$ next build
   ▲ Next.js 15.5.31
   - Environments: .env.local, .env
   Creating an optimized production build ...
 ✓ Compiled successfully in 12.9s
   Skipping linting
   Checking validity of types ...
   Collecting page data ...
   Generating static pages (29/29)
 ✓ Finalizing page optimization ...
 ✓ Collecting build traces ...
Route (app) ... (full table printed; all routes ƒ dynamic)
```

No errors, no warnings. All 28 API routes and all pages appear in the route table as dynamic (`ƒ`), consistent with `export const dynamic = "force-dynamic"` in `src/app/layout.tsx`.

One anomaly worth flagging: after the build process exited, `.next/BUILD_ID` is **absent** (`test -f .next/BUILD_ID` → `NO_BUILD_ID`) even though `.next/server`, `.next/static`, manifests and trace were produced. `next start` validates the production build and may refuse to run ("Could not find a valid build"); this should be reproduced from a clean checkout before any deploy attempt.

Client-only rendering: `src/app/providers.tsx` returns `null` until `mounted` flips in a `useEffect`, so every route ships an empty app shell in the initial HTML. Combined with `force-dynamic`, the deployable app is effectively an SSR-delivered SPA — first paint and SEO depend entirely on hydration.

### 2.9 Types / lint

- `pnpm typecheck` (`tsc --noEmit`): **exit 0, zero diagnostics**.
- `pnpm lint` (`next lint`): **does not complete** — it hung past a 10-minute timeout in this environment. Root cause: no ESLint config file exists (`eslint.config.*` absent; only `eslint`/`eslint-config-next` packages are installed), so `next lint` drops into its interactive configuration prompt. It is also disabled at build time (`next.config.ts`: `eslint: { ignoreDuringBuilds: true }`). Lint is therefore unconfigured and unverified.

### 2.10 Tests

- Setup: Vitest 4 via `"test": "vitest run"`; no `vitest.config.ts`, no setup files, no jsdom usage in practice.
- Executed result, verbatim:

```
 Test Files  10 passed (10)
      Tests  15 passed (15)
   Duration  2.30s
```

- Coverage: server-side only — `src/server/auth/__tests__` (auth-service, otp-service, password, rbac), `catalog`, `orders`, `payments`, `delivery`, `growth/review-promo`, `support`. They are real integration tests against the SQLite DB (create/cleanup their own rows; seed rows verified unchanged afterwards). There are **zero tests** for any UI component, client service, checkout/cart math, or API route handler (HTTP-layer behavior is only covered indirectly through service tests).

### 2.11 Deployment config

Searched the whole repo outside `gebeta-flutter`: no `Dockerfile`, no `docker-compose*`, no `vercel.json`, no `.github/workflows` or other CI, no `Makefile`, no platform config of any kind. The only YAML files outside Flutter are `pnpm-lock.yaml`, `pnpm-workspace.yaml` (§2.2 defect) and `docs/openapi-v1.yaml`. Runtime story beyond `next start` (process manager, migrations on release, env injection, HTTPS/cookie `secure` behavior — login sets `secure` only when `NODE_ENV=production`) is undefined.

Repository hygiene: `gebeta-nextjs/` contains its own nested `.git` (5 local commits, no remote), while the parent repo tracks it as a dirty submodule-like entry (`git status` → ` M gebeta-nextjs`). Pushing/deploying from this layout is ambiguous and should be consolidated.

### 2.12 Gap list (production blockers)

1. **Commerce UI is localStorage-only**: catalog, cart, checkout, orders, tracking, reviews, promotions, support, notifications, seller/rider/admin dashboards never touch the DB; `gebeta-api.ts` unused. DB order/payment/etc. tables are empty.
2. **Payments**: no Chapa integration anywhere (client throws; server has only bank-transfer verification and refunds); no receipt upload endpoint; no webhook/callback handling; no payout/settlement logic despite dashboard UI for them.
3. **Missing API surface for dashboards**: no endpoints for order transitions, rider CRUD/assignment, admin order/customer/payment/refund/application listings — the operator consoles cannot be made real without new contract work (also absent from `docs/openapi-v1.yaml`).
4. **Database deployability**: SQLite file DB; no migrations directory; no `prisma generate/migrate/seed` scripts; relative `DATABASE_URL="file:./dev.db"` depends on cwd; no Postgres/Neon wiring despite schema comments porting toward it.
5. **Secrets/credentials in client bundle**: `Gebeta2026!` seed password and `123456` phone OTP compiled into the browser; one-click demo logins for admin/manager/seller/rider accounts; live Gmail app password in `.env.local` (rotate).
6. **Broken client features**: account deletion (password compare against blank local value), phone-change OTP (hardcoded code), profile field persistence (local-only), Chapa "verify payment" button (always errors).
7. **Quality gates**: lint unconfigured and hanging; no UI/route-handler tests; no CI to run typecheck/test/build.
8. **Build/runtime**: `.next/BUILD_ID` missing after a successful build (verify `next start` from clean state); whole-app `force-dynamic` + null-until-mounted providers yields empty initial HTML; `images.unoptimized: true`.
9. **Ops**: no Docker/CI/vercel config; nested git repo; seed users share one default password with no forced rotation; audit logging exists but no log shipping/retention story.

### 2.13 Intended vs implemented (docs comparison)

- `gebeta-nextjs/README.md` still states: "The application runs with client-side local/mock services… No production database, Prisma schema, real authentication server, Cloudinary upload, Chapa payment processing, or live GPS backend is implemented yet." That is now stale for auth/Prisma/API but still accurate for Cloudinary, Chapa, GPS consumption, and — critically — for every commerce feature the user sees.
- `gebeta-nextjs/docs/backend-integration-readiness.md` frames Prisma/Auth/Chapa/GPS as "future work" — same stale/accurate split.
- `gebeta-nextjs/docs/parity/final-parity-report.md` honestly records `PARITY NOT YET COMPLETE`, with `pnpm test`/`lint` unexecuted at the time of writing and visual/interactive parity untested. This investigation confirms typecheck/build/test now pass; visual and role-workflow browser verification remains undone.
- Root `docs/plan-review/08-final-readiness-report.md` rated the plan "READY AFTER MINOR CORRECTIONS" and explicitly stopped before Phase 1 implementation; the nested repo's latest commit ("feat: implement fullstack Prisma/SQLite backend, /api/v1/* API, SMTP OTP auth, and tests") implements the auth/identity and core service phases of that plan but not the storefront/dashboard integration phases.

## 3. Conclusions and recommendations

**Rating: partially implemented.** Real, tested backend foundation (auth, RBAC, sessions/OTP/email, orders/payments/catalog/delivery/support services, full `/api/v1` contract) plus a clean production build and typecheck — but the shipped user experience is the old localStorage demo with a real login screen. Two of the marketplace's three planes (commerce data flow and payment execution) do not exist beyond schemas and unused service code.

Recommended remediation order (nothing implemented here):

1. **Security first**: rotate the Gmail SMTP app password in `.env.local`; remove `SEED_PASSWORD`/`VERIFICATION_CODE`/demo-login buttons from the client bundle; route phone verification through the existing server OTP service; fix `deleteAccount` to verify the password server-side (`/auth/change-password`-style endpoint).
2. **Wire the UI to the API**: make `src/lib/gebeta-api.ts` the single client data layer and migrate storefront catalog, cart, checkout, orders, tracking, reviews, promotions, support and notifications off `src/services/app-store.ts` (delete or isolate the mock layer behind a dev flag). Extend the OpenAPI contract and routes where dashboards need listings/transitions/riders/payments.
3. **Payments**: implement Chapa (initiate + webhook verify) server-side and remove the throwing client stub; add receipt upload storage (filesystem/Cloudinary) feeding `Payment.receiptPath`.
4. **Database**: switch to Postgres/Neon per the schema's portability comments, add `prisma/migrations`, add `db:generate/db:migrate/db:seed` scripts, use an absolute/managed `DATABASE_URL`, and stop treating `prisma/dev.db` as an artifact.
5. **Release engineering**: add ESLint flat config so `pnpm lint` runs in CI; add CI running typecheck + tests + build; add Dockerfile/compose or Vercel config with env injection; investigate the missing `.next/BUILD_ID` from a clean checkout; consolidate the nested git repo.
6. **Test depth**: add route-handler tests (auth header/cookie transport, RBAC denials) and component/store tests for cart→checkout→order flow before calling the product releasable.

Verification commands used (all in `/home/ezedinmoh/Projects/gebeta-marketplace/gebeta-nextjs`): `pnpm typecheck` (pass), `pnpm test` (10 files / 15 tests pass), `pnpm build` (success, details in §2.8), `pnpm lint` (hangs — unconfigured), plus read-only SQLite inspection of `prisma/dev.db`.
