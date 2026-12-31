# 01 — Source Audit and Evidence

## Repository inspected

Public repository: `ezedinmoh/gebeta-marketplace`, default branch `main`.
- Root: https://github.com/ezedinmoh/gebeta-marketplace
- Next.js: `gebeta-nextjs/`
- Flutter: `gebeta-flutter/`

Relevant inspected source:
- Next.js `src/components/profile-home.tsx`
- Next.js `src/components/profile-shell.tsx`
- Next.js `src/components/profile-orders.tsx`
- Next.js `src/components/profile-spending.tsx`
- Next.js `src/components/profile-settings.tsx`
- Next.js `src/lib/profile.ts`
- Next.js `src/services/auth-service.ts`
- Next.js `src/services/checkout-service.ts`
- Next.js `src/lib/gebeta-api.ts`
- Flutter `lib/app/router.dart`
- Flutter `lib/features/profile/profile_screens.dart`
- Flutter `lib/core/state/gebeta_state.dart`
- Flutter `lib/core/services/gebeta_repository.dart`
- Flutter `lib/core/api/gebeta_api_service.dart`
- Flutter `lib/core/utils/commerce.dart`
- Flutter tests including `test/gebeta_parity_test.dart`

## Source reports also inspected

- `.agents/tasks/audit-report.md`
- `.agents/tasks/deployment-readiness-report.md`
- `.agents/tasks/implementation-report.md`
- `.agents/tasks/wire-backend/plan.md`
- `gebeta-nextjs/docs/source-audit.md`

These reports are useful evidence but not a substitute for the actual current source. Some reports describe earlier snapshots and conflict with current source or one another. Direct current source behavior takes priority; verify live branch/commit and run tests before implementation.

## Important report/source discrepancy

The implementation report describes broad Next.js customer-service integration. However, the directly inspected profile code still shows:
- `profile-home.tsx` uses `useProfileData()` and client-side `profileStats`.
- `profile-shell.tsx` calls `visibleOrders()` and falls back to placeholder profile data.
- `checkout-service.ts` returns placeholder orders when the real API list is empty or fails.
- `profile-spending.tsx` derives transaction rows through `placeholderTransactions(...)`.
- `auth-service.ts` profile updates/preferences/cover/phone/feedback/delete/export still contain local-storage implementations.
- Flutter `GebetaOrdersState.orders` reads synchronous `_repo.visibleOrders()`, and profile state is built from the local repository.
- Flutter has an API service with several methods, but the profile state and profile screen actions inspected do not call those methods.

Therefore, do not mark a feature fully integrated just because a typed API method or backend route exists.

## Historical audit report findings to re-verify

The source audit reports identify:
- 108 Next.js route files, including 13 profile routes.
- Flutter app had 194 files in one audited snapshot.
- Next.js backend has Prisma models and `/api/v1` APIs for auth, catalog, orders, payments, delivery, reviews/promotions, support and notifications.
- The Next.js app uses `gebetaApi` and `api-client` wrappers.
- Flutter repository has local seed/demo data and local persistence alongside API additions.
- The final implementation report says customer order flow was integrated in Next.js, but it explicitly states Flutter source was not changed in that implementation phase.

Re-run current repository tests and inspect current endpoint files before relying on any report's completion claims.
