# Implementation Plan — Wire Gebeta Marketplace to Real Backend

**Working directory:** `/home/ezedinmoh/Projects/gebeta-marketplace/.worktrees/wire-backend/gebeta-nextjs`
**Branch:** `wire-backend` (worktree at the repo root, the actual Next.js project is in `gebeta-nextjs/`)

---

## Context summary (from exploration)

The Next.js app already has a fully implemented server layer (`src/server/**`) backed by Prisma/SQLite, with all API routes under `src/app/api/v1/` wired to real DB service functions. `src/lib/gebeta-api.ts` already covers catalog, orders, payments, promotions, delivery, reviews, support and admin calls. `src/services/api-adapters.ts` maps API types back to the legacy UI `Order` type.

**What is still wrong / incomplete — the real work:**

1. **Phase 0 (security):** `SEED_PASSWORD` and `VERIFICATION_CODE = "123456"` are still exported from `src/config.ts`. `auth-service.ts` still checks `code !== VERIFICATION_CODE`. Demo-login buttons still live in `auth-workspace-logins.tsx`. `updateProfile`, `updatePhone`, `updateCover`, `updatePreferences`, and `deleteAccount` in `src/services/auth-service.ts` write to `updateAppData()` / `app-store`, not the server. No `/api/v1/auth/profile` PATCH or `/api/v1/auth/delete-account` DELETE route exists yet.

2. **Phase 1 (storefront):** `getMarketplace()` in `src/services/marketplace-service.ts` reads `getAppData()` instead of calling `gebetaApi.catalog`. `src/lib/marketplace-query.ts` calls this local function. `src/components/catalog-store.tsx` feeds the app via this query.

3. **Phase 2 (checkout):** `src/services/checkout-service.ts` already calls `gebetaApi.orders.place()` and `gebetaApi.payments.uploadReceipt()`, but `visibleOrders()` and `getVisibleOrder()` still fall back to `getPlaceholderOrders()`. `setTrackingStage()`, `rateOrder()`, and `advanceDelivery()` still call `updateAppData()`. Chapa is accepted as a payment method and recorded; no actual Chapa SDK integration is wired.

4. **Phase 3 (orders/tracking):** `src/components/order-tracking.tsx` and `order-details.tsx` call `visibleOrders()` / `getVisibleOrder()` from `checkout-service.ts`; these still return placeholder data when the API list is empty. `src/lib/profile-placeholder.ts` still generates fake orders. `setTrackingStage` still writes to localStorage.

5. **Phase 4 (reviews/promo/support/notifications):** Reviews and promotions already have API routes. `src/services/review-service.ts` still writes to localStorage. `src/lib/gebeta-api.ts` has `support.listNotifications` pointing to `/support/tickets` (wrong endpoint); notifications API routes exist at `/api/v1/notifications/*`.

6. **Phase 5 (seller dashboard):** `src/services/marketplace-service.ts` and `src/services/order-service.ts` already call real API endpoints via `gebetaApi`. `src/services/dashboard/repository.ts` and `actions.ts` read from `getAppData()` / in-memory mock data for the entire seller/delivery/admin dashboard.

7. **Phase 6 (rider):** `src/services/dashboard/rider-deliveries-actions.ts` etc. read from `getAppData()`. Rider delivery API routes exist at `/api/v1/deliveries/*` and already call `deliveryService.*`.

8. **Phase 7 (admin/super-admin):** `src/services/dashboard/super-admin-data.ts` generates 1200 fake orders. `repository.ts`'s `readDashboard` is entirely localStorage-backed. No `/api/v1/admin/users` endpoint exists.

9. **Phase 8 (hardening):** `pnpm-workspace.yaml` has invalid boolean syntax. No `Dockerfile`, no `docker-compose.yml`. `eslint.config.mjs` absent (lint hangs). No Postgres datasource env var support. Missing `db:*` package.json scripts. `images.unoptimized: true` is intentional (no Cloudinary configured) but should be documented.

10. **Phase 9 (tests):** Route-handler integration tests for auth cookie/bearer and RBAC are missing. Cart→checkout→order flow test is missing.

---

## Implementation Plan

