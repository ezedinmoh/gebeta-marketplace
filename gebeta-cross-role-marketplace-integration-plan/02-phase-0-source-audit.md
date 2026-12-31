# 02 — Phase 0 Source Audit (Audit Only)

## Inspect
- `gebeta-nextjs/src/app/`: all customer, Admin, Manager, Business Owner and delivery routes.
- `src/components/`: controls and event wiring.
- `src/services/`: dashboard actions and customer services.
- `src/app/api/`: API handlers.
- `src/server/`: auth, authorization, domain services and repositories.
- `prisma/schema.prisma`, migrations and seed.
- `gebeta-flutter/lib/app`, `features`, `core`: routes, screens, providers, repositories, API clients and DTOs.
- Tests, fixtures, local storage and demo data paths.

## Trace method
For every action, follow actual UI call sites to the final DB operation. Search for `localStorage`, `sessionStorage`, `shared_preferences`, app-store mutations, demo/sample/placeholder flags, API client call sites, Prisma operations, role guards and cache invalidation. Do not infer UI wiring from a service's existence.

## Deliverables
1. Route/page inventory by role.
2. UI → handler → API → service → DB trace matrix.
3. Prisma model/relation inventory.
4. Role/permission/resource-scope matrix.
5. Admin-to-customer impact matrix.
6. Customer-to-Admin visibility matrix.
7. Next.js/Flutter parity matrix.
8. Demo/local/mock data inventory.
9. Security/data integrity findings.
10. `NEEDS_DECISION` register.
11. Exact file-by-file implementation gaps.
12. Reproducible test plan and prioritized packages.

## Initial source observations to reverify
- `src/services/dashboard/super-admin-actions.ts` uses `getAppData` / `updateAppData` and returns demo-local messages.
- `src/services/dashboard/repository.ts` builds role-scoped dashboard data from app-store state, including demo state.
- `src/services/dashboard/review-actions.ts` mutates AppData review records locally.
- `src/services/dashboard/business-actions.ts` includes local AppData business/application operations.
- `src/services/dashboard/growth-actions.ts` includes local promotion/coupon operations.
- `src/server/growth/review-promo-service.ts` contains Prisma-backed review submission/moderation/listing functions.
- `/api/v1/reviews` GET returns approved reviews; POST requires authentication and creates a pending review.
- `src/services/review-service.ts` contains local review storage/sample reviews alongside API-backed helpers.
- Prisma includes core Business, Product, SellerApplication, Checkout, Order, Payment and Refund entities. Verify full schema, migrations and relations.

Reports are evidence pointers, not substitutes for current source inspection. Do not mark `VERIFIED_DB_BACKED` without a proven write path and test.