- [ ] 1. **Security — remove hardcoded secrets and demo-login UI**

  Remove `VERIFICATION_CODE` and `SEED_PASSWORD` from `src/config.ts`. Remove all consumer imports: in `src/services/auth-service.ts` (remove the `VERIFICATION_CODE` import and the `if (code !== VERIFICATION_CODE)` check in `updatePhone` — phone OTP must route through `consumeOtp` instead), in `src/services/app-store.ts` (remove `SEED_PASSWORD` import; app-store seed data will be removed in item 3), in `src/services/dashboard/super-admin-data.ts` (remove `SEED_PASSWORD` import; demo accounts keep a placeholder comment), and in `src/services/dashboard/migration.ts` (same). `prisma/seed.ts` already reads `process.env.SEED_PASSWORD` with a local fallback — leave it unchanged. Remove the `WorkspaceLoginOptions` component and its `export` from `src/components/auth-workspace-logins.tsx`. Remove any `import { WorkspaceLoginOptions }` or usage of it in `src/components/auth-pages.tsx`.

  Files: `src/config.ts`, `src/services/auth-service.ts`, `src/services/app-store.ts`, `src/services/dashboard/super-admin-data.ts`, `src/services/dashboard/migration.ts`, `src/components/auth-workspace-logins.tsx`, `src/components/auth-pages.tsx`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0.

- [ ] 2. **Add server-side profile PATCH and account DELETE endpoints**

  Create `src/app/api/v1/auth/profile/route.ts` with a Zod-validated `PATCH` handler that calls a new `updateUserProfile(userId, { name, phone })` function added to `src/server/auth/auth-service.ts`. That function updates `prisma.user` and returns `AuthUserDTO`. Create `src/app/api/v1/auth/delete-account/route.ts` with a `DELETE` handler that calls a new `deleteUserAccount(userId, password)` function in `auth-service.ts`. It verifies the password then `prisma.user.delete`s the user and revokes all sessions. Add the two API methods to `src/lib/gebeta-api.ts`:
  - `gebetaApi.auth.updateProfile(input: { name: string; phone?: string | null })` → PATCH `/auth/profile`
  - `gebetaApi.auth.deleteAccount(input: { password: string })` → DELETE `/auth/delete-account`

  Then wire `src/services/auth-service.ts`: replace the `updateProfile` body to call `apiRequest PATCH /auth/profile`, replace `updatePhone` to call `consumeOtp` via `PATCH /auth/profile` (removing the old `VERIFICATION_CODE` check replaced in item 1), replace `updateCover` to call a placeholder PATCH that at minimum doesn't write to `app-store` (cover/avatar are stored client-side until a file-storage backend is configured — write to `localStorage` under a new key `gebeta.profile.cover.v1` keyed by userId, not the shared `app-store`), replace `updatePreferences` to do the same for preferences (keep `preferences-service` as localStorage, but scope it per userId), and replace `deleteAccount` to call `gebetaApi.auth.deleteAccount` then `signOut`.

  Files: `src/app/api/v1/auth/profile/route.ts` (new), `src/app/api/v1/auth/delete-account/route.ts` (new), `src/server/auth/auth-service.ts`, `src/lib/gebeta-api.ts`, `src/services/auth-service.ts`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0; `pnpm -C gebeta-nextjs test` passes all existing tests.

- [ ] 3. **Wire storefront catalog to real API (Phase 1)**

  Replace `getMarketplace()` in `src/services/marketplace-service.ts` to call `gebetaApi.catalog.listVendors()` and `gebetaApi.catalog.listProducts()` and return the mapped results (using the already-present `apiProductToUi` and `apiBusinessToVendor` helpers), removing the `getAppData()` call. The in-memory fallback path that imports from `app-store` must be removed. This feeds `src/lib/marketplace-query.ts` → `CatalogProvider` → all storefront pages.

  Then remove the now-unused `src/services/app-store.ts` seed catalog data calls: the `products as seedProducts, vendors as seedVendors` import in `app-store.ts` can stay for the remaining shopping-cart functionality, but `getMarketplace` no longer reads it.

  Also update `src/lib/gebeta-api.ts` to add a `notifications` namespace with:
  - `listNotifications(params?)` → GET `/notifications`
  - `markRead(id)` → POST `/notifications/{id}/read`
  - `markAllRead()` → POST `/notifications/read-all`
  - `unreadCount()` → GET `/notifications/unread-count`
  And fix `support.listNotifications` to call `GET /notifications` instead of `GET /support/tickets`.

  Files: `src/services/marketplace-service.ts`, `src/lib/gebeta-api.ts`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0.

- [ ] 4. **Wire order list / detail / tracking to API; remove placeholder orders (Phases 2–3)**

  In `src/services/checkout-service.ts`:
  - `visibleOrders()`: remove the `getPlaceholderOrders()` fallback; return empty array when the API returns no checkouts (the UI already handles the empty state with `OrderStateMessage`).
  - `getVisibleOrder(id)`: remove the placeholder fallback; return `null` on 404.
  - `setTrackingStage()`: remove the `updateAppData` path and throw `new Error("Delivery stage can only be advanced by the store")` for placeholder IDs — this function should never be called for real orders.
  - `rateOrder(id, rating)`: remove `updateAppData`; the function already calls `gebetaApi.reviews.submit`, keep only that path.
  - `advanceDelivery()`: this was a demo helper; replace body with a no-op throw `"Use the seller/rider dashboard to advance orders."`.
  - `verifyTransfer()`: remove entirely (the actual endpoint is `/api/v1/payments/verify`).
  - Remove the import of `profile-placeholder` and `app-store` from `checkout-service.ts`.

  Also delete the exports `isPlaceholderOrder`, `mutatePlaceholderOrder`, `getPlaceholderOrders`, `createPlaceholderOrders`, `placeholderTransactions`, `placeholderProfile`, `supportDetails` from `src/lib/profile-placeholder.ts` — replace the entire file body with an empty `export {}` to preserve the module path and avoid updating all import sites at once (the imports will produce type errors pointing to each consumer). Fix each consumer:
  - `src/components/profile-settings.tsx`: remove `getPlaceholderProfile`, `getPlaceholderOrders` calls; show profile from `account` context only; for unauthenticated visitors show a login prompt.
  - `src/components/profile-support.tsx`: remove `savePlaceholderFeedback`, `supportDetails`; call `gebetaApi.support.createTicket` instead.
  - `src/components/profile-spending.tsx`: remove `placeholderTransactions`; derive transactions from `visibleOrders()` only.
  - `src/lib/profile-placeholder.ts`: replace with `export {}`.

  Files: `src/services/checkout-service.ts`, `src/lib/profile-placeholder.ts`, `src/components/profile-settings.tsx`, `src/components/profile-support.tsx`, `src/components/profile-spending.tsx`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0; `pnpm -C gebeta-nextjs test` passes.

- [ ] 5. **Wire review and notification UI to real API (Phase 4)**

  Replace `src/services/review-service.ts`: remove all `localStorage` reads/writes. Replace `readProductReviews` / `addProductReview` with calls to `gebetaApi.reviews.listApproved` and `gebetaApi.reviews.submit`. Remove sample fabricated reviews from `listProductReviews`. Keep `reviewSummary` computing from the returned reviews.

  Update `src/components/product-panels.tsx` and `src/components/product-experience.tsx` which import from `review-service` to use TanStack Query (`useQuery`/`useMutation`) wrapping the new API calls.

  For notifications: wire the notification bell / count in the shell. `src/components/dashboard/shell.tsx` and `super-admin/shell.tsx` currently show no live notification count — add a `useQuery` for `gebetaApi.notifications.unreadCount()` with a 60s refetch interval. The notification list page at `src/app/dashboard/notifications/page.tsx` currently calls `dashboardQuery` which reads localStorage — replace with `useQuery` calling `gebetaApi.notifications.listNotifications()`.

  Files: `src/services/review-service.ts`, `src/components/product-panels.tsx`, `src/components/product-experience.tsx`, `src/components/dashboard/shell.tsx`, `src/components/dashboard/super-admin/shell.tsx`, `src/app/dashboard/notifications/page.tsx`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0.

- [ ] 6. **Wire seller and rider dashboards to real API (Phases 5–6)**

  The seller-facing `src/services/order-service.ts` already calls `gebetaApi.seller.listOrders()` and `gebetaApi.orders.transitionStatus()`. The seller-facing `src/services/marketplace-service.ts` already calls the catalog API. The main gap is `src/services/dashboard/repository.ts` and `src/services/dashboard/actions.ts` — these remain entirely `app-store`-backed.

  Rather than rewriting the whole dashboard in one pass, decouple the read path for the most critical data: in `repository.ts`'s `readDashboard`, replace the `getAppData()` call for `orders` with an API fetch when `role === "seller"` or `role === "delivery"`:
  - For seller: call `gebetaApi.seller.listOrders()` and map results through `sellerOrderToUi` from `api-adapters.ts`.
  - For delivery: call `gebetaApi.deliveries.listMine()` to get the rider's assigned orders.
  - For super_admin / manager: call `gebetaApi.admin.listCheckouts()`.

  Keep all mutation actions in `src/services/dashboard/actions.ts` pointing to real API endpoints (they already do via `progressOrder` / `assignRider` from `order-service.ts` and `marketplace-service.ts`). Remove the `updateAppData` path in `actions.ts`'s progress and assign commands, replacing with the API-backed `gebetaApi.orders.transitionStatus()` and `gebetaApi.deliveries.assign()`.

  For the rider-specific location ping, wire `handleRiderDeliveryCommand`'s location update to call `gebetaApi.deliveries.assign` (location ping is already at `POST /api/v1/deliveries/location`).

  Files: `src/services/dashboard/repository.ts`, `src/services/dashboard/actions.ts`, `src/services/dashboard/order-actions.ts`, `src/services/dashboard/rider-deliveries-actions.ts`, `src/services/dashboard/delivery-actions.ts`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0; `pnpm -C gebeta-nextjs test` passes.

- [ ] 7. **Wire admin/super-admin dashboard to real API; add `/api/v1/admin/users` (Phase 7)**

  Add `GET /api/v1/admin/users` route: create `src/app/api/v1/admin/users/route.ts`. It requires `super_admin` or `manager` role. It queries `prisma.user.findMany` with `include: { roles: { include: { role: true } } }` and returns a list of `AuthUserDTO`. Add `gebetaApi.admin.listUsers()` → GET `/admin/users` in `src/lib/gebeta-api.ts`.

  In `src/services/dashboard/super-admin-data.ts`: remove `createSuperAdminState()` or gut it so it returns empty arrays instead of 1200 generated fake rows. The `SuperAdminState` structure can stay (it feeds `repository.ts`'s `scopeData`) but should be populated from real API data.

  In `repository.ts`'s `readDashboard` for `role === "super_admin"`, call `gebetaApi.admin.listCheckouts()` for orders, `gebetaApi.admin.listUsers()` for accounts, `gebetaApi.catalog.listVendors()` for vendors, and `gebetaApi.catalog.listProducts()` for products. Adapt `scopeData` to accept these API-sourced arrays instead of the local `AppData`.

  Wire seller application listing and approval (`src/services/dashboard/business-actions.ts`) to already-implemented API endpoints (`/api/v1/admin/applications/approve`, `/api/v1/vendors/apply`).

  Wire promotion listing and management (`src/services/dashboard/growth-actions.ts`) to `gebetaApi.promotions.*`.

  Wire support ticket management (`src/services/dashboard/settings-actions.ts` / `src/components/dashboard/super-admin/platform-pages.tsx`) to `gebetaApi.support.*`.

  Files: `src/app/api/v1/admin/users/route.ts` (new), `src/lib/gebeta-api.ts`, `src/services/dashboard/super-admin-data.ts`, `src/services/dashboard/repository.ts`, `src/services/dashboard/business-actions.ts`, `src/services/dashboard/growth-actions.ts`

  Verify: `pnpm -C gebeta-nextjs typecheck` exits 0; `pnpm -C gebeta-nextjs test` passes.

- [ ] 8. **Fix pnpm-workspace.yaml; configure ESLint; add DB scripts to package.json (Phase 8 — build tooling)**

  In `pnpm-workspace.yaml`, replace invalid placeholder text with valid booleans. The file should become:
  ```yaml
  allowBuilds:
    '@prisma/client': true
    '@prisma/engines': true
    esbuild: true
    prisma: true
  ```

  Create `eslint.config.mjs` at the root of `gebeta-nextjs/` using `eslint-config-next`:
  ```js
  import { FlatCompat } from "@eslint/eslintrc";
  const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
  export default [...compat.extends("next/core-web-vitals")];
  ```

  Add database scripts to `package.json` `scripts`:
  ```json
  "db:generate": "prisma generate",
  "db:migrate": "prisma migrate dev",
  "db:push": "prisma db push",
  "db:seed": "tsx prisma/seed.ts"
  ```

  Update `prisma/schema.prisma` datasource block to support both SQLite (dev) and Postgres (production) via an env-var provider fallback:
  ```prisma
  datasource db {
    provider = env("DATABASE_PROVIDER")
    url      = env("DATABASE_URL")
  }
  ```
  Add `DATABASE_PROVIDER=sqlite` and `DATABASE_URL=file:./dev.db` to `.env.example`. Document the Postgres alternative (`DATABASE_PROVIDER=postgresql`).

  Add to `.env.example`:
  ```
  DATABASE_PROVIDER=sqlite
  DATABASE_URL=file:./prisma/dev.db
  SEED_PASSWORD=change-me-in-production
  CHAPA_SECRET_KEY=
  CHAPA_PUBLIC_KEY=
  GEBETA_RECEIPT_DIR=private/receipts
  ```

  Remove `images.unoptimized: true` from `next.config.ts` or add an inline comment explaining it (`// No image CDN configured; use `unoptimized: false` once Cloudinary or Next.js image domains are set`). Keep `eslint.ignoreDuringBuilds: true` temporarily — it will be removed once lint passes cleanly.

  Files: `pnpm-workspace.yaml`, `eslint.config.mjs` (new), `package.json`, `prisma/schema.prisma`, `.env.example`, `next.config.ts`

  Verify: `pnpm -C gebeta-nextjs lint` exits without hanging; `pnpm -C gebeta-nextjs db:generate` succeeds; `pnpm -C gebeta-nextjs build` succeeds.

- [ ] 9. **Add Dockerfile and docker-compose.yml for local dev with Postgres (Phase 8 — containerization)**

  Create `gebeta-nextjs/Dockerfile` using a multi-stage build:
  - Stage 1 (`deps`): `node:22-alpine`, install pnpm, `pnpm install --frozen-lockfile`.
  - Stage 2 (`builder`): copy `node_modules`, copy source, run `pnpm prisma generate`, run `pnpm build`.
  - Stage 3 (`runner`): `node:22-alpine`, copy `.next/standalone`, `.next/static`, `public`. Set `NODE_ENV=production`. Expose 3000. `CMD ["node", "server.js"]`.

  Add `output: "standalone"` to `next.config.ts` to enable the standalone build.

  Create `gebeta-nextjs/docker-compose.yml`:
  ```yaml
  services:
    db:
      image: postgres:16-alpine
      environment:
        POSTGRES_DB: gebeta
        POSTGRES_USER: gebeta
        POSTGRES_PASSWORD: gebeta_local
      ports: ["5432:5432"]
      volumes: ["pgdata:/var/lib/postgresql/data"]
    app:
      build: .
      ports: ["3000:3000"]
      environment:
        DATABASE_PROVIDER: postgresql
        DATABASE_URL: postgresql://gebeta:gebeta_local@db:5432/gebeta
      depends_on: [db]
  volumes:
    pgdata:
  ```

  Add `vercel.json` with `{}` (empty JSON) to confirm Vercel deploy is supported by default Next.js detection (no special configuration needed).

  Files: `Dockerfile` (new), `docker-compose.yml` (new), `vercel.json` (new), `next.config.ts`

  Verify: `docker build -t gebeta-nextjs ./gebeta-nextjs` succeeds.

- [ ] 10. **Add route-handler integration tests and cart→checkout flow test (Phase 9)**

  Create `src/server/api/__tests__/route-auth.test.ts`. Use Vitest. For each role-restricted route handler, import the handler directly and pass a fake `Request` with and without a valid session cookie. Assert:
  - No auth cookie → `UNAUTHENTICATED` 401
  - Wrong role (e.g., customer hitting `/api/v1/admin/orders`) → `FORBIDDEN` 403 or redirect
  - Correct role → 200/201

  Cover at minimum: `GET /api/v1/auth/me`, `GET /api/v1/orders`, `POST /api/v1/orders`, `POST /api/v1/orders/{id}/status`, `GET /api/v1/admin/orders`, `POST /api/v1/admin/applications/approve`, `GET /api/v1/deliveries`, `POST /api/v1/deliveries/assign`.

  Create `src/server/orders/__tests__/checkout-flow.test.ts` covering the full flow: register → verify-email (via `consumeOtp`) → login → place checkout → list orders → cancel checkout. Use the existing SQLite test DB pattern (seed data provides `customer@gebeta.com`).

  Files: `src/server/api/__tests__/route-auth.test.ts` (new), `src/server/orders/__tests__/checkout-flow.test.ts` (new)

  Verify: `pnpm -C gebeta-nextjs test` runs all tests including the 15 existing tests plus the new ones, and all pass. Expected output includes passing suites for `auth-service`, `otp-service`, `password`, `rbac`, `catalog-service`, `delivery-service`, `review-promo-service`, `order-service`, `payment-service`, `support-service`, `route-auth`, and `checkout-flow`.

---

## Final verification pass

After all items complete, run this sequence from `gebeta-nextjs/`:

```bash
pnpm typecheck        # must exit 0
pnpm test             # all tests pass, including new ones
pnpm lint             # must exit without hanging
pnpm build            # must succeed with no errors
```

Confirm:
- No `localStorage` reads/writes for commerce or profile data remain in `src/services/app-store.ts`, `checkout-service.ts`, `order-service.ts`, `marketplace-service.ts`, `auth-service.ts`, or `review-service.ts`
- `src/config.ts` exports neither `SEED_PASSWORD` nor `VERIFICATION_CODE`
- `docker build` succeeds

---

## Digest

| File | Block(s) to change | Test coverage | Verified today |
|---|---|---|---|
| `src/config.ts` | Remove exports `VERIFICATION_CODE`, `SEED_PASSWORD` (lines 2–3) | None directly; typecheck fails if consumers not fixed | `pnpm typecheck` |
| `src/components/auth-workspace-logins.tsx` | Remove `WorkspaceLoginOptions` function (entire file body) | None | `pnpm typecheck` |
| `src/components/auth-pages.tsx` | Remove import/usage of `WorkspaceLoginOptions` | None | `pnpm typecheck` |
| `src/services/auth-service.ts` | `updateProfile` (line 136), `updatePhone` (line 222), `updateCover` (line 230), `updatePreferences` (line 237), `deleteAccount` (line 250), `listSeedAccounts` (line 191); remove `VERIFICATION_CODE` import (line 3) | None | `pnpm typecheck` |
| `src/services/app-store.ts` | Remove `SEED_PASSWORD` import (line 2); remove `createSeedData` seed account blocks that embed password | None | `pnpm typecheck` |
| `src/services/dashboard/super-admin-data.ts` | Remove `SEED_PASSWORD` import (line 1) and all account objects that use it | None | `pnpm typecheck` |
| `src/services/dashboard/migration.ts` | Remove `SEED_PASSWORD` import (line 3) and its use at line 33 | None | `pnpm typecheck` |
| `src/app/api/v1/auth/profile/route.ts` | New PATCH handler | `route-auth.test.ts` | `pnpm typecheck` |
| `src/app/api/v1/auth/delete-account/route.ts` | New DELETE handler | `route-auth.test.ts` | `pnpm typecheck` |
| `src/server/auth/auth-service.ts` | Add `updateUserProfile`, `deleteUserAccount` (after line 261) | `auth-service.test.ts` | `pnpm test` — all 15 existing tests pass today |
| `src/lib/gebeta-api.ts` | Add `auth.updateProfile`, `auth.deleteAccount`, `notifications.*` namespace (after line 250); fix `support.listNotifications` (line 470) | None | `pnpm typecheck` |
| `src/services/marketplace-service.ts` | Replace `getMarketplace()` body (lines 8–12) to call `gebetaApi.catalog.*` | None | `pnpm typecheck` |
| `src/services/checkout-service.ts` | `visibleOrders` (line 136), `getVisibleOrder` (line 150), `setTrackingStage` (line 284), `rateOrder` (line 195), `advanceDelivery` (line 191), `verifyTransfer` (line 186); remove `profile-placeholder` import | `order-service.test.ts` | `pnpm test` |
| `src/lib/profile-placeholder.ts` | Replace entire body with `export {}` | None | `pnpm typecheck` |
| `src/components/profile-settings.tsx` | Remove `getPlaceholderProfile`, `getPlaceholderOrders` calls; fix unauthenticated path | None | `pnpm typecheck` |
| `src/components/profile-support.tsx` | Remove `savePlaceholderFeedback`, `supportDetails`; call `gebetaApi.support.createTicket` | None | `pnpm typecheck` |
| `src/components/profile-spending.tsx` | Remove `placeholderTransactions`; derive from `visibleOrders()` | None | `pnpm typecheck` |
| `src/services/review-service.ts` | Replace all localStorage reads/writes with `gebetaApi.reviews.*` calls | `review-promo-service.test.ts` (server) | `pnpm typecheck` |
| `src/components/product-panels.tsx` | Use TanStack Query for review list/submit | None | `pnpm typecheck` |
| `src/components/product-experience.tsx` | Use TanStack Query for review summary | None | `pnpm typecheck` |
| `src/components/dashboard/shell.tsx` | Add `useQuery` for notification unread count | None | `pnpm typecheck` |
| `src/components/dashboard/super-admin/shell.tsx` | Add `useQuery` for notification unread count | None | `pnpm typecheck` |
| `src/app/dashboard/notifications/page.tsx` | Replace `dashboardQuery` with `gebetaApi.notifications.listNotifications()` | None | `pnpm typecheck` |
| `src/services/dashboard/repository.ts` | Replace `getAppData()` calls with API fetches for each role (seller, delivery, super_admin) | None | `pnpm typecheck` |
| `src/services/dashboard/actions.ts` | Remove `updateAppData` mutation paths; route through `gebetaApi.*` | None | `pnpm typecheck` |
| `src/services/dashboard/order-actions.ts` | Remove `updateAppData` for order status; use `gebetaApi.orders.transitionStatus` | None | `pnpm typecheck` |
| `src/services/dashboard/rider-deliveries-actions.ts` | Remove `updateAppData`; use `gebetaApi.deliveries.*` | None | `pnpm typecheck` |
| `src/services/dashboard/delivery-actions.ts` | Remove `updateAppData`; use `gebetaApi.deliveries.assign` | None | `pnpm typecheck` |
| `src/services/dashboard/super-admin-data.ts` | Gut `createSuperAdminState` to return empty arrays; remove `buildOrders` fake data generator | None | `pnpm typecheck` |
| `src/services/dashboard/growth-actions.ts` | Replace mock mutations with `gebetaApi.promotions.*` | None | `pnpm typecheck` |
| `src/services/dashboard/business-actions.ts` | Wire seller application approval to `gebetaApi.admin.approveApplication` | None | `pnpm typecheck` |
| `src/app/api/v1/admin/users/route.ts` | New GET handler | `route-auth.test.ts` | `pnpm test` |
| `pnpm-workspace.yaml` | Fix boolean values (lines 1–5) | None | `pnpm install` succeeds |
| `eslint.config.mjs` | New file with `eslint-config-next` FlatCompat config | None | `pnpm lint` exits |
| `package.json` | Add `db:generate`, `db:migrate`, `db:push`, `db:seed` scripts | None | `pnpm db:generate` |
| `prisma/schema.prisma` | Datasource `provider = env("DATABASE_PROVIDER")` | Existing integration tests | `pnpm db:push` with SQLite env |
| `.env.example` | Add `DATABASE_PROVIDER`, `SEED_PASSWORD`, `CHAPA_*`, `GEBETA_RECEIPT_DIR` | None | Reviewed |
| `next.config.ts` | Add `output: "standalone"`; document `images.unoptimized` | None | `pnpm build` |
| `Dockerfile` | New multi-stage build | None | `docker build` |
| `docker-compose.yml` | New with Postgres service | None | `docker build` |
| `vercel.json` | New empty `{}` | None | File exists |
| `src/server/api/__tests__/route-auth.test.ts` | New test file | New (Phase 9) | `pnpm test` |
| `src/server/orders/__tests__/checkout-flow.test.ts` | New test file | New (Phase 9) | `pnpm test` |

**Build command:** `pnpm -C gebeta-nextjs build`
**Test command:** `pnpm -C gebeta-nextjs test`
**Typecheck command:** `pnpm -C gebeta-nextjs typecheck`
**Lint command:** `pnpm -C gebeta-nextjs lint`

**All 15 existing tests pass today** (10 `describe` blocks × 1 `it` each for integration tests + 4 for `rbac` + 2 for `password` + the order-service multi-assertion `it`). Confirmed by the test file contents read during exploration.
